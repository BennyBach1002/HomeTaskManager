# Tasks

Household tasks: a list of available and assigned tasks with progress, and a task detail page. Source: `src/pages/task/MyTasksPage.jsx`, `TaskDetailPage.jsx`.

## Sub-features

- `tasks.list`: "My tasks" card with "N of M complete" progress.
- `tasks.add`: add a task through the "Add task" dialog.
- `tasks.detail`: open a task at `/tasks/:taskId`.

## How to get to it (user POV)

- Navigate to `/tasks`, or use "View all" on the home page. Tasks is not in the bottom navigation.
- Task detail: click a task row on `/tasks`.

## Driving it with the built-in browser

Preconditions: signed in; baseline from `README.md`.

- Loading: `navigate` to `http://localhost:5173/tasks`, immediately `read_page`. Expect the skeleton, then content.
- List: `get_page_text` shows "My tasks" and a "N of M complete" line. Expect no zero-filled placeholder if data failed to load.
- Add (only if the account can add tasks, the "Add task" button is visible): `find` "Add task", click it. In the dialog, `form_input` Title = `verify-task-<run id>`, pick a Category, set Due date, click the submit "Add task". Expect the dialog to close and the new title in the list.
- Persist: reload, expect `verify-task-<run id>` still listed.
- Detail: click the new task, expect `/tasks/<id>` with the same title.
- Empty and error: confirm by reading the page text that an empty list explains why and offers an Add action, and that a failed load shows a message with a retry.

## Gotchas

- The "Add task" button only shows for roles that may add tasks. If it is missing, report `tasks.add` as not verifiable for this account; do not change roles.
- Delete the `verify-task-*` record afterward from its detail page, if the UI offers delete. If it does not, tell the user the record name left behind.
