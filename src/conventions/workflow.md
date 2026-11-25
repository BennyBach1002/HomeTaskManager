# Workflow

1. Read the related page, slice and service before changing a feature.
2. Keep changes small and scoped to the request.
3. Add new screens under `src/pages/<feature>/` and register the route in `App.jsx`.
4. Update all locale files when adding or changing text.
5. Run `npm run lint` and `npm run build` before calling a change done.
6. Never commit secrets or Firebase config changes without asking.
7. When adding new a file to `src/pages/` find its according named folder to put the file in if no folder is related create a new folder with a designated name
8. If needed to update Firebase rules, update in `src/firebase.rule` file use a command above the updated code to seperate rules for storage and rules for firestore
9. Every page that loads data must handle all three states: loading (`SkeletonScreen`), error (show the error message with a way to retry, never a blank or zero-filled page) and empty (explain why there is nothing yet and offer the next action, e.g. an "Add" button).

## Commits and PR history

Future readers, human or AI, rely on this history to learn why the code is the way it is.

- Title: `type(scope): what changes`, with type `feat`, `fix`, `refactor`, `perf`, `test`, `docs` or `chore`.
- Commit body: why the change was needed, the cause for a fix, and anything a later change must not undo. It must make sense without the PR page, because PR descriptions are not in `git log`.
- PR description: use every heading in `.github/pull_request_template.md`, including when creating the PR from the command line. Write "None" under a heading with nothing to say.
- If the PR changes after opening, update its description before merging.
- When a review comment changes the code, reply with what changed and the commit. If it doesn't, reply with why.
- Only the human ticks the "Human review" box. AI leaves it empty.
- History says what was true then. Check the current code before relying on it.
- Never put secrets, tokens or household data in a commit, PR or comment.
