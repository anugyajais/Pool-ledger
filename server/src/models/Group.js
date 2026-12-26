import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const groupSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  inviteCode: { type: String, required: true, unique: true },
  // In joining order: the creator first, then each person who joins.
  members: [{ type: ObjectId, ref: 'User' }],
  createdBy: { type: ObjectId, ref: 'User', required: true },
});

// "Which groups am I in?" and every membership check search this field.
groupSchema.index({ members: 1 });

export const Group = mongoose.model('Group', groupSchema);
