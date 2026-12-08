"""Tests for the scoring, with made-up replies. No API call: python -m unittest -v"""

import unittest
from datetime import date
from types import SimpleNamespace

import eval_chatbot as evaluation


def call(name, **inputs):
    return {"name": name, "input": inputs}


def case(tool, **args):
    return {"id": "en-x", "request": "-", "tool": tool, "args": args}


class ScoreTest(unittest.TestCase):
    def outcome(self, expected, *calls):
        return evaluation.score(expected, list(calls))[0]

    def test_right_tool_and_arguments_pass(self):
        expected = case("delete_task", id="t-tap")
        self.assertEqual(self.outcome(expected, call("delete_task", id="t-tap")), "pass")

    def test_wrong_or_missing_argument_is_named(self):
        expected = case("update_task", id="t-rice", status="completed")
        self.assertEqual(
            evaluation.score(expected, [call("update_task", id="t-rice")]),
            ("wrong_args", ["status"]),
        )

    def test_switch_order_does_not_matter(self):
        a, b = {"id": "a", "on": True}, {"id": "b", "on": False}
        expected = case("set_switches", changes=[a, b])
        self.assertEqual(self.outcome(expected, call("set_switches", changes=[b, a])), "pass")

    def test_change_on_a_question_is_unwanted(self):
        self.assertEqual(self.outcome(case(None), call("delete_task", id="t")), "unwanted_change")
        self.assertEqual(self.outcome(case(None), call("search_tasks")), "pass")

    def test_second_change_is_unwanted(self):
        expected = case("create_task")
        self.assertEqual(
            self.outcome(expected, call("create_task"), call("create_document")),
            "unwanted_change",
        )

    def test_search_before_the_change_is_allowed(self):
        expected = case("delete_task", id="t")
        self.assertEqual(
            self.outcome(expected, call("search_tasks"), call("delete_task", id="t")), "pass"
        )

    def test_wrong_tool_and_no_call(self):
        self.assertEqual(self.outcome(case("create_task"), call("create_document")), "wrong_tool")
        self.assertEqual(self.outcome(case("create_task")), "no_call")
        self.assertEqual(self.outcome(case("search_tasks")), "no_call")


class RunTest(unittest.TestCase):
    def run_with(self, stop_reason):
        response = SimpleNamespace(
            stop_reason=stop_reason,
            content=[SimpleNamespace(type="tool_use", name="create_task", input={})],
            usage=SimpleNamespace(input_tokens=1_000_000, output_tokens=1_000_000),
        )
        client = SimpleNamespace(messages=SimpleNamespace(create=lambda **_: response))
        request = {"model": "m", "max_tokens": 1, "system": "s", "tools": []}
        return evaluation.run_case(client, request, case("create_task"))

    def test_cut_off_reply_never_passes(self):
        self.assertEqual(self.run_with("tool_use")["outcome"], "pass")
        self.assertEqual(self.run_with("max_tokens")["outcome"], "max_tokens")

    def test_summary_leaves_errors_out_of_accuracy(self):
        results = [self.run_with("tool_use"), {"id": "vi-x", "outcome": "error"}]
        summary = evaluation.summarize(results, evaluation.PRICE_MODEL)
        self.assertEqual((summary["fully_correct"], summary["errors"]), ("1/1", 1))
        self.assertEqual(summary["cost_usd"], 0.6)


class AppRequestTest(unittest.TestCase):
    """Runs the app's own handler through Node."""

    def test_cases_match_the_apps_tools(self):
        today = date.today()
        request = evaluation.load_request(today)
        cases = evaluation.load_cases(today)
        self.assertEqual(evaluation.check_cases(cases, request["tools"]), [])
        self.assertIn("Living room light", request["system"])
        self.assertIn(f"Today is {today.isoformat()}", request["system"])


if __name__ == "__main__":
    unittest.main()
