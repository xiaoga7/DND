import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPLOADS_DIR = path.join(__dirname, '../../uploads');

// Ensure uploads directory exists
export async function ensureUploadsDir(): Promise<void> {
  try {
    await fs.access(UPLOADS_DIR);
  } catch {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
  }
}

export async function saveGeneratedImage(
  imageData: { imageData: string; format: 'png' | 'jpg' },
  kind: 'map' | 'scene' | 'portrait',
  generationId: string
): Promise<string> {
  await ensureUploadsDir();

  // Create subdirectory for kind
  const kindDir = path.join(UPLOADS_DIR, kind);
  await fs.mkdir(kindDir, { recursive: true });

  // Generate filename
  const extension = imageData.format === 'jpg' ? 'jpg' : 'png';
  const filename = `${generationId}.${extension}`;
  const filePath = path.join(kindDir, filename);

  // Decode base64 and save
  const buffer = Buffer.from(imageData.imageData, 'base64');
  await fs.writeFile(filePath, buffer);

  // Return relative path
  return path.join(kind, filename).replace(/\\/g, '/');
}

export async function saveUploadedImage(
  fileBuffer: Buffer,
  filename: string,
  category: 'npc' | 'monster' | 'item'
): Promise<string> {
  await ensureUploadsDir();

  // Create subdirectory for category
  const categoryDir = path.join(UPLOADS_DIR, category);
  await fs.mkdir(categoryDir, { recursive: true });

  // Generate unique filename
  const timestamp = Date.now();
  const randomStr = Math.random().toString(36).substring(2, 9);
  const ext = path.extname(filename) || '.jpg';
  const safeFilename = `${timestamp}-${randomStr}${ext}`;
  const filePath = path.join(categoryDir, safeFilename);

  // Save file
  await fs.writeFile(filePath, fileBuffer);

  // Return relative path
  return path.join(category, safeFilename).replace(/\\/g, '/');
}

