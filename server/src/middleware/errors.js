import multer from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';

export function notFound(req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));
}

export function errorHandler(err, _req, res, next) {
  if (res.headersSent) return next(err);

  const { status, code, message, details } = describeError(err);
  if (status >= 500) console.error(err);

  res.status(status).json({ error: { code, message, ...(details && { details }) } });
}

function describeError(err) {
  if (err instanceof AppError) return err;

  if (err instanceof ZodError) {
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Please check the highlighted fields.',
      details: err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
    };
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return { status: 413, code: 'TOO_LARGE', message: 'The file is larger than 1 MB.' };
    }
    return { status: 400, code: 'INVALID_UPLOAD', message: 'Upload one CSV file in the "file" field.' };
  }

  if (err.type === 'entity.parse.failed') {
    return { status: 400, code: 'INVALID_JSON', message: 'The request body is not valid JSON.' };
  }
  if (err.type === 'entity.too.large') {
    return { status: 413, code: 'TOO_LARGE', message: 'The request is too large.' };
  }

  return { status: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' };
}
