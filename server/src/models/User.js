import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  // The unique index is what stops a second account with the same email, even when two sign-ups arrive together.
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
});

export const User = mongoose.model('User', userSchema);
