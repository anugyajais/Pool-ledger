# T1 report: Amounts and bank CSV

## What changed

| File | Change |
|---|---|
| `server/src/pipeline/money.js` | `parseAmountToPaise` written |
| `server/src/pipeline/parseCsv.js` | `parseBankCsv` written, with `readRecords`, `parseRow` and `parseDate` helpers in the same file |
| `server/src/pipeline/dates.js` | New. `toIsoDate(year, month, day)`, shared with T2 |
| `server/test/spec/t1-csv.test.js` | Removed both `.skip`. Added a block "T1: agreed edge cases" with 4 tests. No existing test was changed |

## Decisions

**Amounts**
- The text must be plain digits (`2400`) or comma groups where the last group has 3 digits and earlier groups 2 or 3 (`1,00,000`, `1,000,000`), then up to two decimals. `12,34` is rejected. *(Agreed with Anugya.)*
- Rupees and paise are read as two separate whole numbers: `"1.15"` is `1 * 100 + 15`. There is no decimal multiplication, so `1.15 * 100 = 114.999...` cannot happen.
- Zero, negatives, three decimals and amounts too large to be exact in JavaScript return `null`.

**Dates**
- `toIsoDate` builds the date in UTC and checks the day and month did not roll over, so `31/02/2026` is rejected. Each parser reads its own format and passes numbers in. T2 must turn its two-digit `YY` into a four-digit year first.
- Day and month may have one or two digits (`8/12/2026`), because Excel sometimes drops the leading zero.

**CSV**
- `csv-parse/sync` options: `bom` (Excel's byte-order mark), `skip_empty_lines`, `trim`, `relax_column_count` and `info`. `info.lines` gives the line in the original file, blank lines included.
- The header is matched by exact names, ignoring spaces around them but not case. A missing column throws `The CSV is missing the "Ref No" column`.
- **Extra values:** a row with a non-empty value after the last header column is an error. *(Agreed with Anugya.)* Note on wording: the agreed rule was "more non-empty cells than the header", but the example it was meant to catch, `21/12/2026,A,1,,2,400.00`, has 6 cells and only 5 of them are non-empty, so counting would not catch it. Checking for a value past the last column does catch it. It still allows a trailing empty cell, which Excel sometimes adds.
- **Damaged references:** a reference that looks like `6.3521E+11` is saved as `null`, so two different payments cannot share a made-up reference and be hidden by duplicate rule 1. *(Agreed with Anugya.)* Those payments then fall back to rule 4 (same amount and direction, dates within a day), so they go to review instead of being hidden.
- **Unclosed quote:** throws `The CSV has an unclosed quote ("), so the rest of the file cannot be read`, keeping the original csv-parse error as `cause`. *(Agreed with Anugya.)*
- A row must have exactly one of Debit or Credit. An empty Narration is accepted as an empty description.
- Error messages do not repeat the row's values, so no statement data ends up in error output.
- The pipeline throws a plain `Error`, not `AppError`, because the pipeline must not know about HTTP. The import service (T5) should catch it and turn it into a 400.

## Inputs that could still surprise us

1. **Other quote mistakes**, such as `"abc"def` or a quote in the middle of an unquoted value, make csv-parse throw its own error for the whole file. Only the unclosed-quote case has a friendly message. T5 should catch any error from `parseBankCsv` and report it as a bad file.
2. **A quoted value that spans two lines** is reported with the line where the row *ends*, not where it starts.
3. **References are not checked further.** Excel can also drop leading zeros (`0123` becomes `123`) without using the `E+` form. That cannot be detected.
4. **A header with different spelling or case** (`Ref no`, `Reference`) is rejected. That is intended for the one fixed format, but users will see the error.
5. **First comma group:** up to three digits are allowed before the first comma, so `100,00,000` passes. It is a valid Indian grouping, but `1000,000` is rejected even though some exports write it that way.
6. **Dates are always read as DD/MM/YYYY.** A file in MM/DD/YYYY would be read wrongly wherever the day is 12 or less, and rejected otherwise.

## Test output

`npm test -- t1`

```
> @poolledger/server@0.1.0 test
> vitest run t1

 RUN  v5.1.2 D:/Frigga/server

 Test Files  1 passed (1)
      Tests  22 passed (22)
   Start at  22:02:19
   Duration  478ms (transform 38%, import 32%, tests 22%, worker 7%)
```

Before writing the code, with `.skip` removed: `Tests  18 failed (18)`, all with `Not implemented yet: see T1 in docs/PLAN.md`.

`npm run lint`

```
> poolledger@0.1.0 lint
> eslint .
```

(no problems; the first run flagged `preserve-caught-error`, fixed by passing `cause`)

Full suite, `npm test`: `Test Files  2 passed | 4 skipped (6)`, `Tests  25 passed | 31 skipped (56)`.

Nothing was committed.
