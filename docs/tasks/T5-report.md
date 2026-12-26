# T5 report: Imports and the private inbox

Built in the combined T5–T7 run (`docs/tasks/T5-T7.md`), under one approval.

## What changed

| File | Change |
|---|---|
| `server/src/models/ImportBatch.js` | New. `ownerId`, `source`, `fileHash` (CSV only), `counts`, `createdAt`. Unique index on `ownerId + fileHash`, only where `fileHash` exists |
| `server/src/models/Transaction.js` | New. The fields from `PLAN.md`, the five statuses (`STATUSES`), `duplicateOf`, `duplicateReason`. Indexes on `ownerId + reference` and `ownerId + amountPaise + occurredOn` |
| `server/src/services/import.service.js` | New. `importCsv`, `importSms`, and the shared `importTransactions` |
| `server/src/services/transaction.service.js` | New. `listTransactions`, `reviewTransaction`, `setTransactionStatus` |
| `server/src/middleware/upload.js` | New. multer, memory storage, 1 MB, one file in the field `file` |
| `server/src/controllers/import.controller.js`, `transaction.controller.js` | New. Zod checks and responses |
| `server/src/routes/import.routes.js`, `transaction.routes.js` | New. `requireAuth` on each router, before the upload is read |
| `server/src/middleware/errors.js` | A multer "file too large" error becomes 413 `TOO_LARGE`. Other upload errors become 400 `INVALID_UPLOAD` |
| `server/src/app.js` | Mounts `/api/imports` and `/api/transactions` |
| `server/test/api/t5-imports.test.js` | Removed both `.skip`. Nothing else changed |

## How an import works

Both routes call one function, `importTransactions(ownerId, source, parsed, fileHash)`:
1. **Parse.** The CSV route turns any error from `parseBankCsv` into 400 `INVALID_FILE`, and nothing is saved. The SMS route uses `parseSms`.
2. **More than 2,000 payments:** 400 `TOO_MANY_PAYMENTS`.
3. **Load the person's saved payments** (`ownerId` only), skipping ones already marked as duplicates, oldest saved first (`_id` ascending).
4. **Classify each row in file order** with `classifyTransaction`:
   - Every id and the `batchId` are passed **as text**, because two ObjectIds with the same value are not `===`, which would silently break rule 5.
   - The batch id and each payment id are created before saving, so a later row can be compared with an earlier row of the same file, and `duplicateOf` can point at it.
   - Non-duplicate rows join the comparison list.
5. **Save the batch first** (with its counts). For a CSV, the unique `ownerId + fileHash` index claims the file, and a second import of the same bytes (even renamed) gets 409 `FILE_ALREADY_IMPORTED`. The hash is SHA-256 of the file's bytes.
6. **Save all payments with one `insertMany`.**
7. **Return** `{ added, duplicates, needsReview, errors }`. `added` counts only the `new` ones, as in the expected results.

### If saving fails halfway

The local MongoDB has no multi-document transactions, so the batch and its payments are two separate writes:
- **The batch can't be saved:** nothing was written. A duplicate hash is a 409; anything else is passed on.
- **`insertMany` fails partway:** some payments may already be saved. The service deletes every payment with this `batchId` and then the batch itself, and passes the error on. The file's hash is free again, so the **same file can be imported again**.
- **What is not covered:** if the server process dies between step 5 and step 6, or during the clean-up, the batch stays. The file then counts as "already imported" with few or no payments. Fixing that needs a database clean-up: delete that `ImportBatch` and any `Transaction` with its `batchId`. A replica set with real transactions would remove this gap.

## The inbox and reviews

- **`GET /api/transactions?status=`:**
  - only the logged-in person's payments, newest first (`occurredOn` desc, then `_id` desc);
  - an unknown `status` is a 400;
  - `duplicateOf` is the matching payment itself (id, source, date, amount, direction, description, reference), for the side-by-side review. The populate also matches on `ownerId`, so it can only ever show the same person's payment.
- **`POST /api/transactions/:id/review`** `{ decision }`:
  - one `findOneAndUpdate` on `{ _id, ownerId, status in [needs_review, duplicate] }`;
  - `duplicate` hides the payment and `keep` makes it `new`;
  - it also works on payments hidden automatically, so the user can bring them back;
  - only the status changes: `duplicateOf` and `duplicateReason` stay as a record.
- **`PATCH /api/transactions/:id`** `{ status }`:
  - only `new` → `personal` and `personal` → `new`, in the same one-update style;
  - `shared` and other values are a 400;
  - `needs_review` → `new` is a 409, so a review can't be skipped.
- **When nothing matches the update:** 404 if it isn't the person's payment (or the id isn't valid), otherwise 409 `INVALID_STATUS`. Two quick clicks can't conflict, because the status check is part of the update.

## Decisions

**Given in `T5-T7.md`:**
- the batch is saved first, with clean-up on failure;
- at most 2,000 payments;
- comparison oldest first;
- a review changes only the status;
- an unknown status filter is a 400.

**Decisions I made:**
1. **"Oldest first"** means the order payments were saved (`_id`). Rows from the same file come after, in file order.
2. **The inbox with no filter returns every status**, including hidden duplicates. The client decides what to show.
3. **The review** works only from `needs_review` or `duplicate`. PATCH allows only `new` ↔ `personal`.
4. **The pasted text is not trimmed** before parsing, because removing blank lines at the start would shift line numbers. It only has to contain something other than spaces.
5. **csv-parse's own errors** (bad quotes) get a general message, *"The file is not a valid CSV file. Check the quotes and commas."*, because csv-parse quotes parts of the file. Our own parser messages (a missing column, an unclosed quote) are shown as they are.
6. **Error codes:** `NO_FILE` (no file sent), `INVALID_FILE`, `TOO_MANY_PAYMENTS`, `FILE_ALREADY_IMPORTED`, `INVALID_STATUS`, `TOO_LARGE`, `INVALID_UPLOAD`.
7. **An import with no readable payments** (for example only an OTP message) still saves a batch and returns 201 with its errors. For a CSV, that empty file then counts as imported.
8. **Nothing is logged:** neither the file, the pasted text nor the parsed rows. Only 500 errors are logged, by the existing handler, and those are database errors.

## What could still go wrong

1. **The server dying between saving the batch and the payments**, as described above.
2. **Two imports by the same person at the same moment** can't see each other's rows, so a duplicate between them would be missed. The file hash still stops the same CSV twice.
3. **Comparison cost:** each new payment is compared with all saved ones, so 2,000 new against many thousands saved gets slow. At scale the query should be narrowed to the same reference or amount.
4. **Uploads are read into memory** (up to 1 MB each). Many uploads at once use memory, but the limit keeps each one small.
5. **The surprises listed in T2 and T3 still apply**, for example bank posting dates two days after the SMS.

## Test output

Before writing the code, with `.skip` removed: `Tests  15 failed | 69 passed | 23 skipped (107)`. All 15 failures were T5.

`npm test`

```
> poolledger@0.1.0 test
> npm run test --workspace server

> @poolledger/server@0.1.0 test
> vitest run

 RUN  v5.1.2 D:/Frigga/server

 Test Files  6 passed | 4 skipped (10)
      Tests  84 passed | 23 skipped (107)
   Start at  13:52:23
   Duration  10.52s (import 51%, tests 46%, transform 2%, worker 1%)
```

`npm run lint`

```
> poolledger@0.1.0 lint
> eslint .
```

(no problems)
