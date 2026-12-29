import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const DATA_ROOT = path.resolve(process.cwd(), 'data');
export const PUBLIC_UPLOADS_DIR = path.resolve(DATA_ROOT, 'uploads', 'public');
export const RECEIPT_UPLOADS_DIR = path.resolve(DATA_ROOT, 'uploads', 'receipts');

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB
const SAFE_FILENAME_RE = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;

export function ensureUploadDirs(): void {
  fs.mkdirSync(PUBLIC_UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(RECEIPT_UPLOADS_DIR, { recursive: true });
}

interface DetectedImage {
  ext: 'jpg' | 'png' | 'webp';
  mime: string;
}

function detectImageSignature(buffer: Buffer): DetectedImage | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

export function saveBase64Image(
  dataUrl: string,
  bucket: 'public' | 'receipts',
): { filename: string; url: string; mime: string } {
  ensureUploadDirs();
  if (typeof dataUrl !== 'string' || dataUrl.length > MAX_UPLOAD_BYTES * 1.5) {
    throw new Error('Image payload exceeds the 4 MB size limit.');
  }

  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Only JPEG, PNG, and WebP base64 images are accepted.');
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Decoded image must be between 1 byte and 4 MB.');
  }

  const detected = detectImageSignature(buffer);
  if (!detected) {
    throw new Error('Uploaded file content does not match a valid image format.');
  }

  const filename = `${crypto.randomUUID()}.${detected.ext}`;
  const targetDir = bucket === 'public' ? PUBLIC_UPLOADS_DIR : RECEIPT_UPLOADS_DIR;
  const resolved = path.resolve(targetDir, filename);

  if (!resolved.startsWith(targetDir + path.sep)) {
    throw new Error('Invalid destination path.');
  }

  fs.writeFileSync(resolved, buffer, { mode: 0o600 });

  return {
    filename,
    url: bucket === 'public' ? `/api/uploads/public/${filename}` : `/api/uploads/receipts/${filename}`,
    mime: detected.mime,
  };
}

export function resolveSafeUploadPath(
  bucket: 'public' | 'receipts',
  filename: string,
): { filepath: string; mime: string } | null {
  if (!SAFE_FILENAME_RE.test(filename)) {
    return null;
  }
  const baseDir = bucket === 'public' ? PUBLIC_UPLOADS_DIR : RECEIPT_UPLOADS_DIR;
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    return null;
  }
  const ext = path.extname(filename).toLowerCase();
  const mime =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return { filepath: resolved, mime };
}

export function sanitizeImageUrl(url: string): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return trimmed;
  }
  if (trimmed.startsWith('/api/uploads/public/') && !trimmed.includes('..')) {
    return trimmed;
  }
  return null;
}
