import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { ImportBatch } from '../models/ImportBatch.js';
import { Transaction } from '../models/Transaction.js';
import { classifyTransaction } from '../pipeline/dedupe.js';
import { parseBankCsv } from '../pipeline/parseCsv.js';
import { parseSms } from '../pipeline/parseSms.js';
import { AppError } from '../utils/AppError.js';
import { isDuplicateKeyError } from '../utils/dbErrors.js';

// Every new payment is compared with every earlier one, so one import has a ceiling.
const MAX_PAYMENTS = 2000;

const STATUS_FOR = { unique: 'new', duplicate: 'duplicate', possible_duplicate: 'needs_review' };
const COUNT_FOR = { unique: 'added', duplicate: 'duplicates', possible_duplicate: 'needsReview' };

export async function importCsv(ownerId, fileBuffer) {
  let parsed;
  try {
    parsed = parseBankCsv(fileBuffer.toString('utf8'));
  } catch (err) {
    throw new AppError(400, 'INVALID_FILE', fileErrorMessage(err));
  }
  // The hash of the bytes, not the file name, so a renamed copy is still caught.
  const fileHash = createHash('sha256').update(fileBuffer).digest('hex');
  return importTransactions(ownerId, 'csv', parsed, fileHash);
}

export async function importSms(ownerId, text) {
  return importTransactions(ownerId, 'sms', parseSms(text));
}

/** The one import function both routes share: classify, save, return the summary. */
async function importTransactions(ownerId, source, { transactions, errors }, fileHash) {
  if (transactions.length > MAX_PAYMENTS) {
    throw new AppError(400, 'TOO_MANY_PAYMENTS', `One import can have at most ${MAX_PAYMENTS} payments.`);
  }

  // Ids are made here, before saving, so later rows of this file can be compared with earlier ones.
  const batchId = new mongoose.Types.ObjectId();

  // The person's own saved payments, oldest saved first, skipping ones already marked as duplicates.
  const saved = await Transaction.find({ ownerId, status: { $ne: 'duplicate' } }).sort({ _id: 1 }).lean();
  const earlier = saved.map(toComparable);

  const newPayments = [];
  const counts = { added: 0, duplicates: 0, needsReview: 0, errors: errors.length };

  for (const parsed of transactions) {
    // Ids and batchId go in as text: two ObjectIds with the same value are not equal with ===,
    // which would silently break duplicate rule 5.
    const candidate = { ...parsed, batchId: String(batchId) };
    const match = classifyTransaction(candidate, earlier);

    const payment = {
      _id: new mongoose.Types.ObjectId(),
      ownerId,
      batchId,
      ...parsed,
      status: STATUS_FOR[match.result],
      duplicateOf: match.matchId ?? null,
      duplicateReason: match.reason ?? null,
    };
    newPayments.push(payment);
    counts[COUNT_FOR[match.result]] += 1;

    // Later rows of this import are compared with this one too, unless it is a duplicate.
    if (payment.status !== 'duplicate') {
      earlier.push({ ...candidate, id: String(payment._id), status: payment.status });
    }
  }

  // Save the batch first: for a CSV, its unique file hash claims the file.
  try {
    await ImportBatch.create({ _id: batchId, ownerId, source, fileHash, counts });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError(409, 'FILE_ALREADY_IMPORTED', 'This file has already been imported.');
    }
    throw err;
  }

  // The local database has no multi-document transactions. If saving the payments fails,
  // remove this batch and anything saved from it, so the same file can be imported again.
  try {
    await Transaction.insertMany(newPayments);
  } catch (err) {
    await Transaction.deleteMany({ batchId });
    await ImportBatch.deleteOne({ _id: batchId });
    throw err;
  }

  return { added: counts.added, duplicates: counts.duplicates, needsReview: counts.needsReview, errors };
}

/** The shape classifyTransaction expects, with every id as text. */
function toComparable(transaction) {
  return {
    id: String(transaction._id),
    batchId: String(transaction.batchId),
    source: transaction.source,
    occurredOn: transaction.occurredOn,
    amountPaise: transaction.amountPaise,
    direction: transaction.direction,
    description: transaction.description,
    reference: transaction.reference,
    status: transaction.status,
  };
}

/**
 * Our own parser messages (a missing column, an unclosed quote) are safe to show.
 * Errors from csv-parse itself carry a code and quote parts of the file, so they get a general message.
 */
function fileErrorMessage(err) {
  return err.code ? 'The file is not a valid CSV file. Check the quotes and commas.' : err.message;
}
