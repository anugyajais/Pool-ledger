import { z } from 'zod';
import * as balanceService from '../services/balance.service.js';
import { findGroupForMember } from '../services/group.service.js';

const settlementSchema = z
  .object({
    from: z.string(),
    to: z.string(),
    amountPaise: z.number().int().positive(), // whole paise only: 1.5 and 0 are refused
  })
  .refine((body) => body.from !== body.to, { message: 'cannot be the same person as "from"', path: ['to'] });

export async function balances(req, res) {
  const group = await findGroupForMember(req.params.id, req.userId);
  res.json(await balanceService.getBalances(group));
}

export async function settle(req, res) {
  // Membership before the body, so a stranger always gets 404.
  const group = await findGroupForMember(req.params.id, req.userId);
  const body = settlementSchema.parse(req.body);
  res.status(201).json({ settlement: await balanceService.recordSettlement(group, req.userId, body) });
}
