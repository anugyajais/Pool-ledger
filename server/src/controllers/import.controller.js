import { z } from 'zod';
import * as importService from '../services/import.service.js';
import { AppError } from '../utils/AppError.js';

const smsSchema = z.object({
  // Not trimmed: removing blank lines at the start would change the line numbers in the errors.
  text: z.string().refine((text) => text.trim() !== '', 'is empty'),
});

export async function importCsv(req, res) {
  if (!req.file) throw new AppError(400, 'NO_FILE', 'Choose a CSV file to import.');
  res.status(201).json(await importService.importCsv(req.userId, req.file.buffer));
}

export async function importSms(req, res) {
  const { text } = smsSchema.parse(req.body);
  res.status(201).json(await importService.importSms(req.userId, text));
}
