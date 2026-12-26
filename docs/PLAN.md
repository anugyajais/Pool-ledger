# PoolLedger: scope and build plan

**Submit by Sunday 27 December, 12:00 noon.** The real deadline is 6:50 PM the same day. The gap is for things going wrong.

## The problem

Flatmates and colleagues pay for shared things from different apps and banks. Working out who owes what means digging through statements and messages by hand, and the same payment often shows up twice: once in the bank statement and once as an SMS.

PoolLedger reads those records, removes the repeats, lets each person choose what to share, and gives the group a short list of who pays whom.

## Scope

| In the MVP | Not in the MVP (list under "Future work" in the README) |
|---|---|
| Sign up, log in, log out | Password reset, Google login |
| Create a group, join with an invite code | Roles, removing members |
| Import a bank CSV, in one fixed format | PDF statements, a column mapper for other banks |
| Paste bank or UPI messages, in three fixed formats | Reading messages from the phone |
| Private inbox for each person's payments | Adding a payment by hand, receipt photos, live bank connections |
| Find duplicates and review the unsure ones | Machine learning, automatic categories |
| Split a payment equally | Custom amounts, percentages, recurring bills, other currencies |
| Balances, suggested payments, mark as paid | Paying inside the app, reminders |

**Rule until Sunday:** a new idea goes under "Future work", not into the code.

## How it works

```
CSV ──┐
SMS ──┴─> parse ─> same shape ─> check duplicates ─> my private inbox ─> share and split ─> balances ─> who pays whom
                                                     (review unsure ones)
```

Each person imports their own records. **Nobody else can see an imported payment until its owner shares it with a group.** This matters because a bank statement also contains salary, medical and personal payments.

### Duplicate rules

A new payment is compared only with the same person's earlier payments. Skip ones already marked as duplicates.

1. Same reference number, amount and direction: **duplicate**. Hide it, but let the user bring it back.
2. Same reference number but a different amount or direction: **ask the user**.
3. Both have reference numbers and they differ: **not a duplicate**.
4. At least one has no reference, with the same amount and direction, and dates at most one day apart: **ask the user**.
5. Rule 4 does not apply inside one import. Two ₹20 teas in one statement are two real payments.

If several payments match, a certain duplicate (rule 1) wins over an unsure one.

### Money rules

- Store money as whole paise, never as decimals. In JavaScript, `0.1 + 0.2` is not `0.3`.
- Shares must add up to exactly the total. ₹100 split three ways is ₹33.34, ₹33.33 and ₹33.33.
- In every group, all balances add up to zero.
- Call the payment list "suggested", not "minimum". The method gives at most n - 1 payments for n people, but a shorter list sometimes exists.

## Data model

| Collection | Fields | Indexes |
|---|---|---|
| User | name, email, passwordHash | email (unique) |
| Group | name, inviteCode, members[], createdBy | inviteCode (unique), members |
| ImportBatch | ownerId, source, fileHash (CSV only), counts, createdAt | ownerId + fileHash (unique, only where fileHash exists) |
| Transaction | ownerId, batchId, source, occurredOn, amountPaise, direction, description, reference, status, duplicateOf, duplicateReason | ownerId + reference, ownerId + amountPaise + occurredOn |
| Expense | groupId, transactionId, paidBy, description, occurredOn, amountPaise, shares[] | transactionId (unique), groupId |
| Settlement | groupId, from, to, amountPaise, createdAt | groupId |

`Transaction.status` is one of `new`, `needs_review`, `duplicate`, `personal`, `shared`.

- The unique `transactionId` on Expense means a double click cannot share one payment twice.
- The unique `fileHash` means the same file cannot be imported twice.
- `occurredOn` is a `YYYY-MM-DD` string, so time zones cannot move a payment to another day.
- Do not store the original message text or account numbers.

## API

All routes start with `/api`. Everything except health, register and login needs a logged-in user.

