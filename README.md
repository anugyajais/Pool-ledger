# PoolLedger

PoolLedger turns bank statements and payment messages into shared expenses, and shows a group who should pay whom.

## The problem

Flatmates and colleagues pay for shared things from different apps and banks. To work out who owes what, someone has to go through statements and messages by hand. The same payment often appears twice, once in the bank statement and once as an SMS, so it is easy to count it twice.

## Features

- **Import** a bank CSV or paste bank and UPI messages. Lines that cannot be read are listed with the reason, and the rest are still imported.
- **Find duplicates.** Certain ones are hidden and can be brought back. Unsure ones are shown side by side for you to decide.
- **Private by default.** Only you can see your payments until you share one with a group. Long numbers in a shared description, such as a bank reference, are hidden from the group.
- **Groups** that people join with an invite code.
- **Equal splits** that always add up to the exact total, down to the last paisa.
- **Balances and suggested payments**, which can be marked as paid.

## Screenshots

**Importing messages:** one new payment, one hidden duplicate, one to review and one unreadable line.

![Import summary](docs/screenshots/import.png)

**Reviewing a possible duplicate** in the private inbox.

![Private inbox with a side-by-side review](docs/screenshots/inbox.png)

**The group page** on a computer and on a phone.

![Group page](docs/screenshots/group.png)

<img src="docs/screenshots/group-phone.png" alt="Group page on a phone" width="320">

## Run it

You need [Node.js](https://nodejs.org) 22.22 or newer.

```bash
npm install
npm run setup   # creates server/.env with a random secret
npm run db      # starts MongoDB, keep this terminal open
```

In a second terminal:

```bash
npm run dev     # then open http://localhost:5173
```

The first `npm run db` downloads MongoDB, so it can take a few minutes. To use MongoDB Atlas or your own server instead, skip that command and set `MONGODB_URI` in `server/.env`.

### Try it with the sample data

The files in `sample-data/` are made up.

1. Create an account for Asha, and create a group.
2. On the Import page, upload `asha-bank.csv`. You should see 6 added and 1 unreadable line.
3. Paste the text of `asha-sms.txt`. You should see 1 added, 1 hidden as a duplicate, 1 to review and 1 unreadable line.
4. In the Inbox, decide about the payment that needs a review, then share a payment.
5. In a private browser window, create a second account and join with the invite code to see the group from the other side.

## How it works

```
CSV ──┐
SMS ──┴─> parse ─> same shape ─> check duplicates ─> my private inbox ─> share and split ─> balances ─> who pays whom
                                                     (review unsure ones)
```

Each parser turns its own format into the same shape, so later steps do not need to know where a payment came from.

### Duplicate rules

A new payment is compared only with the same person's earlier payments.

| | Rule | Why |
|---|---|---|
| 1 | Same reference number, amount and direction: **duplicate** | A bank reference belongs to one payment |
| 2 | Same reference, but a different amount or direction: **ask** | It may be a refund |
| 3 | Both have references and they differ: **not a duplicate** | They are two payments, even if they look alike |
| 4 | At least one has no reference, with the same amount and direction, at most one day apart: **ask** | Card messages have no reference, and guessing could hide a real payment |
| 5 | Rule 4 does not apply inside one import | Two ₹20 teas in one statement are two real payments |

### Money

- Amounts are stored as whole paise. Decimals can be slightly off in JavaScript: `1.15 * 100` is `114.99999999999999`.
- Leftover paise go to the people who joined first, so ₹100 between three is ₹33.34, ₹33.33 and ₹33.33.
- Suggested payments match the person who owes the most with the person who is owed the most. That gives at most n - 1 payments for n people, but not always the fewest possible.

## Architecture

```
client/src
  pages/         one file per page
  components/    shared pieces, such as the share dialog
  auth/          the logged-in user
  lib/           API calls, loading data, formatting
server/src
  routes/        which URL goes where
  controllers/   check the request with Zod, send the response
  services/      business rules and access checks
  models/        MongoDB collections
  pipeline/      parsing, duplicates, splitting and balances
```

A request goes from route to controller to service to model. Everything in `pipeline/` is made of pure functions with no database or Express, so it can be tested on its own.

| Collection | Holds |
|---|---|
| User | Name, email, password hash |
| Group | Name, invite code, members in joining order |
| ImportBatch | Who imported what, with a file hash so the same file cannot be imported twice |
| Transaction | One person's private payment and its status |
| Expense | A payment shared with a group, with each person's share |
| Settlement | One person paying another back |

**Access:** every payment query filters by its owner, and every group route checks membership first. Anything you may not see returns 404, so nobody can test which ids exist. The login is a JWT in an httpOnly cookie, which page scripts cannot read.

**Two clicks at once:** sharing changes a payment from "new" to "shared" in a single database update, and a unique index allows one expense per payment. If two requests arrive together, only one succeeds.

## Technologies

MongoDB with Mongoose, Express 5, React 19 and Node.js. Also React Router, Vite, Tailwind CSS, Zod, Vitest and Supertest.

## Tests

```bash
npm test
npm run lint
npm run build
```

There are 131 tests. They cover the pipeline functions, every API route against a real MongoDB, and one full story in which three people import, share and settle up. An access test checks every private route without a login, and every route with an id as a stranger.

## AI development experience

I built this with the **Code0 (CodeZero) VS Code extension**, using Claude Code as its agent. I also used Claude, outside Code0, to plan the scope, write the task briefs and most of the tests, set up the project, review each task, and make the last small fixes and the first draft of this README.

For each task, Code0 read a short brief from [`docs/tasks`](docs/tasks), explained its plan, waited for my approval, wrote the code, and left a report. Five of those tasks:

| Task | What Code0 did | What happened |
|---|---|---|
| Reading messages (T2) | Wrote the patterns for three message formats | Two messages on one line could lose a payment. The first fix was not enough, and Code0 then found another gap itself. All of these cases now have tests |
| Duplicate rules (T3) | Implemented the five rules as one pure function | It listed ten inputs where the rules give a surprising result. Some are under "Known limitations" |
| Imports and inbox (T5) | Built the upload, the review and the clean-up after a failed save | A failed import removes what it saved, so the file can be imported again |
| Balances and security review (T7) | Built balances and payments, then ran its Security Reviewer | The review found that a bank description could show a reference or phone number to the group. These are now hidden |
| The website (T8 to T10) | Built the login, import, inbox, sharing and group pages | It could not see the pages, so they were checked in a browser afterwards and a few layout details were fixed |

More detail, including what I checked myself, is in [`docs/AI_LOG.md`](docs/AI_LOG.md).

## Known limitations

- **Late bank dates.** Banks often post a card payment two or more days after the SMS. Rule 4 allows only one day, so such a payment is counted twice without a review.
- **Fixed formats.** Only one CSV layout and three message formats are supported.
- **No database transactions.** If the server stops in the middle of an import or a share, that step can be left half done. Ordinary errors are cleaned up.
- **Payments cannot be undone** once marked as paid, and a person can record paying more than they owe.
- **Two imports at the same moment** by one person are not compared with each other.
- **No browser tests.** The website was checked by hand.

## Future work

Custom splits, editing or deleting an expense, undoing a payment, column mapping for other banks, PDF statements, receipt photos, limits on login attempts, and browser tests.
