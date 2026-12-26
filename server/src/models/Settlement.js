import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** One person paying another back, outside the app. Balances are worked out from these and the expenses. */
const settlementSchema = new mongoose.Schema(
  {
    groupId: { type: ObjectId, ref: 'Group', required: true, index: true },
    from: { type: ObjectId, ref: 'User', required: true },
    to: { type: ObjectId, ref: 'User', required: true },
    amountPaise: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Settlement = mongoose.model('Settlement', settlementSchema);
