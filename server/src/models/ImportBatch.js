import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const importBatchSchema = new mongoose.Schema(
  {
    ownerId: { type: ObjectId, ref: 'User', required: true },
    source: { type: String, enum: ['csv', 'sms'], required: true },
    // SHA-256 of the uploaded file. CSV only: pasted messages have none.
    fileHash: { type: String },
    counts: {
      added: { type: Number, required: true },
      duplicates: { type: Number, required: true },
      needsReview: { type: Number, required: true },
      errors: { type: Number, required: true },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// The same person cannot import the same file twice. Only batches that have a hash take part,
// so pasted messages (no hash) never clash with each other.
importBatchSchema.index(
  { ownerId: 1, fileHash: 1 },
  { unique: true, partialFilterExpression: { fileHash: { $exists: true } } },
);

export const ImportBatch = mongoose.model('ImportBatch', importBatchSchema);
