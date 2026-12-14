import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateProductImageDto } from './create-product-image.dto';

/**
 * Metadata only: the file (imageUrl) and its product are fixed; upload a new
 * image instead. Send `variantId: null` to detach the image from its variant.
 */
export class UpdateProductImageDto extends PartialType(
  OmitType(CreateProductImageDto, ['productId', 'imageUrl'] as const),
) {}
