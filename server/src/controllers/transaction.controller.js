import { z } from 'zod';
import { STATUSES } from '../models/Transaction.js';
import * as transactionService from '../services/transaction.service.js';

const listSchema = z.object({ status: z.enum(STATUSES).optional() }); // an unknown status is a 400
const reviewSchema = z.object({ decision: z.enum(['duplicate', 'keep']) });
const patchSchema = z.object({ status: z.enum(['personal', 'new']) });

export async function list(req, res) {
  const { status } = listSchema.parse(req.query);
  res.json({ transactions: await transactionService.listTransactions(req.userId, status) });
}

export async function review(req, res) {
  const { decision } = reviewSchema.parse(req.body);
  res.json({ transaction: await transactionService.reviewTransaction(req.userId, req.params.id, decision) });
}

export async function setStatus(req, res) {
  const { status } = patchSchema.parse(req.body);
  res.json({ transaction: await transactionService.setTransactionStatus(req.userId, req.params.id, status) });
}
