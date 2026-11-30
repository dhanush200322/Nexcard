import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';

export const MAX_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
const PRODUCT_UPLOADS_DIR = path.join(UPLOADS_ROOT, 'products');

type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

const MIME_TO_EXT: Record<AllowedImageMime, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Inspects file magic bytes so spoofed Content-Type headers or non-image payloads
 * (such as SVG scripts or executables) are rejected regardless of filename.
 */
export function detectImageMimeFromBuffer(buffer: Buffer): AllowedImageMime | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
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
    return 'image/png';
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function getUploadsRootDir(): string {
  return UPLOADS_ROOT;
}

export async function uploadSellerProductImage(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!;
    const contentTypeHeader = String(req.headers['content-type'] ?? '')
      .split(';')[0]
      .trim()
      .toLowerCase();

    if (
      contentTypeHeader !== 'image/jpeg' &&
      contentTypeHeader !== 'image/png' &&
      contentTypeHeader !== 'image/webp'
    ) {
      throw new AppError(
        415,
        'Unsupported image format. Upload a JPEG, PNG, or WebP file.',
        'UNSUPPORTED_IMAGE_TYPE'
      );
    }

    const body = req.body;
    if (!Buffer.isBuffer(body) || body.length === 0) {
      throw new AppError(400, 'Image file body is required', 'EMPTY_IMAGE_FILE');
    }

    if (body.length > MAX_PRODUCT_IMAGE_BYTES) {
      throw new AppError(
        413,
        'Image exceeds maximum allowed size of 2 MB',
        'IMAGE_TOO_LARGE'
      );
    }

    const detectedMime = detectImageMimeFromBuffer(body);
    if (!detectedMime || detectedMime !== contentTypeHeader) {
      throw new AppError(
        400,
        'Uploaded file content does not match a valid JPEG, PNG, or WebP image',
        'INVALID_IMAGE_FILE'
      );
    }

    await fs.mkdir(PRODUCT_UPLOADS_DIR, { recursive: true });
    const ext = MIME_TO_EXT[detectedMime];
    const filename = `${crypto.randomUUID()}.${ext}`;
    const filePath = path.join(PRODUCT_UPLOADS_DIR, filename);

    await fs.writeFile(filePath, body);

    const imageUrl = `/uploads/products/${filename}`;

    await recordAuditLog({
      actor: user,
      action: 'SELLER_PRODUCT_IMAGE_UPLOADED',
      entityType: 'Product',
      entityId: filename,
      metadata: {
        mimeType: detectedMime,
        sizeBytes: body.length,
        imageUrl,
      },
    });

    res.status(201).json({
      success: true,
      data: {
        imageUrl,
        mimeType: detectedMime,
        sizeBytes: body.length,
      },
    });
  } catch (err) {
    next(err);
  }
}
