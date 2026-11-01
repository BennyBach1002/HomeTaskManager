# Testing

## How to test a change

1. Run `npm run lint` and `npm run build` first.
2. Make sure the dev server is running (`npm run dev -- --host`, usually http://localhost:5173). Start it only if it isn't already running.
3. Open the app in the Claude app's built-in browser pane and show the pane so the user can watch. Login goes to live Firebase Auth, so Claude does not type the password: if the login page shows, ask the user to sign in with the test account above in the pane (the sign-in is remembered there), then continue.
4. Go to the changed page and check:
   - its loading, error and empty states (workflow rule 9);
   - the main actions work and the results show up where they should (for example, a new expense appears on the Finance page);
   - the page in vi and zh-CN, with no untranslated text;
   - the layout at phone width.
5. Check the browser console for errors.
6. Clean up: delete any test records you created (tasks, documents, expenses). Never edit or delete household data you didn't create, and don't change members, roles or account settings.
7. Report what you tested, what passed and what you couldn't check.
