import path from 'path';
import fs from 'fs';
import multer from 'multer';

const LOGO_DIR = path.join(process.cwd(), 'uploads', 'logos');

// Ensure directory exists at startup
if (!fs.existsSync(LOGO_DIR)) {
  fs.mkdirSync(LOGO_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, LOGO_DIR),
  filename: (req, file, cb) => {
    const ownerId = (req as typeof req & { owner?: { id: string } }).owner?.id ?? 'unknown';
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `logo_${ownerId}${ext}`);
  },
});

export const logoUpload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP images are allowed.'));
    }
  },
});
