import { Router } from 'express';
import { list, review, setStatus } from '../controllers/transaction.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';

export const transactionRouter = Router();

transactionRouter.use(requireAuth);

transactionRouter.get('/', list);
transactionRouter.post('/:id/review', review);
transactionRouter.patch('/:id', setStatus);
