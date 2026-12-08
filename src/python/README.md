# Assistant evaluation

Checks whether the chat assistant picks the right tool and details for requests in
English, Vietnamese and Chinese.

## Run it

Run these from this folder. Node and the project's `src/` and `api/` must be present.

```powershell
python -m unittest -v
```

```powershell
python eval_chatbot.py --dry-run
```

Those two cost nothing. A real run needs the SDK and your own Claude credentials:

```powershell
pip install -r requirements.txt
```

```powershell
ant auth login
```

Or, without the `ant` CLI, set a key for this terminal only. Do not put it in a file here.

```powershell
$env:ANTHROPIC_API_KEY = Read-Host "API key"
```

```powershell
python eval_chatbot.py
```

## How it works

1. `export_request.mjs` calls the app's real chat handler with the network replaced, and
   captures the system prompt, tools and model it would send.
2. `household.json` is made-up data. `cases.json` holds 15 requests and the expected call.
3. `eval_chatbot.py` sends each request once and compares the reply. It never runs a tool.
4. Each run is saved to `results/`, which git ignores.

## Outcomes

| Outcome | Meaning |
|---|---|
| `pass` | Right tool, and every expected argument matches |
| `wrong_args` | Right tool, wrong or missing argument |
| `wrong_tool` | A different change tool |
| `no_call` | The expected tool was never called |
| `unwanted_change` | A change nobody asked for |
| `max_tokens`, `refusal` | The reply was cut off or refused |
| `error` | The API call failed. Left out of accuracy |

## Limits

- 15 requests written by the developer. One case changes the score by about 7 points.
- One run per case. The model can answer differently next time, so run it more than once.
- Only the first reply is judged. A model that searches before acting scores `no_call`.
- Only the listed arguments are checked. Titles and extra arguments are not.
- The household is much smaller than a real one, so the latency and cost are lower too.
