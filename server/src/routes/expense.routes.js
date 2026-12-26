import { Router } from 'express';
import { list, share } from '../controllers/expense.controller.js';

// Mounted inside the group router at /:id/expenses, which already applies the login check.
// mergeParams lets these handlers read the group id from req.params.id.
export const expenseRouter = Router({ mergeParams: true });

expenseRouter.get('/', list);
expenseRouter.post('/', share);
