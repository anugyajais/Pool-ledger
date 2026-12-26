# T2 report: Bank and UPI messages

## What changed

| File | Change |
|---|---|
| `server/src/pipeline/parseSms.js` | `parseSms` written, with a `FORMATS` list and a `parseMessage` helper. Reuses `parseAmountToPaise` (`money.js`) and `toIsoDate` (`dates.js`) from T1 |
| `server/test/spec/t2-sms.test.js` | Removed `.skip`. Added a block "T2: agreed edge cases" with 3 tests. No existing test was changed |

## Decisions

**One entry per format.** `FORMATS` holds three entries (UPI debit, UPI credit, card spend). Each has a `direction` and a `pattern`. Every pattern names the same parts (`amount`, `date`, `party`, and `reference` for UPI), so `parseMessage` never needs to know which format matched. A fourth format is one more entry.

**The patterns, piece by piece**
- `^ … $`: the whole line must match.
- `Rs\.(?<amount>[\d,.]+)`: "Rs." then digits, commas and dots. The pattern only cuts the amount out; `parseAmountToPaise` decides whether it is valid, so T1's comma and decimal rules apply unchanged.
- `A\/c \S+` / `Card \S+`: the masked account or card. It is matched but **not captured**, so it is never stored.
- `on (?<date>\d{2}-\d{2}-\d{2})`: a `DD-MM-YY` date. It becomes `toIsoDate(2000 + YY, MM, DD)`.
- `VPA (?<party>\S+)\.`: the UPI id, without the full stop after it.
- `UPI Ref (?<reference>\d+)\.`: the reference, digits only.
- Card: `at (?<party>(?:(?!\d{2}-\d{2}-\d{2}).)+?) on (?<date>…)\.`: the shop name is taken one character at a time, and each character is checked not to start a `DD-MM-YY` date. So the name can never contain a date, and it stops at the " on " before the date, so `SHOP ON WHEELS` stays whole. *(It was `.+?`, which could stretch into a second message. See point 3.)*
- `-[A-Za-z][A-Za-z ]*$`: the bank's signature, letters and spaces only *(T2 fix; it was `-.+$`, which could swallow a second message)*.

**Order of checks for each line:**
1. More than one message.
2. No matching format.
3. Bad amount.
4. Impossible date.

Each failure is an error with its line number. None of the messages repeat the line or any value from it.

**Two messages on one line** *(agreed with Anugya)*: `-.+$` would swallow a second message and lose that payment silently. So a line where the start of an amount appears more than once is reported as *"This line seems to contain more than one message. Put each message on its own line"*. It is not split. Since the T2 fix, "the start of an amount" is `/\b(?:Rs\.?|INR) ?\d/gi`: `Rs` with or without a dot, or `INR`, an optional space, then a digit, in any case.

**Defaults agreed with Anugya:**
- A year of `YY` means 20YY.
- Patterns are case-sensitive.
- Any bank signature is accepted, as long as it is letters and spaces (since the T2 fix).
- Repeated spaces are collapsed to one before matching.
- A UPI reference can be any number of digits.
- A message broken across two lines gives two errors, not a guess.

Lines are split on `\r?\n`, so Windows line endings work, and blank lines are skipped without changing the numbering.

## Inputs that could still surprise us

