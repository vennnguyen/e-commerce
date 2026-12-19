import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import { CacheService, CATALOG_CACHE } from 'src/app/cache/cache.service';
import { ProductImage } from 'src/app/product-image/entities/product-image.entity';
import {
  type UploadedImageFile,
  validateImageFiles,
} from 'src/app/product-image/image-file.util';
import { Product } from 'src/app/product/entities/product.entity';
import { ProductVariant } from 'src/app/product/entities/product-variant.entity';
import { StorageService } from 'src/app/storage/storage.service';
import { apiBadRequest, apiNotFound } from 'src/shared/helpers/api-i18n';
import { v7 as uuidv7 } from 'uuid';
import {
  DataSource,
  EntityManager,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { CreateProductImageDto } from './dto/create-product-image.dto';
import { UpdateProductImageDto } from './dto/update-product-image.dto';
import {
  UploadAndCreateProductImageQueryDto,
  UploadProductImageQueryDto,
} from './dto/upload-product-image.dto';

export interface ProductImageResponse {
  id: string;
  productId: string;
  variantId: string | null;
  /** Public URL, built from imageKey. */
  imageUrl: string | null;
  /** Object key in the storage bucket. */
  imageKey: string;
  altText: string | null;
  displayOrder: number;
  isPrimary: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UploadedFileInfo {
  originalName: string;
  filename: string;
  path: string;
  publicUrl: string | null;
  size: number;
  mimetype: string;
}

const PG_UNIQUE_VIOLATION = '23505';

@Injectable()
export class ProductImageService {
  constructor(
    @InjectRepository(ProductImage)
    private readonly imageRepository: Repository<ProductImage>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductVariant)
    private readonly variantRepository: Repository<ProductVariant>,
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly cache: CacheService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(ProductImageService.name);
  }

  toResponse(image: ProductImage): ProductImageResponse {
    return {
      id: image.id,
      productId: image.productId,
      variantId: image.variantId ?? null,
      imageUrl: this.storage.publicUrl(image.imageKey),
      imageKey: image.imageKey,
      altText: image.altText ?? null,
      displayOrder: image.displayOrder,
      isPrimary: image.isPrimary,
      createdAt: image.createdAt,
      updatedAt: image.updatedAt,
    };
  }

  // ---------- queries ----------

  async findAll(): Promise<ProductImageResponse[]> {
    const images = await this.imageRepository.find({
      order: { productId: 'ASC', displayOrder: 'ASC', createdAt: 'ASC' },
    });
    return images.map((image) => this.toResponse(image));
  }

  async findByProduct(productId: string): Promise<ProductImageResponse[]> {
    await this.assertProductExists(productId);
    const images = await this.imageRepository.find({
      where: { productId },
      order: { displayOrder: 'ASC', createdAt: 'ASC' },
    });
    return images.map((image) => this.toResponse(image));
  }

  async findOne(id: string): Promise<ProductImageResponse> {
    return this.toResponse(await this.getImage(id));
  }

  // ---------- writes ----------

  async create(dto: CreateProductImageDto): Promise<ProductImageResponse> {
    await this.assertProductExists(dto.productId);
    await this.assertVariantOfProduct(dto.variantId, dto.productId);

    const saved = await this.withPrimaryGuard(() =>
      this.dataSource.transaction(async (manager) => {
        const [image] = await this.insertImages(
          manager,
          dto.productId,
          [
            {
              imageKey: dto.imageUrl,
              variantId: dto.variantId ?? null,
              altText: dto.altText ?? null,
              displayOrder: dto.displayOrder,
            },
          ],
          dto.isPrimary ?? false,
        );
        return image;
      }),
    );
    await this.cache.invalidate(CATALOG_CACHE);
    return this.toResponse(saved);
  }

  async update(
    id: string,
    dto: UpdateProductImageDto,
  ): Promise<ProductImageResponse> {
    const image = await this.getImage(id);
    if (dto.variantId) {
      await this.assertVariantOfProduct(dto.variantId, image.productId);
    }

    await this.withPrimaryGuard(() =>
      this.dataSource.transaction(async (manager) => {
        if (dto.isPrimary === true && !image.isPrimary) {
          await this.clearPrimary(manager, image.productId);
        }
        await manager.update(
          ProductImage,
          { id },
          {
            ...(dto.variantId !== undefined && { variantId: dto.variantId }),
            ...(dto.altText !== undefined && { altText: dto.altText }),
            ...(dto.displayOrder !== undefined && {
              displayOrder: dto.displayOrder,
            }),
            ...(dto.isPrimary !== undefined && { isPrimary: dto.isPrimary }),
          },
        );
      }),
    );
    await this.cache.invalidate(CATALOG_CACHE);
    return this.findOne(id);
  }

  /**
   * Deletes the row, promotes the next image to primary if needed, then removes
   * the file from storage unless another row still points at it.
   */
  async remove(id: string): Promise<void> {
    const image = await this.getImage(id);

    await this.dataSource.transaction(async (manager) => {
      await manager.delete(ProductImage, { id });
      if (image.isPrimary) {
        const next = await manager.findOne(ProductImage, {
          where: { productId: image.productId },
          order: { displayOrder: 'ASC', createdAt: 'ASC' },
        });
        if (next) {
          await manager.update(
            ProductImage,
            { id: next.id },
            {
              isPrimary: true,
            },
          );
        }
      }
    });

    // Before the file goes, so no cached page points at a deleted image.
    await this.cache.invalidate(CATALOG_CACHE);

    const stillUsed = await this.imageRepository.exists({
      where: { imageKey: image.imageKey },
    });
    if (!stillUsed) {
      await this.storage.remove([image.imageKey]);
    }
  }

  // ---------- uploads ----------

  async upload(
    files: UploadedImageFile[] | undefined,
    query: UploadProductImageQueryDto,
  ): Promise<{ files: UploadedFileInfo[]; message: string }> {
    const images = validateImageFiles(files);
    if (query.productId) {
      await this.assertProductExists(query.productId);
    }
    const uploaded = await this.uploadToStorage(images, query.productId);
    return {
      files: uploaded,
      message: `Đã tải lên ${uploaded.length} ảnh`,
    };
  }

  async uploadAndCreate(
    files: UploadedImageFile[] | undefined,
    query: UploadAndCreateProductImageQueryDto,
  ): Promise<ProductImageResponse[]> {
    const images = validateImageFiles(files);
    await this.assertProductExists(query.productId);
    await this.assertVariantOfProduct(query.variantId, query.productId);

    const uploaded = await this.uploadToStorage(images, query.productId);
    try {
      const saved = await this.withPrimaryGuard(() =>
        this.dataSource.transaction((manager) =>
          this.insertImages(
            manager,
            query.productId,
            uploaded.map((file, index) => ({
              imageKey: file.path,
              variantId: query.variantId ?? null,
              altText: query.altText ?? null,
              displayOrder:
                query.displayOrder !== undefined
                  ? query.displayOrder + index
                  : undefined,
            })),
            query.isPrimary ?? false,
          ),
        ),
      );
      await this.cache.invalidate(CATALOG_CACHE);
      return saved.map((image) => this.toResponse(image));
    } catch (error) {
      // The rows were not written: do not leave orphan files in the bucket.
      await this.storage.remove(uploaded.map((file) => file.path));
      throw error;
    }
  }

  // ---------- helpers ----------

  /**
   * Inserts images in order. Missing displayOrder values continue after the
   * product's current last image. The first image becomes primary when asked
   * to, or when the product has no primary image yet.
   */
  private async insertImages(
    manager: EntityManager,
    productId: string,
    rows: Array<{
      imageKey: string;
      variantId: string | null;
      altText: string | null;
      displayOrder?: number;
    }>,
    makeFirstPrimary: boolean,
  ): Promise<ProductImage[]> {
    const hasPrimary = await manager.exists(ProductImage, {
      where: { productId, isPrimary: true },
    });
    const firstIsPrimary = makeFirstPrimary || !hasPrimary;
    if (firstIsPrimary && hasPrimary) {
      await this.clearPrimary(manager, productId);
    }

    const { next } = await manager
      .createQueryBuilder(ProductImage, 'image')
      .select('COALESCE(MAX(image.displayOrder), -1) + 1', 'next')
      .where('image.productId = :productId', { productId })
      .getRawOne<{ next: number }>();
    let nextOrder = Number(next);

    const saved: ProductImage[] = [];
    for (const [index, row] of rows.entries()) {
      const displayOrder = row.displayOrder ?? nextOrder++;
      saved.push(
        await manager.save(
          manager.create(ProductImage, {
            productId,
            variantId: row.variantId,
            imageKey: row.imageKey,
            altText: row.altText,
            displayOrder,
            isPrimary: index === 0 && firstIsPrimary,
          }),
        ),
      );
    }
    return saved;
  }

  private async clearPrimary(manager: EntityManager, productId: string) {
    await manager.update(
      ProductImage,
      { productId, isPrimary: true },
      { isPrimary: false },
    );
  }

  /** Two concurrent "make primary" requests trip the partial unique index. */
  private async withPrimaryGuard<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string })?.code === PG_UNIQUE_VIOLATION
      ) {
        throw new ConflictException(
          'Ảnh chính của sản phẩm vừa bị thay đổi, vui lòng thử lại',
        );
      }
      throw error;
    }
  }

  private async uploadToStorage(
    images: ReturnType<typeof validateImageFiles>,
    productId?: string,
  ): Promise<UploadedFileInfo[]> {
    const folder = productId ? `product-${productId}` : 'uploads';
    const uploaded: UploadedFileInfo[] = [];
    try {
      for (const image of images) {
        const filename = `${uuidv7()}.${image.type.ext}`;
        const path = `${folder}/${filename}`;
        await this.storage.upload(path, image.buffer, image.type.mime);
        uploaded.push({
          originalName: image.originalname,
          filename,
          path,
          publicUrl: this.storage.publicUrl(path),
          size: image.size,
          mimetype: image.type.mime,
        });
      }
    } catch (error) {
      await this.storage.remove(uploaded.map((file) => file.path));
      throw error;
    }
    return uploaded;
  }

  private async getImage(id: string): Promise<ProductImage> {
    const image = await this.imageRepository.findOne({ where: { id } });
    if (!image) apiNotFound('Không tìm thấy ảnh');
    return image;
  }

  private async assertProductExists(productId: string): Promise<void> {
    const exists = await this.productRepository.exists({
      where: { id: productId },
    });
    if (!exists) apiNotFound('Không tìm thấy sản phẩm');
  }

  private async assertVariantOfProduct(
    variantId: string | null | undefined,
    productId: string,
  ): Promise<void> {
    if (!variantId) return;
    const exists = await this.variantRepository.exists({
      where: { id: variantId, productId },
    });
    if (!exists) apiBadRequest('Biến thể không thuộc sản phẩm này');
  }
}
