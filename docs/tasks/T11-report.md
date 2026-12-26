# T11 report: Access checks and the full story

Built in the combined T8–T11 run (`docs/tasks/T8-T11.md`, following `T11.md`), under one approval. **Tests only: no server code was changed.**

## What is covered

### `server/test/api/t11-access.test.js`

**One table, `ROUTES`, with one line per route**: method, path and the body a stranger would send. It lists every route except health, register, login and logout. A new route is one new line.

| Method | Path |
|---|---|
| GET | `/api/auth/me` |
| GET, POST | `/api/groups` |
| POST | `/api/groups/join` |
| GET | `/api/groups/:group` |
| GET, POST | `/api/groups/:group/expenses` |
| GET | `/api/groups/:group/balances` |
| POST | `/api/groups/:group/settlements` |
| POST | `/api/imports/csv`, `/api/imports/sms` |
| GET | `/api/transactions` |
| POST | `/api/transactions/:unsure/review` |
| PATCH | `/api/transactions/:payment` |

- **Every route (14 tests):** without a login, the answer is **401** with code `NOT_LOGGED_IN`.
- **Every route with an id (7 tests):**
  - Asha owns a group with Rohan, has imported her CSV and messages, and has shared the electricity bill. A logged-in **stranger** then sends the route with a body that *would* change Asha's data if the check were missing: share Asha's dinner, record a payment to Asha, keep Asha's unsure payment, mark Asha's payment as personal.
  - Each request gets **404**.
  - **Asha's inbox, group, expenses and balances are exactly equal before and after.**

### `server/test/api/t11-full-story.test.js`

One test, through the API only:
1. Asha, Rohan and Meera sign up and form a group.
2. Asha imports her CSV (6 added, 1 error on line 8) and her messages (1 added, 1 duplicate, 1 to review, 1 error on line 4). Rohan imports his messages (2 added).
3. Asha settles the unsure groceries message as the same payment. The review list is then empty.
4. She marks the cab as personal.
5. She brings back the dinner message that was hidden automatically (`keep` → `new`).
6. They share the four bills from `PLAN.md` (dinner, electricity and groceries by Asha, broadband by Rohan) between all three. The group has 4 expenses.
7. The balances and suggested payments are exactly those in `PLAN.md`: Asha +₹2,683.66, Rohan −₹741.83, Meera −₹1,941.83; Meera pays Asha ₹1,941.83, Rohan pays Asha ₹741.83.
8. Meera and Rohan each record the suggested payment.
9. **At the end, every balance is 0 and there are no suggested payments.**

## Bug found

**A payment that was brought back from the duplicates can't be hidden again.** `T11.md` asks for "brings back a payment that was hidden automatically, then hides it again". The second half isn't possible through the API.

**How to repeat it:**
1. Register, import `sample-data/asha-bank.csv`, then paste `sample-data/asha-sms.txt`.
2. `GET /api/transactions?status=duplicate` lists the dinner message (`spicehub@demobank`, reason `same_reference`).
3. `POST /api/transactions/<its id>/review` with `{ "decision": "keep" }` returns 200, and its status is now `new`.
4. `POST /api/transactions/<same id>/review` with `{ "decision": "duplicate" }` returns **409 `INVALID_STATUS`**. In the test, the response had no `transaction`, which is how it failed.
5. `PATCH /api/transactions/<same id>` with `{ "status": "duplicate" }` returns **400**, because only `personal` and `new` are allowed.

**Why:** in `server/src/services/transaction.service.js`, a review only accepts payments whose status is `needs_review` or `duplicate` (`REVIEWABLE`). After "keep", the payment is `new`, and nothing else can set `duplicate`. **That rule was my own decision in T5**, so the gap is mine. Its `duplicateOf` and `duplicateReason` are still stored, so the server still knows what it matched.

**Effect on the website:** in the inbox, "Keep this one too" on a duplicate is a one-way step. The payment moves to New, and there's no button to hide it again.

**Suggested fix (a server change, for Anugya to decide):** let a review with `decision: 'duplicate'` also accept a `new` payment **that has a `duplicateOf`**. For example, the review's update could match `{ status: { $in: ['needs_review', 'duplicate'] } }`, or `{ status: 'new', duplicateOf: { $ne: null } }` when the decision is `duplicate`. Then add the "hides it again" step back to the full-story test, and a "Hide again" button for kept duplicates in the inbox.

**What I committed:** per `T11.md`, the failing step is **left out of the commit**. The full-story test stops after bringing the dinner message back, with a comment pointing here. Everything else in the story is tested and passes.

## What isn't covered

1. **The table isn't checked against the real routes.** If someone adds a route and forgets the table line, no test notices. Reading Express's internal router list would catch it, but that relies on Express internals.
2. **The 404 check covers routes with an id.** Routes without one (`GET /transactions`, `GET /groups`, imports) are covered by T4/T5 tests showing a stranger sees only their own data, not by this table.
3. **The access test doesn't cover a member of the group** doing something only the payer or receiver may do. T7's test covers the 403 for settlements.
4. **No test runs the website** (no browser tests; adding a package is ruled out).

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
✓ built in 552ms
```

`npm test`

```
 Test Files  12 passed (12)
      Tests  130 passed (130)
   Start at  15:21:06
   Duration  18.36s (tests 56%, import 42%, transform 1%)
```

There are 130 tests: the earlier 108, plus 21 in the access table and 1 full story.
