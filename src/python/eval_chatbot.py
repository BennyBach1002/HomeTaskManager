"""Checks whether the HomeTasker assistant picks the right tool and details.

Each case is one request with the tool call it should produce. The script reads only the
model's reply. It never runs a tool, so no household data can change.

    python eval_chatbot.py --dry-run   # check the cases, no API call, no cost
    python eval_chatbot.py             # call Claude once per case (billed)
"""

import argparse
import json
import statistics
import subprocess
import sys
import time
from datetime import date, datetime, timedelta
from pathlib import Path

HERE = Path(__file__).parent

# These only read data, so an extra one is harmless. Every other tool changes something.
READ_ONLY_TOOLS = {"search_tasks", "search_documents", "search_expenses", "summarize_spending"}

# US dollars per million tokens for claude-haiku-5-5, prompts up to 100K tokens.
PRICE_MODEL = "claude-haiku-5-5"
INPUT_PRICE = 0.10
OUTPUT_PRICE = 0.50


def load_request(today):
    """The system prompt, tools and model the app itself would send."""
    done = subprocess.run(
        ["node", str(HERE / "export_request.mjs"), str(HERE / "household.json"), today.isoformat()],
        capture_output=True,
        encoding="utf-8",
    )
    if done.returncode != 0:
        sys.exit(f"Could not build the app's request:\n{done.stderr}")
    return json.loads(done.stdout)


def load_cases(today):
    text = (HERE / "cases.json").read_text(encoding="utf-8")
    return json.loads(text.replace("$tomorrow", (today + timedelta(days=1)).isoformat()))


def check_cases(cases, tools):
    """Catches a typo in a case before it shows up as a model failure."""
    schemas = {tool["name"]: tool["input_schema"]["properties"] for tool in tools}
    problems = []
    for case in cases:
        name = case["tool"]
        if name is None:
            continue
        if name not in schemas:
            problems.append(f"{case['id']}: the app has no tool called {name}")
            continue
        for key, value in case["args"].items():
            if key not in schemas[name]:
                problems.append(f"{case['id']}: {name} has no argument {key}")
            elif "enum" in schemas[name][key] and value not in schemas[name][key]["enum"]:
                problems.append(f"{case['id']}: {value!r} is not a valid {key}")
    return problems


def same_value(expected, actual):
    # The order of switch changes does not matter.
    if isinstance(expected, list) and isinstance(actual, list):
        ordered = lambda items: sorted(json.dumps(item, sort_keys=True) for item in items)
        return ordered(expected) == ordered(actual)
    return expected == actual


def score(case, calls):
    """Returns (outcome, wrong_args). calls is a list of {"name", "input"}."""
    expected = case["tool"]
    changes = [call for call in calls if call["name"] not in READ_ONLY_TOOLS]

    if expected is None or expected in READ_ONLY_TOOLS:
        if changes:
            return "unwanted_change", []
        if expected is None:
            return "pass", []

    matches = [call for call in calls if call["name"] == expected]
    if not matches:
        return ("wrong_tool" if changes else "no_call"), []
    if expected not in READ_ONLY_TOOLS and len(changes) > 1:
        return "unwanted_change", []

    given = matches[0]["input"]
    wrong = [
        key for key, value in case["args"].items()
        if key not in given or not same_value(value, given[key])
    ]
    return ("wrong_args" if wrong else "pass"), wrong


def run_case(client, request, case):
    started = time.perf_counter()
    response = client.messages.create(
        model=request["model"],
        max_tokens=request["max_tokens"],
        system=request["system"],
        tools=request["tools"],
        messages=[{"role": "user", "content": case["request"]}],
    )
    seconds = time.perf_counter() - started

    calls = [
        {"name": block.name, "input": block.input}
        for block in response.content
        if block.type == "tool_use"
    ]
    # The app throws away a cut-off or refused reply, so neither can count as a pass.
    if response.stop_reason in ("max_tokens", "model_context_window_exceeded", "refusal"):
        outcome, wrong = response.stop_reason, []
    else:
        outcome, wrong = score(case, calls)

    return {
        "id": case["id"],
        "outcome": outcome,
        "wrong_args": wrong,
        "calls": calls,
        "text": " ".join(b.text for b in response.content if b.type == "text"),
        "seconds": round(seconds, 2),
        "input_tokens": response.usage.input_tokens,
        "output_tokens": response.usage.output_tokens,
    }


def summarize(results, model):
    """Failed API calls are counted apart: they say nothing about the model's choices."""
    answered = [r for r in results if r["outcome"] != "error"]
    summary = {"cases": len(results), "errors": len(results) - len(answered)}
    if not answered:
        return summary

    right_tool = [r for r in answered if r["outcome"] in ("pass", "wrong_args")]
    languages = {}
    for result in answered:
        passed, total = languages.get(result["id"].split("-")[0], (0, 0))
        languages[result["id"].split("-")[0]] = (passed + (result["outcome"] == "pass"), total + 1)

    summary |= {
        "right_tool": f"{len(right_tool)}/{len(answered)}",
        "fully_correct": f"{sum(r['outcome'] == 'pass' for r in answered)}/{len(answered)}",
        "unwanted_changes": sum(r["outcome"] == "unwanted_change" for r in answered),
        "by_language": {name: f"{p}/{t}" for name, (p, t) in languages.items()},
        "median_seconds": round(statistics.median(r["seconds"] for r in answered), 2),
        "slowest_seconds": max(r["seconds"] for r in answered),
    }
    if model == PRICE_MODEL:
        spent = sum(
            r["input_tokens"] * INPUT_PRICE + r["output_tokens"] * OUTPUT_PRICE for r in answered
        )
        summary["cost_usd"] = round(spent / 1_000_000, 5)
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dry-run", action="store_true", help="check the cases without calling Claude")
    options = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")  # Windows consoles cannot print the cases otherwise

    today = date.today()
    request = load_request(today)
    cases = load_cases(today)
    problems = check_cases(cases, request["tools"])
    if problems:
        sys.exit("\n".join(problems))
    print(f"{len(cases)} cases, {len(request['tools'])} tools, model {request['model']}")
    if options.dry_run:
        return

    try:
        import anthropic
    except ImportError:
        sys.exit("Install the SDK first: pip install -r requirements.txt")
    client = anthropic.Anthropic(
        default_headers={"anthropic-version": request["version"]},
        max_retries=0,  # a retry would be timed as one slow reply
    )

    results = []
    for case in cases:
        try:
            result = run_case(client, request, case)
        except anthropic.AuthenticationError:
            sys.exit("Claude rejected the credentials. See README.md.")
        except anthropic.APIError as error:
            result = {"id": case["id"], "outcome": "error", "error": str(error)}
        except TypeError as error:  # the SDK raises this when it finds no credentials
            sys.exit(f"No Claude credentials found. See README.md.\n{error}")
        results.append(result)
        detail = ", ".join(result.get("wrong_args", [])) or result.get("error", "")
        print(f"{result['outcome']:16} {result['id']} {detail}")

    summary = summarize(results, request["model"])
    print(json.dumps(summary, indent=2))

    folder = HERE / "results"
    folder.mkdir(exist_ok=True)
    path = folder / f"run-{datetime.now():%Y%m%d-%H%M%S}.json"
    path.write_text(
        json.dumps({"summary": summary, "results": results}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"Saved {path}")


if __name__ == "__main__":
    main()
