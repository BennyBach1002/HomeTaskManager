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
