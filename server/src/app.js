import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFound } from './middleware/errors.js';
import { authRouter } from './routes/auth.routes.js';
import { groupRouter } from './routes/group.routes.js';
import { importRouter } from './routes/import.routes.js';
import { transactionRouter } from './routes/transaction.routes.js';
import { healthRouter } from './routes/health.routes.js';

/** Builds the app without starting it, so tests can use it without opening a port. */
export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  app.use('/api/health', healthRouter);
  // Each protected router applies the login check itself, so an unknown route still gets 404, not 401.
  app.use('/api/auth', authRouter);
  app.use('/api/groups', groupRouter);
  app.use('/api/imports', importRouter);
  app.use('/api/transactions', transactionRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
