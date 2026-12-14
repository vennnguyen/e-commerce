import { BadRequestException } from '@nestjs/common';
import {
  detectImageType,
  MAX_IMAGE_SIZE_BYTES,
  UploadedImageFile,
  validateImageFiles,
} from './image-file.util';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const GIF = Buffer.from('GIF89a\x01\x00', 'latin1');
const WEBP = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1');

const file = (buffer: Buffer, overrides: Partial<UploadedImageFile> = {}) => ({
  originalname: 'a.jpg',
  mimetype: 'image/jpeg',
  size: buffer.length,
  buffer,
  ...overrides,
});

describe('detectImageType', () => {
  it.each([
    ['jpeg', JPEG, 'jpg'],
    ['png', PNG, 'png'],
    ['gif', GIF, 'gif'],
    ['webp', WEBP, 'webp'],
  ])('detects %s', (_name, buffer, ext) => {
    expect(detectImageType(buffer)?.ext).toBe(ext);
  });

  it('rejects other content, whatever the name says', () => {
    expect(detectImageType(Buffer.from('<svg xmlns="..."></svg>'))).toBeNull();
    expect(detectImageType(Buffer.from('RIFF0000WAVE'))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
  });
});

describe('validateImageFiles', () => {
  it('returns each file with its detected type', () => {
    const result = validateImageFiles([file(PNG, { mimetype: 'text/plain' })]);
    expect(result[0].type).toEqual({ ext: 'png', mime: 'image/png' });
  });

  it('requires at least one file', () => {
    expect(() => validateImageFiles(undefined)).toThrow(BadRequestException);
    expect(() => validateImageFiles([])).toThrow(BadRequestException);
  });

  it('allows at most 10 files', () => {
    const files = Array.from({ length: 11 }, () => file(JPEG));
    expect(() => validateImageFiles(files)).toThrow(/Tối đa 10 ảnh/);
  });

  it('rejects a file over 5MB', () => {
    const big = file(JPEG, { size: MAX_IMAGE_SIZE_BYTES + 1 });
    expect(() => validateImageFiles([big])).toThrow(/vượt quá 5MB/);
  });

  it('rejects a non-image disguised as one', () => {
    const fake = file(Buffer.from('not an image'), { originalname: 'x.png' });
    expect(() => validateImageFiles([fake])).toThrow(/không phải ảnh/);
  });
});
