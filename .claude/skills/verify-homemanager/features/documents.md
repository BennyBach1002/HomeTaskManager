# Documents

Household document list with search and a detail page. Source: `src/pages/document/DocumentsPage.jsx`, `DocumentDetailPage.jsx`.

## Sub-features

- `documents.list`: "Household documents" list.
- `documents.search`: filter by name with "Search by name".
- `documents.add`: "Add document".
- `documents.detail`: open `/document/:id`.

## How to get to it (user POV)

- Navigate to `/documents`, or open it from the home page / bottom navigation.

## Driving it with the built-in browser

Preconditions: signed in; baseline from `README.md`.

- States: `navigate` to `http://localhost:5173/documents`; `read_page` for the skeleton, then the list, or an empty explanation with an "Add document" action, or an error with retry.
- Search: `find` "Search by name", `form_input` a string that matches nothing, expect an empty result explanation; clear it, expect the list back.
- Add: click "Add document", fill a name starting `verify-doc-<run id>`; uploads write to Firebase Storage, so use a tiny text or image file and only if the user allows an upload.
- Detail: click a document row, expect `/document/<id>` showing the same name.

## Gotchas

- Upload goes to the live Storage bucket. Ask the user before uploading, and delete the `verify-doc-*` document afterward.
- `heic` images are converted client-side; do not use one as a first test file.
