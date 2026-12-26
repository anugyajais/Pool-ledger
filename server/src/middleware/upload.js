import multer from 'multer';

export const MAX_UPLOAD_BYTES = 1024 * 1024; // 1 MB

/** Keeps the uploaded file in memory only. It is never written to disk and never logged. */
export const uploadCsv = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
}).single('file');
