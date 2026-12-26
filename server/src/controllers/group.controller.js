import { z } from 'zod';
import * as groupService from '../services/group.service.js';

const createSchema = z.object({
  name: z.string().trim().min(1, 'is required').max(60),
});

const joinSchema = z.object({
  // Upper-cased, so a code typed in lower case still works.
  inviteCode: z.string().trim().toUpperCase().min(1, 'is required').max(20),
});

export async function create(req, res) {
  const { name } = createSchema.parse(req.body);
  res.status(201).json({ group: await groupService.createGroup(req.userId, name) });
}

export async function list(req, res) {
  res.json({ groups: await groupService.listGroups(req.userId) });
}

export async function view(req, res) {
  res.json({ group: await groupService.getGroup(req.params.id, req.userId) });
}

export async function join(req, res) {
  const { inviteCode } = joinSchema.parse(req.body);
  res.json({ group: await groupService.joinGroup(req.userId, inviteCode) });
}
