# T10 report: Sharing, balances and payments

Built in the combined T8–T11 run (`docs/tasks/T8-T11.md`), under one approval.

**I have not seen these pages in a browser.** `npm run build` proves the code compiles. The check below is a reading of the code against the rules, not a visual test. Please share a payment and mark one as paid by hand, on a phone-sized window too.

## What I built

| File | What it does |
|---|---|
| `client/src/components/Modal.jsx` | The built-in `<dialog>`, opened with `showModal()`. It traps focus, closes with Escape (except while saving), and returns focus to the button that opened it. Content is rendered only while open, so each opening starts fresh |
| `client/src/components/ShareDialog.jsx` | "Share this payment": choose a group, then the people, and see roughly what each pays |
| `client/src/pages/Inbox.jsx` | Adds **Share** for new payments where money was paid out (never for money received). After sharing: "Shared with Flat 12.", and both lists reload |
| `client/src/pages/Group.jsx` | The full group page (below) |

**Share dialog:**
- **Choosing:** first a group, from a labelled `<select>` starting at "Choose a group". Then the people as checkboxes, **everyone ticked at first** (choosing another group ticks everyone again).
- **Preview:** "Each person pays about ₹291.83. The exact split gives any leftover paise to the people who joined first." It's the total divided by the number of people, rounded. The server makes the exact split.
- **Checks:** with nobody ticked, an error next to the people list (linked with `aria-describedby`) and the Share button is disabled.
- **With no group yet:** "You are not in a group yet. Create or join a group first.", linking to `/`.
- **Saving:** the Share button is disabled while sending ("Sharing…"), and server errors are shown in an alert.

**Group page, in this order:**
1. **My position in one line:** "You get back ₹2,683.66", "You owe ₹741.83" or "You are settled up".
2. **Suggested payments**, with one line explaining they're one way to settle up, made outside the app.
   - **Wording:** "Meera pays Asha ₹1,941.83", and "You pay Asha" / "Meera pays you" when it's me. They're called "suggested", never "minimum". With none: "Nobody needs to pay anyone right now."
   - **"Mark as paid"** is shown **only when I'm the payer or the receiver**. It opens a confirmation dialog: "… This cannot be undone in the app." It has "Yes, mark as paid" (disabled while saving) and "Cancel".
   - **Afterwards:** the balances reload, and "Recorded a payment of ₹1,941.83 from Meera to Asha." is announced.
3. **Everyone's balance**, with words next to each amount ("gets back", "owes", "settled up") and "(you)" after my name.
4. **Shared expenses:** description, date, who paid ("you" or a name), the amount, and "Your share ₹291.84" or "You are not in this split". With none, it points to the inbox.
5. **Then the members and the invite code** with Copy (from T8).

**How the page loads:** the group, its balances and its expenses load together. If any request fails, one error with "Try again" retries all three. A stranger gets the server's "Group not found." there, with the "All groups" link above.

## My own check against `T8-T11.md`

I re-read every page (Login, Register, Groups, Group, Import, Inbox, the Share and confirmation dialogs, Layout) one rule at a time.

**Fixed before this commit:**
1. **A confirmation dialog could be closed with Escape while saving.** Then the page thought it was still open, and an error from the request would land in a closed dialog. `Modal` now takes `canClose`, and "Mark as paid" passes `canClose={!busy}`.
2. **Inbox lists weren't reloaded after a failed action** (for example a 409 when the payment had changed in another tab), so they could stay out of date. They now reload after success **and** failure.
3. **The "Recorded…" message was built by swapping words** in the sentence ("pays" → "paid"). That was fragile and hard to explain. It's now a plain sentence from the names and amount.

**Checked and holding** (by reading the code):
- **The four states:** the groups list, group page, both inbox lists and the groups list inside the Share dialog all use `LoadState` (loading, error with "Try again", empty with a hint, data). The import page doesn't load data.
- **Disabled while saving:** log in, register, log out, create and join group, both imports, every inbox action (a payment's buttons are disabled while its action runs), Share, and "Yes, mark as paid". Copy sends no request.
- **Labels and error links:** every input, select, checkbox and radio has a visible label (radios and checkboxes inside a `fieldset` with a `legend`). Field errors use `aria-describedby`. Server messages appear in a `role="alert"` region next to the form. Results appear in `role="status"` regions that are always present, so new text is announced.
- **Keyboard:** only native links, buttons and inputs are used, with no click handlers on plain elements. A teal `:focus-visible` outline is on everything. Dialogs use `showModal()`, so focus is trapped and returned.
- **360px wide:**
  - the header wraps, with the links on their own line;
  - long names and descriptions use `break-words` or `truncate`, and references use `break-all`;
  - amounts don't wrap (`whitespace-nowrap`), and rows use `flex-wrap`, so a large amount drops below the description instead of pushing the page wider;
  - example text wraps inside its box;
  - dialogs are at most the screen width minus 2rem.
- **A 401 partway through:** any request with 401 `NOT_LOGGED_IN` runs the handler in `api.js`, the user becomes `null`, and `RequireAuth` sends you to `/login` remembering the page, so you come back after logging in. A wrong password is a different code and stays on the form.
- **Colour:** never the only signal. Amounts always have words, and the current nav link is also bold and underlined.
- **Wording:** "payment", never "transaction"; "suggested", never "minimum"; the server's message is shown whenever there is one.

**Found but not changed:**
- **After sharing,** the payment moves out of the New list, so the button that opened the dialog is gone and focus returns to the page body. A screen reader still hears "Shared with …".
- **The Share dialog can be closed with Escape while sharing.** The request still finishes and the inbox shows the result, but an error from that request would not be visible. That's minor and left as is.
- **"Mark as paid" can be opened again** in the moment while the balances reload after a payment. The server would accept a second confirmation, because payments may exceed the debt (decided in T7). Recording it twice would mean confirming twice in a dialog that names the amount, so this is left as is.
- **`client/src/pages/Status.jsx` still exists** (see the T8 report). It's unused, but deleting it needs a command outside the approved list.

## Decisions I made

1. **"You pay Asha" / "Meera pays you"** when I'm in the suggested payment, instead of my own name.
2. **The share preview is one "about ₹X each" line**, not a per-person table. The exact split (leftover paise by joining order) comes from the server.
3. **Members and the invite code sit at the bottom** of the group page, after the four sections the brief puts in order.
4. **No server changes were needed** for T10.

## What could still go wrong

1. **Unseen layout and focus behaviour** (see the top of this report).
2. **"Mark as paid" records the full suggested amount.** A partial payment can't be entered from the website (the API allows it, but the brief asks only for "Mark as paid").
3. **Settlements can't be undone in the app**, which is why the confirmation says so.
4. **The clipboard fallback** applies on plain-HTTP hosts.

## Checks

`npm run lint`

```
> poolledger@0.1.0 lint
> eslint .
```

`npm run build`

```
vite v8.4.6 building client environment for production...
✓ 111 modules transformed.
dist/index.html                   0.45 kB │ gzip:  0.29 kB
dist/assets/index-Ck1A21tj.css   14.35 kB │ gzip:  3.82 kB
dist/assets/index-CoYu4bjB.js   287.92 kB │ gzip: 89.95 kB
✓ built in 474ms
```

`npm test`

```
 Test Files  10 passed (10)
      Tests  108 passed (108)
```
