import { BadRequestException } from '@nestjs/common';

export const MAX_IMAGE_FILES = 10;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

/** The parts of a multer memory-storage file this module uses. */
export interface UploadedImageFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface DetectedImageType {
  ext: 'jpg' | 'png' | 'gif' | 'webp';
  mime: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';
}

const startsWith = (buf: Buffer, bytes: number[], offset = 0) =>
  buf.length >= offset + bytes.length &&
  bytes.every((byte, i) => buf[offset + i] === byte);

/**
 * Detects JPEG, PNG, GIF and WebP from the file's leading bytes. The client's
 * Content-Type and file name are not trusted: either can be anything.
 */
export function detectImageType(buf: Buffer): DetectedImageType | null {
  if (startsWith(buf, [0xff, 0xd8, 0xff])) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    startsWith(buf, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
    startsWith(buf, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  ) {
    return { ext: 'gif', mime: 'image/gif' };
  }
  if (
    startsWith(buf, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(buf, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

/** Validates a batch and returns each file with its detected type. */
export function validateImageFiles(
  files: UploadedImageFile[] | undefined,
): Array<UploadedImageFile & { type: DetectedImageType }> {
  if (!files?.length) {
    throw new BadRequestException(
      'Cần ít nhất 1 ảnh trong field "files" (multipart/form-data)',
    );
  }
  if (files.length > MAX_IMAGE_FILES) {
    throw new BadRequestException(
      `Tối đa ${MAX_IMAGE_FILES} ảnh mỗi lần tải lên`,
    );
  }
  return files.map((file) => {
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new BadRequestException(`Ảnh "${file.originalname}" vượt quá 5MB`);
    }
    const type = detectImageType(file.buffer);
    if (!type) {
      throw new BadRequestException(
        `"${file.originalname}" không phải ảnh JPEG, PNG, GIF hoặc WebP`,
      );
    }
    return { ...file, type };
  });
}
