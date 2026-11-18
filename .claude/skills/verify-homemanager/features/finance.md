# Finance

Household expenses with a spending chart, category totals and a payments list. Source: `src/pages/financial/FinancePage.jsx`.

## Sub-features

- `finance.overview`: spending view toggle, monthly bars, category spending.
- `finance.add`: add an expense through the "Add expense" dialog.
- `finance.edit`: "Edit payment" dialog.
- `finance.delete`: "Delete payment" confirmation dialog.

## How to get to it (user POV)

- Navigate to `/finance`, or open it from the home page / bottom navigation.

## Driving it with the built-in browser

Preconditions: signed in; baseline from `README.md`.

- Loading and states: `navigate` to `http://localhost:5173/finance`, `read_page` right away for the skeleton, then confirm content, or an empty explanation with an "Add expense" action, or an error message with retry.
- Add: `find` "Add expense", click. The dialog fields are, in order: Amount (VND, number), Category (select), Paid on (date), "Paid in advance for a period" (toggle), Note (text). There is no separate description: the Note becomes the row title, so set Note to `verify-expense-<run id>`. Get fresh refs with `find` "textbox" after the dialog opens (refs change each time), fill Amount and Note, then click the submit "Add expense" (`find` "Add expense" returns it as `type="submit"`). The button shows "Saving…" for a few seconds. Wait for it, do not reload mid-save. Expect the dialog to close, the Note in "Recent transactions", and "Paid this month" up by the amount. (Proven 2026-11-18: ₫1,234 raised the total from ₫1,000,000 to ₫1,001,234.)
- Persist: reload, expect the payment still listed.
- Edit: click "Edit payment" on that row, change the amount, "Save", expect the new amount.
- Delete (cleanup and `finance.delete` proof): the "Delete payment" buttons come in row order, one per row, so the first one belongs to the newest row. Click the one for your row, read the dialog ("Delete this payment of ₫<amount>?") and check the amount is your test amount before confirming. The red Delete button in the dialog is not found by `find`, so click it by coordinate from a fresh screenshot. Expect the row gone and the totals back to the starting values.

## Gotchas

- Amounts are formatted per locale. Compare after switching to `vi` and `zh-CN`, not only `en`.
- Only edit or delete rows whose description starts with `verify-expense-`.
