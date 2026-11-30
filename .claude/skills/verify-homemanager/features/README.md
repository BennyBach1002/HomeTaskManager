# HomeManager verification map

Maintained source for verifying user-facing behavior. Read this index, then open the matching feature file as the recipe. Launch, doctor, evidence and cleanup rules are in `../SKILL.md`.

## Baseline preconditions

- Dev server at `http://localhost:5173` (reuse, or start `homemanager-dev` with `preview_start`).
- The user has signed in on the pane with the test account. Claude never types the password.
- `npm run lint` and `npm run build` pass.
- Prefix every record you create with `verify-` and delete it afterward.

## Driving conventions

- Use ARIA labels and visible text, not coordinates or DOM position.
- Start each recipe from the page's route; protected routes redirect to login when signed out.
- Check loading, error and empty states (workflow rule 9), then `vi` and `zh-CN`, then phone width, then the console.
- Never edit or delete household data you did not create.

## Proof and skip reporting

- Capture the action and the resulting state, not only the final screen.
- Mutation proof includes a reload and a second view of the stored value.
- Report an unreachable path with the attempted step and the unmet precondition.
- Do not report a skipped entry point as verified through another path.

## Features

| ID | Route | File |
| --- | --- | --- |
| home | `/` | [home.md](home.md) |
| tasks | `/tasks`, `/tasks/:taskId` | [tasks.md](tasks.md) |
| finance | `/finance` | [finance.md](finance.md) |
| documents | `/documents`, `/document/:id` | [documents.md](documents.md) |
| install | `/install`, pickers on `/login` and the other sign-in pages | [install.md](install.md) |

Other routes not yet mapped: `/electricity`, `/water`, `/smart-home`, `/chat`, `/profile`, `/notifications`, `/household-members`. Add a feature file when you change one.
