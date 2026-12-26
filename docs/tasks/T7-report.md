# T7 report: Balances and payments

Built in the combined T5–T7 run (`docs/tasks/T5-T7.md`), under one approval.

## What changed

| File | Change |
|---|---|
| `server/src/pipeline/settle.js` | `computeBalances` and `suggestPayments` written |
| `server/src/models/Settlement.js` | New. `groupId` (indexed), `from`, `to`, `amountPaise`, `createdAt` |
| `server/src/services/balance.service.js` | New. `getBalances`, `recordSettlement` |
| `server/src/controllers/balance.controller.js` | New. Membership check, then Zod, then the service |
| `server/src/routes/group.routes.js` | Adds `GET /:id/balances` and `POST /:id/settlements` |
| `server/test/spec/t7-settle.test.js`, `server/test/api/t7-balances.test.js` | Removed `.skip`. Nothing else changed |

## How it works

**`computeBalances(memberIds, expenses, settlements)`:**
- Every member starts at 0.
- **Each expense:** the payer gains the whole amount, and each sharer loses their share.
- **Each settlement:** `from` gains (they owe less) and `to` loses (they're owed less).
- Positive means the group owes that person; negative means they owe the group.
- The balances always add up to zero, because every expense adds its amount once and its shares (which add up to the same amount, from T6) take it away again.

**Balances are never stored.** `GET /api/groups/:id/balances` loads the group's expenses and settlements and works everything out each time, so the balances can't disagree with the expenses. The response lists members in joining order with their names, plus `suggestedPayments`.

**`suggestPayments(balances)`:**
- It first throws if the balances don't add up to zero.
- Then it repeats: the **biggest debtor** pays the **biggest creditor** the smaller of the two amounts, until nobody owes anything.
- **Ties are broken by id:** ids are checked in sorted order and only a strictly bigger amount replaces the current best, so a tie goes to the smaller id and the result is always the same.
- It works on a copy, so the input isn't changed.

### Why at most n − 1 payments

Each payment sets at least one person to zero: either the debtor has paid everything or the creditor has received everything. Once a person is at zero they're never picked again. The last payment always clears **two** people at once: the last debtor and the last creditor owe each other exactly the same amount, because everything adds up to zero. So n people need at most n − 1 payments.

*Example:* Asha +2,683.66, Rohan −741.83, Meera −1,941.83 (`PLAN.md`). Meera, the biggest debtor, pays Asha 1,941.83, which clears Meera. Rohan pays Asha 741.83, which clears both. That's 2 payments for 3 people.

### Why that is not always the fewest

Take A +6, B +5, C −4, D −2, E −5 (in rupees). The method does:
1. E (biggest debtor, 5) pays A (biggest creditor, 6) **5**. A has 1 left.
2. C (4) pays B (5) **4**. B has 1 left.
3. D (2) pays A **1**. A and B are tied at 1, and A has the smaller id.
4. D pays B **1**.

That's **4 payments**. But E→B 5, C→A 4, D→A 2 settles it in **3**. The method doesn't look for groups of people whose balances cancel exactly (here {B, E} and {A, C, D}). Finding the true minimum means searching those groups, which gets very slow as the group grows. That's why `PLAN.md` calls the list "suggested", not "minimum".

**`POST /api/groups/:id/settlements`** `{ from, to, amountPaise }`, checked in this order:
1. **Membership** (`findGroupForMember`): a stranger gets 404 **before the body is read**.
2. **Zod:** `amountPaise` must be a positive whole number (0, −5 and 1.5 give 400), and `from` and `to` must differ (400).
3. **Both `from` and `to` must be members** of the group (400 `INVALID_MEMBERS`).
4. **The person recording it must be `from` or `to`**, otherwise 403 `FORBIDDEN`. The test requires 403 here, because the person is a member and can see the group.
5. Save it and return 201 `{ settlement: { id, from, to, amountPaise } }`.

A payment larger than the current debt is allowed. The balance simply goes the other way.

## Decisions

**Given in `T5-T7.md`:**
- a payment may be larger than the debt;
- the settlement response shape.

**Decisions I made:**
1. **A bad body (400) is reported before "not the payer or receiver" (403).** For example, if Rohan sends `amountPaise: 0` for a payment between Meera and Asha, he gets 400.
2. **The two routes are declared directly in the group router** (`/:id/balances`, `/:id/settlements`), so the existing login check covers them. There was no need for a separate router file.
3. **`computeBalances` adds an id it doesn't know** (a payer or sharer who isn't in the member list) instead of failing. With no way to remove members this can't happen today, but if it ever did, the balances would still add up to zero and `suggestPayments` wouldn't throw.
4. **`server/src/utils/notImplemented.js` was not deleted.** The plan said to delete it once unused, and it now is (nothing imports it), but deleting a file needs a command outside the approved list (`npm test`, `npm run lint`, `git add .`, `git commit`). **Left for Anugya to delete.**

## What could still go wrong

1. **Settlements can't be undone** (out of scope). A mistyped amount needs a second settlement the other way.
2. **Either side can record a payment without the other confirming.** A receiver could record a payment they never received; that only lowers what they're owed, so it's harmless to others. A payer could record one they never made. Confirmation is out of scope ("Paying inside the app, reminders").
3. **Large groups:** balances are recalculated from every expense and settlement on each request. That's fine at flat-share scale.
4. **Suggested payments aren't always the fewest**, as explained above.

## Test output

Before writing the code, with `.skip` removed: `Tests  11 failed | 96 passed (107)`. Two T7 tests passed already, but only because the stub throws ("refuses balances that do not add up to zero") and the routes didn't exist yet ("hides balances from strangers"). Both still pass for the right reasons now.

After `settle.js` only: `Tests  4 failed | 103 passed (107)`. The four failures were the balance API tests.

`npm test`

```
> poolledger@0.1.0 test
> npm run test --workspace server

> @poolledger/server@0.1.0 test
> vitest run

 RUN  v5.1.2 D:/Frigga/server

 Test Files  10 passed (10)
      Tests  107 passed (107)
   Start at  13:58:35
   Duration  13.43s (tests 60%, import 38%, transform 1%, worker 1%)
```

`npm run lint`

```
> poolledger@0.1.0 lint
> eslint .
```

(no problems)

## Security review

*(Added after the review at the end of the T5–T7 run; see below.)*
