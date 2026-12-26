import { Router } from 'express';
import { balances, settle } from '../controllers/balance.controller.js';
import { create, join, list, view } from '../controllers/group.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { expenseRouter } from './expense.routes.js';

export const groupRouter = Router();

// Every group route needs a login. Applied here, not to all of /api, so unknown routes outside
// /api/groups still get 404.
groupRouter.use(requireAuth);

groupRouter.post('/', create);
groupRouter.get('/', list);
groupRouter.post('/join', join); // before /:id, so "join" is never read as a group id
groupRouter.get('/:id', view);
groupRouter.use('/:id/expenses', expenseRouter);
groupRouter.get('/:id/balances', balances);
groupRouter.post('/:id/settlements', settle);
