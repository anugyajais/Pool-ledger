import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { isDuplicateKeyError } from '../utils/dbErrors.js';

const BCRYPT_COST = 10;
// Compared against when the email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);

export async function register({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  try {
    const user = await User.create({ name, email, passwordHash });
    return toPublicUser(user);
  } catch (err) {
    // No "check first": only the unique index is safe when two sign-ups arrive at the same moment.
    if (isDuplicateKeyError(err)) {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
    }
    throw err;
  }
}

export async function login({ email, password }) {
  const user = await User.findOne({ email });
  const passwordMatches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  // The same answer for an unknown email and a wrong password, so nobody can test which emails have accounts.
  if (!user || !passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'The email or password is not right.');
  }
  return toPublicUser(user);
}

export async function getUser(userId) {
  const user = await User.findById(userId);
  if (!user) throw new AppError(401, 'NOT_LOGGED_IN', 'Please log in.');
  return toPublicUser(user);
}

/** The only shape of a user that leaves the server. The password hash never does. */
function toPublicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}
