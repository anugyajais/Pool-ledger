# T6 report: Sharing and splitting

Built in the combined T5–T7 run (`docs/tasks/T5-T7.md`), under one approval.

## What changed

| File | Change |
|---|---|
| `server/src/pipeline/split.js` | `splitEqually` written |
| `server/src/models/Expense.js` | New. `groupId` (indexed), `transactionId` (**unique**), `paidBy`, `description`, `occurredOn`, `amountPaise`, `shares [{ userId, sharePaise }]`. No reference field |
| `server/src/services/expense.service.js` | New. `shareTransaction`, `listExpenses` |
| `server/src/controllers/expense.controller.js` | New. Membership check, then Zod, then the service |
| `server/src/routes/expense.routes.js` | New. `GET /` and `POST /`, with `mergeParams` |
| `server/src/routes/group.routes.js` | Mounts the expense router at `/:id/expenses`, inside the group router, so the login check runs once |
| `server/test/spec/t6-split.test.js`, `server/test/api/t6-expenses.test.js` | Removed `.skip`. Nothing else changed |

## How it works

**`splitEqually(totalPaise, memberIds)`:**
- Each person gets `Math.floor(total / n)`, and the first `total % n` people get one paisa more. ₹875.50 between three is 29184, 29183, 29183.
- The shares always add up to the total, because the leftover is always less than n and is handed out one paisa each.
- An empty list throws.

**`POST /api/groups/:id/expenses`** `{ transactionId, memberIds }`, checked in this order:
1. **Membership:** `findGroupForMember` (from T4). A stranger gets 404 before the body is read.
2. **Zod:** `transactionId` is a string, and `memberIds` is a non-empty array of strings.
3. **The chosen people:**
   - Repeated ids give 400, and any id that isn't a member gives 400 (this covers `'not-an-id'` and strangers).
   - They are then put **in the order they joined the group** (`group.members` filtered by the chosen set), so leftover paise follow joining order whatever order the ids arrived in.
4. **Mark the payment as shared:** one `findOneAndUpdate({ _id, ownerId, status: 'new', direction: 'debit' }, { status: 'shared' })`.
   - If nothing matches and it isn't the user's payment, the answer is 404 (someone else's payment looks the same as a missing one).
   - Otherwise it is 409 `NOT_SHAREABLE`: money received, personal, waiting for review, or already shared.
   - **A double click:** both requests try this update, only one can change `new` to `shared`, and the other gets 409. The unique `transactionId` on Expense is a second guard.
5. **Create the expense** with the payment's description, date and amount, the owner as `paidBy`, and the split.

**If creating the expense fails** after the payment was marked as shared:
- the service puts the payment back with `updateOne({ _id, status: 'shared' }, { status: 'new' })` and passes the error on, so the payment is never stuck as "shared" with no expense and can be shared again;
- **the exception** is a duplicate-key error on `transactionId`, which means an expense for that payment already exists. Then the payment really is shared, so it is left alone and the answer is 409.

**`GET /api/groups/:id/expenses`:** membership first, then the group's expenses, newest first. Each is `{ id, description, occurredOn, amountPaise, paidBy, shares }`. **The bank reference is never returned**, because the Expense model doesn't store it (there is a test for this).

## Decisions

**Given in `T5-T7.md`:**
- mark shared first, then create, and put the payment back on failure;
- the payer doesn't have to be one of the sharers (a test splits Asha's payment only to Rohan).

**Decisions I made:**
1. **A duplicate key on `transactionId` doesn't undo the status**, as explained above. Putting it back to `new` would let an already-shared payment be shared again.
2. **Bad people lists** (repeated people, or someone outside the group) are 400 `INVALID_MEMBERS`, with a message saying which rule failed.
3. **Expenses are listed newest first** (`occurredOn` desc, then `_id` desc).
4. **The expense routes are mounted inside the group router** (`/:id/expenses`, `mergeParams`), so `requireAuth` runs once and every expense route starts from the group id.
5. **The membership check is done in the controller**, before Zod parses the body, so strangers always get 404, the same rule T7 asks for.

## What could still go wrong

1. **The server dies between the two steps.** If the process stops after the payment is marked `shared` but before the expense is saved, the payment stays `shared` with no expense, and nobody can share it or bring it back from the app. A database fix (set it back to `new`) or real transactions would be needed.
2. **The put-back can itself fail** (for example if the database disconnects at that moment). The same stuck state then results.
3. **An expense can't be undone or edited** (out of scope). A payment shared with the wrong people stays that way.
4. **People who leave a group:** removing members is out of scope, so every `userId` in an expense is always a current member.

## Test output

Before writing the code, with `.skip` removed: `Tests  8 failed | 86 passed | 13 skipped (107)`. Two T6 tests passed already, but only because the stub throws ("refuses to split between nobody") and the route didn't exist yet ("blocks strangers… with 404"). Both still pass for the right reasons now.

`npm test`

```
> poolledger@0.1.0 test
> npm run test --workspace server

> @poolledger/server@0.1.0 test
> vitest run

 RUN  v5.1.2 D:/Frigga/server

 Test Files  8 passed | 2 skipped (10)
      Tests  94 passed | 13 skipped (107)
   Start at  13:55:30
   Duration  11.17s (tests 55%, import 43%, transform 1%, worker 1%)
```

`npm run lint`

```
> poolledger@0.1.0 lint
> eslint .
```

(no problems)