1. **Real bank wording.** Any small difference ("Rs 500" without the dot, "INR", "debited by", "Txn Ref") makes the line an error. That is intended for three fixed formats, but users of real banks will see it.
2. **`Rs.` followed by a digit inside a message**, such as a shop called `Rs.5 STORE`, is reported as two messages. It gives an error, never a lost payment.
3. **A second message that starts in a way the two-message check does not know.** *(Corrected by the T2 fix. The original point was wrong: it said a second message written `Rs. 640` would make the line an error. In fact the signature pattern `-.+$` swallowed it, so the line was accepted and the second payment was lost without an error.)* Now the check counts `Rs.90`, `Rs. 90`, `Rs 90`, `INR 90` in any case, and the signature can only be letters and spaces, so it cannot swallow an amount. It still does not count a second message starting with `₹90` or `Rupees 90`. After a UPI message, that line fails to match, so it is an error. After a **card** message, the shop name (`.+?`) used to stretch over the first message's date and signature and the start of the second message, up to the second message's date. The line was then accepted as one wrong payment: the first amount, the second date, and a shop name made of both messages. Anugya tested this and confirmed it. **Fixed:** the shop name is now `(?:(?!\d{2}-\d{2}-\d{2}).)+?`, so it can never contain a date and cannot cross into a second message. Such a line now fails to match and is reported as an error ("does not match a known … format", not "more than one message"). There are tests for a second card message starting `Rupees 90` and `₹90`. From reading the patterns (not separately tested): a second card message with any other start the check doesn't know, such as `INR.90`, is rejected the same way, because the shop name cannot cross the first message's date and the signature cannot contain digits or dots.
4. **A card shop name that contains a date** in `DD-MM-YY` form (anywhere, even without " on " before it, such as `SALE 25-12-26 STORE`) makes the whole message an error, because the shop name can no longer contain a date. It is an error, never a wrong payment, and very unlikely.
5. **Years before 2000 or after 2099** cannot be written as `YY`. `99` is read as 2099.
6. **Card messages have no reference**, so a card SMS and its CSV row can only match through duplicate rule 4 and will go to review. The expected results want exactly that (groceries).

## Test output

Before writing the code, with `.skip` removed: `Tests  5 failed (5)`, all with `Not implemented yet: see T2 in docs/PLAN.md`. After adding the 3 new tests: `Tests  8 failed (8)`.

`npm test -- t2`

```
> poolledger@0.1.0 test
> npm run test --workspace server t2

> @poolledger/server@0.1.0 test
> vitest run t2

 RUN  v5.1.2 D:/Frigga/server

 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  00:07:59
   Duration  461ms (import 39%, transform 26%, tests 22%, worker 12%, environment 1%)
```

`npm run lint`

```
> poolledger@0.1.0 lint
> eslint .
```

(no problems)

`npm test` (full suite): `Test Files  3 passed | 3 skipped (6)`, `Tests  33 passed | 26 skipped (59)`. T1 still passes.

## T2 fix (`docs/tasks/T2-fix.md`)

- `MESSAGE_START` is now `/\b(?:Rs\.?|INR) ?\d/gi`.
- All three patterns end in `-[A-Za-z][A-Za-z ]*$` instead of `-.+$`.
- Comments updated to match.
- Added a block "T2 fix: second message written another way" with one test each for a second message starting `Rs. 90`, `rs.90` and `INR 90`. No existing test was changed.

Before the fix the three new tests failed: `Tests  3 failed | 8 passed (11)`. After the fix:

```
> poolledger@0.1.0 test
> npm run test --workspace server t2

> @poolledger/server@0.1.0 test
> vitest run t2

 RUN  v5.1.2 D:/Frigga/server

 Test Files  1 passed (1)
      Tests  11 passed (11)
   Start at  12:12:15
   Duration  475ms (transform 46%, import 26%, tests 20%, worker 8%)
```

`npm run lint`: `eslint .` with no problems.

## Shop-name fix (asked for by Anugya after she confirmed point 3)

- In the card pattern, `(?<party>.+?)` became `(?<party>(?:(?!\d{2}-\d{2}-\d{2}).)+?)`, and the comment above it was updated.
- Added two tests to the "T2 fix" block: a second card message starting `Rupees 90`, and one starting `₹90`. No existing test was changed.

Before the change the two new tests failed: `Tests  2 failed | 11 passed (13)`. After it:

- `npm test`: `Test Files  4 passed | 6 skipped (10)`, `Tests  54 passed | 53 skipped (107)`.
- `npm run lint`: `eslint .` with no problems.

Nothing was committed.
