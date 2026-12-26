import { randomInt } from 'node:crypto';
import mongoose from 'mongoose';
import { Group } from '../models/Group.js';
import { AppError } from '../utils/AppError.js';
import { isDuplicateKeyError } from '../utils/dbErrors.js';

// No 0/O or 1/I, so a code read out loud or copied by hand is not mistyped.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;
const MAX_CODE_ATTEMPTS = 3;

const groupNotFound = () => new AppError(404, 'NOT_FOUND', 'Group not found.');

export async function createGroup(userId, name) {
  for (let attempt = 1; attempt <= MAX_CODE_ATTEMPTS; attempt++) {
    try {
      const group = await Group.create({ name, inviteCode: makeInviteCode(), members: [userId], createdBy: userId });
      return toPublicGroup(await group.populate('members', 'name'));
    } catch (err) {
      // inviteCode is the only unique field, so a duplicate key means the random code was already taken.
      if (!isDuplicateKeyError(err) || attempt === MAX_CODE_ATTEMPTS) throw err;
    }
  }
}

export async function listGroups(userId) {
  const groups = await Group.find({ members: userId }).sort({ _id: 1 }).populate('members', 'name');
  return groups.map(toPublicGroup);
}

export async function getGroup(groupId, userId) {
  const group = await findGroupForMember(groupId, userId);
  return toPublicGroup(await group.populate('members', 'name'));
}

export async function joinGroup(userId, inviteCode) {
  // One update: $addToSet adds the person only if they are not there yet, and two people joining
  // at the same moment are both kept. returnDocument: 'after' gives back the group with them in it.
  const group = await Group.findOneAndUpdate(
    { inviteCode },
    { $addToSet: { members: userId } },
    { returnDocument: 'after' },
  ).populate('members', 'name');
  if (!group) throw new AppError(404, 'NOT_FOUND', 'No group has that invite code.');
  return toPublicGroup(group);
}

/**
 * The one place for "find this group if I am a member, otherwise 404". T6 and T7 use it too.
 * A stranger gets the same 404 as for a group that does not exist, so ids cannot be probed.
 */
export async function findGroupForMember(groupId, userId) {
  // An id that is not an ObjectId would make MongoDB throw a cast error (a 500), so answer 404 first.
  if (!mongoose.isValidObjectId(groupId)) throw groupNotFound();
  const group = await Group.findOne({ _id: groupId, members: userId });
  if (!group) throw groupNotFound();
  return group;
}

function makeInviteCode() {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

/** Members are shown by name only: emails stay private. */
function toPublicGroup(group) {
  return {
    id: group.id,
    name: group.name,
    inviteCode: group.inviteCode,
    members: group.members.map((member) => ({ id: member.id, name: member.name })),
  };
}
