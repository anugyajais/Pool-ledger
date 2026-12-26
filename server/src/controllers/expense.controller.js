import { z } from 'zod';
import * as expenseService from '../services/expense.service.js';
import { findGroupForMember } from '../services/group.service.js';

const shareSchema = z.object({
  transactionId: z.string(),
  memberIds: z.array(z.string()).min(1, 'choose at least one person'),
});

export async function share(req, res) {
  // Membership first, so a stranger gets 404 whatever the body says.
  const group = await findGroupForMember(req.params.id, req.userId);
  const body = shareSchema.parse(req.body);
  res.status(201).json({ expense: await expenseService.shareTransaction(group, req.userId, body) });
}

export async function list(req, res) {
  const group = await findGroupForMember(req.params.id, req.userId);
  res.json({ expenses: await expenseService.listExpenses(group) });
}
