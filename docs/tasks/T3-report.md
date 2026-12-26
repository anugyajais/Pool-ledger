# T3 report: Duplicate rules

## What changed

| File | Change |
|---|---|
| `server/src/pipeline/dedupe.js` | `classifyTransaction` written, with the helpers `compareWith`, `hasReference` and `daysApart` |
| `server/test/spec/t3-dedupe.test.js` | Removed `.skip`. Added a block "T3: agreed edge cases" with 1 test. No existing test was changed |

## Decisions

**How it works.** `classifyTransaction` goes through `existing` once and compares the candidate with each earlier payment using `compareWith`:
- A certain duplicate (rule 1) is returned straight away, so it always beats an unsure one.
- The first unsure match (rule 2 or 4) is remembered while the loop keeps looking for a certain one.
- If nothing matches, the result is `{ result: 'unique' }`.

**Each rule is labelled `// Rule N`** in `compareWith`:
- **Both have references.** Equal references with the same amount and direction is **rule 1** (duplicate). Equal references otherwise is **rule 2** (review). Different references is **rule 3** (unique, and rule 4 is not checked).
- **At least one has no reference.** The same `batchId` is **rule 5** (unique). Otherwise, the same amount and direction at most one day apart is **rule 4** (review).

**Agreed with Anugya:**
- Earlier payments with `status: 'duplicate'` are skipped. There is a test for it, which also checks that the match points at the original rather than its hidden copy.
- With two unsure matches, the first in `existing` order is reported.
- `null`, `undefined` and `''` all mean "no reference".
- Rule 1 ignores the date, as the test requires.

**Other decisions:**
- Days apart are counted with `Date.parse`. It reads `YYYY-MM-DD` as UTC midnight, so the difference is always a whole number of days and time zones cannot change it. 31 Dec to 1 Jan is 1 day (tested).
- Rule 5 only switches off rule 4, as `PLAN.md` words it. Two rows in one import with the same reference are still caught by rule 1 or rule 2.
- The function is pure. It only reads its inputs and returns new objects.

## Notes for T5

- Pass payments from earlier imports **and** the rows already saved from the current import, each with its `batchId` and `status`. Otherwise rules 1 and 2 cannot catch a repeat inside one file.
- The order of `existing` decides which unsure match is reported. Oldest first seems the most natural.
- Query only the logged-in user's payments (`ownerId`). The function cannot check that.

## Inputs where these rules give a surprising result

These come from the rules as written. None of them has been changed.

1. **The same card SMS pasted twice in one paste becomes two payments.** Card messages have no reference, and rule 5 says rows in one import are never compared under rule 4. (The same UPI message pasted twice *is* caught, by rule 1.)
2. **Bank dates are often a day or two later than the SMS.** A statement usually shows the posting date. A card payment on the 20th that posts on the 22nd is 2 days apart, so rule 4 doesn't fire and the payment is counted twice with no review.
3. **Rule 1 ignores date and description.** A reference reused months later, or a card reference that happens to equal a UPI reference, hides a real payment as a certain duplicate. It can be brought back, but only if the user notices.
4. **A refund** with the same UPI reference as the original payment (same reference, other direction) goes to review as a reference conflict, even though it's a real, separate credit.
5. **References are compared exactly as text.** `0635210000101` and `635210000101`, or one with a space, count as different references. That is rule 3 (unique), so a real repeat gets through silently.
6. **An overlapping second statement** (a different file, so the file-hash check doesn't stop it) sends every card row without a reference to review. With a long overlap that is a lot of reviews.
7. **Rule 4 ignores the description.** Two genuine ₹20 teas a day apart, one from the bank CSV and one from an SMS, go to review.
8. **A reference Excel damaged** becomes `null` in T1, so that row can only match through rule 4: a review instead of a certain duplicate, and nothing at all if the dates are more than a day apart (see 2).
9. **Only one match is reported.** If a payment is unsure against two earlier ones, only the first is linked, so the review shows one side-by-side pair.
10. **Payments waiting for review are still compared.** A third copy can be matched to an unsure one rather than the original. If a hidden duplicate is later restored, it takes part in comparisons again.

## Test output

Before writing the code, with `.skip` removed: `Tests  15 failed (15)`, all with `Not implemented yet: see T3 in docs/PLAN.md`. After adding the agreed test: `Tests  16 failed (16)`.

`npm test -- t3`

```
> poolledger@0.1.0 test
> npm run test --workspace server t3

> @poolledger/server@0.1.0 test
> vitest run t3

 RUN  v5.1.2 D:/Frigga/server

 Test Files  1 passed (1)
      Tests  16 passed (16)
   Start at  12:46:37
   Duration  449ms (import 43%, tests 22%, transform 19%, worker 15%, environment 1%)
```

`npm run lint`

```
> poolledger@0.1.0 lint
> eslint .
```

(no problems)

`npm test` (full suite): `Test Files  4 passed | 6 skipped (10)`, `Tests  52 passed | 53 skipped (105)`. T1 and T2 still pass.

Nothing was committed.
