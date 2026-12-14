import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Observable } from 'rxjs';
import {
  MAX_IMAGE_FILES,
  MAX_IMAGE_SIZE_BYTES,
} from 'src/app/product-image/image-file.util';

const MulterFilesInterceptor = FilesInterceptor('files', MAX_IMAGE_FILES, {
  // Memory storage (the default) with hard limits, so an oversized upload is
  // cut off while streaming instead of being buffered whole.
  limits: { fileSize: MAX_IMAGE_SIZE_BYTES, files: MAX_IMAGE_FILES },
});

/**
 * `FilesInterceptor('files')` with Vietnamese messages for multer's limit
 * errors (Nest would answer "File too large", "Unexpected field", ...).
 */
@Injectable()
export class ImageFilesInterceptor implements NestInterceptor {
  private readonly inner: NestInterceptor = new MulterFilesInterceptor();

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    try {
      return await (this.inner.intercept(context, next) as Promise<
        Observable<unknown>
      >);
    } catch (error) {
      throw translateMulterError(error);
    }
  }
}

export function translateMulterError(error: unknown): unknown {
  if (!(error instanceof HttpException)) return error;
  const message = error.message;
  if (error instanceof PayloadTooLargeException) {
    return new PayloadTooLargeException('Mỗi ảnh tối đa 5MB');
  }
  if (message.startsWith('Too many files')) {
    return new BadRequestException(
      `Tối đa ${MAX_IMAGE_FILES} ảnh mỗi lần tải lên`,
    );
  }
  if (message.startsWith('Unexpected field')) {
    return new BadRequestException(
      `Ảnh phải gửi qua field "files", tối đa ${MAX_IMAGE_FILES} ảnh`,
    );
  }
  if (message.startsWith('Multipart') || message.includes('boundary')) {
    return new BadRequestException('Dữ liệu multipart/form-data không hợp lệ');
  }
  return error;
}
