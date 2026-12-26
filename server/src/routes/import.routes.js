import { Router } from 'express';
import { importCsv, importSms } from '../controllers/import.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { uploadCsv } from '../middleware/upload.js';

export const importRouter = Router();

// The login check runs before the upload is read, so strangers cannot send files.
importRouter.use(requireAuth);

importRouter.post('/csv', uploadCsv, importCsv);
importRouter.post('/sms', importSms);
