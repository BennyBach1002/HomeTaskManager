# Home

The signed-in landing page: the family status card, quick actions, overview cards and tasks. Source: `src/pages/home/HomePage.jsx`, `FamilyStatusCard.jsx`, `StatusDialog.jsx`, `QuickActionsCard.jsx`, `MyLightsDialog.jsx`.

## Sub-features

- `home.family`: one card per household member in a horizontal row, the signed-in member first.
- `home.status`: set your own status (Home, Away, Busy, Sleeping) and an optional note.
- `home.quick`: three buttons that set your status, clear its note and switch your picked lights.
- `home.lights`: "Choose my lights" or "My lights (N)" opens a picker grouped by room.
- `home.overview`: Finance, Electricity, Water and Smart home cards.
- `home.tasks`: "My tasks" and "Available tasks", with "View all".

## How to get to it (user POV)

- Navigate to `/`, or tap "Home" in the bottom navigation.

## Driving it with the built-in browser

Preconditions: signed in; baseline from `README.md`.

- Loading: `navigate` to `http://localhost:5173/`, immediately `read_page`. Expect a skeleton, then content.
- Family: the list labelled "Family status" has one item per member. At phone width the row scrolls sideways and the page does not.
- Picker: only your own card is a button. `find` "Set your status", click it, and expect a dialog with four statuses and a note field. "Save" is disabled until a status is chosen.
- Save (ask the user first): note your current status and note, save a `verify-` note, reload, and expect it to persist. Then restore what was there.
- Quick actions (ask the user first, same as Save): tap one, expect your family card to change, then restore your status and note with the picker. With lights picked it also switches real devices, so ask for that too.
- Lights picker: opening it is safe. "Save" writes to your account, so ask first and restore your ticks.
- Navigation: "View all" opens `/tasks`; "IoT" in the bottom bar opens `/smart-home`.
- Empty and error: a household with one member shows "Only you so far". A failed members load shows a message with "Retry". Confirm in the tests when the account cannot reach these states.

## Gotchas

- A saved status is visible to the family at once, and the database rules may not keep it private. Do not save one without the user's yes.
- A status cannot be cleared from the app. If you start at "No status yet", you cannot restore it, so say so before saving.
- Do not tap another member's card expecting a picker, and never change members to reach the "only you" state.
- The overview "Smart home" card counts real switches. Do not toggle them from this recipe, and do not tap a quick action while lights are picked without the user's yes.