| Method and path | What it does |
|---|---|
| `GET /health` | API and database status (done) |
| `POST /auth/register`, `/auth/login`, `/auth/logout` | Sets or clears the login cookie |
| `GET /auth/me` | The current user |
| `POST /groups`, `GET /groups`, `GET /groups/:id` | Create, list, view |
| `POST /groups/join` | `{ inviteCode }` |
| `POST /imports/csv` | File upload, 1 MB limit |
| `POST /imports/sms` | `{ text }` |
| `GET /transactions?status=` | My inbox only |
| `POST /transactions/:id/review` | `{ decision: "duplicate" \| "keep" }` |
| `PATCH /transactions/:id` | `{ status: "personal" \| "new" }` |
| `GET /groups/:id/expenses` | Shared expenses |
| `POST /groups/:id/expenses` | `{ transactionId, memberIds }` |
| `GET /groups/:id/balances` | Balances and suggested payments |
| `POST /groups/:id/settlements` | `{ from, to, amountPaise }` |

Both import routes return the same summary: `{ added, duplicates, needsReview, errors: [{ line, message }] }`.

Errors always look like `{ "error": { "code", "message", "details" } }`.

**Access rules, checked on the server every time:**
- Every transaction query includes the logged-in user's `ownerId`.
- Every group route checks membership first.
- If something isn't yours, return 404, not 403, so ids cannot be probed.
- Only debits can be shared. Only the payer or the receiver can record a settlement.

## Tasks

T1 to T7 already have tests: `server/test/spec` for the pipeline and `server/test/api` for the routes, which also show the exact responses. Remove `.skip`, watch them fail, then write the code until they pass. Commit after every task.

### Friday night: tools and the core logic

- [ ] **S1** Publish the repository to GitHub.
- [ ] **S2** Run the setup task, then the start task. The page should say "Everything is connected".
- [ ] **S3** Select the repository in CodeZero and get one answer from Claude Code through it.
- [ ] **T1** Amounts and bank CSV: `money.js`, `parseCsv.js`
- [ ] **T2** Messages: `parseSms.js` *(Code0 log 1)*
- [ ] **T3** Duplicates: `dedupe.js` *(Code0 log 2)*

### Saturday until mid-afternoon: the rest of the backend

- [ ] **T4** Models, register/login, groups
- [ ] **T5** Import routes, inbox, review *(Code0 log 3)*
- [ ] **T6** Equal split: `split.js`, expense routes
- [ ] **T7** Balances and suggested payments: `settle.js`, routes

**Check:** import both of Asha's sample files. The result should match "Expected results" below.

### Saturday evening: the frontend

- [ ] **T8** Login, register, group list, create and join
- [ ] **T9** Import page, private inbox, side-by-side duplicate review *(Code0 log 4)*
- [ ] **T10** Share and split form, balances, mark as paid

### Sunday: finish and submit by noon

- [ ] **T11** One API test for the full story, plus tests that a non-member and a stranger are blocked *(Code0 log 5)*
- [ ] **T12** Loading, empty and error states, and a check at phone width
- [ ] **T13** README, screenshots, AI log
- [ ] **T14** Clone the public repository into a new folder and follow your own README. Then submit.

**Already cut to save time:** custom split, adding a payment by hand, demo video.
**Next to cut if needed:** marking a payment as paid.
**Never cut:** CSV and SMS import, duplicate review, equal split, balances, README, AI log.

## Expected results from the sample data

| Step | Result |
|---|---|
| Import `asha-bank.csv` | 6 added, 0 duplicates, 0 to review, 1 error (line 8) |
| Then import `asha-sms.txt` | 1 added (cab), 1 duplicate (dinner), 1 to review (groceries), 1 error (line 4) |
| Import `rohan-sms.txt` as Rohan | 2 added |

Now mark the groceries SMS as a duplicate. Share Asha's dinner, electricity and groceries, and Rohan's broadband, equally between Asha, Rohan and Meera, in that order.

| Person | Balance |
|---|---|
| Asha | is owed ₹2,683.66 |
| Rohan | owes ₹741.83 |
| Meera | owes ₹1,941.83 |

Suggested payments: Meera pays Asha ₹1,941.83, and Rohan pays Asha ₹741.83.

## Working with CodeZero

Each task has a short brief in `docs/tasks`. CodeZero reads the brief, explains its plan, waits for approval, writes the code and leaves a report next to the brief. Fill in `docs/AI_LOG.md` straight after each logged task.

## Questions to be ready for

1. Why store paise instead of rupees?
2. Why are two ₹20 payments in one statement not duplicates?
3. What happens if someone clicks "Share" twice quickly?
4. Why doesn't the suggested payment list always have the fewest payments?
5. How do you stop one flatmate from seeing another's bank payments?
6. What would you change to support a second bank?
7. Where did the AI get something wrong, and how did you notice?
