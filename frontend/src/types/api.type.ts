export interface User {
  id: string;
  email: string;
  name: string;
  image?: string;
  phone?: string | null;
  emailVerified?: boolean;
  role?: string;
  isAnonymous?: boolean;
  birthday?: string | null;
  gender?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** GET/PATCH /profile (registered users only; guests get 403). */
export interface Profile {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  image: string | null;
  gender: Gender | null;
  /** YYYY-MM-DD */
  birthday: string | null;
  role: string;
  emailVerified: boolean;
  createdAt: string;
}

export type Gender = "male" | "female" | "other";

export interface ProfileAddress {
  id: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  /** Null only on addresses saved as free text before the province/ward selects. */
  provinceCode: string | null;
  wardCode: string | null;
  /** Province name, copied from the selected province. */
  city: string;
  /** Only set on old free-text addresses: districts were abolished in 07/2025. */
  district: string | null;
  ward: string;
  postalCode: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Omitted fields stay as they are; `null` clears phone, gender and birthday. */
export interface UpdateProfileDto {
  name?: string;
  phone?: string | null;
  gender?: Gender | null;
  /** YYYY-MM-DD, not in the future */
  birthday?: string | null;
}

/** Phone: 0xxxxxxxxx or +84xxxxxxxxx. The first address is always the default. */
export interface CreateAddressDto {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string | null;
  /** From `GET /locations/provinces`. */
  provinceCode: string;
  /** From `GET /locations/provinces/{provinceCode}/wards`; must belong to the province. */
  wardCode: string;
  /** Omit to use the ward's postal code. */
  postalCode?: string | null;
  isDefault?: boolean;
}

/**
 * `isDefault: false` on the default address is rejected: make another one default instead.
 * Changing `provinceCode` also needs a `wardCode`; a new ward resets the postal code unless one is sent.
 */
export type UpdateAddressDto = Partial<CreateAddressDto>;

export interface Province {
  code: string;
  name: string;
}

export interface Ward {
  code: string;
  name: string;
  postalCode: string | null;
}

export interface AuthResponse {
  success: boolean;
  user: User;
  token: string;
}

export interface SignInDto {
  email: string;
  password: string;
}

export interface SignUpDto {
  email: string;
  password: string;
  name: string;
  confirmPassword?: string;
}

export interface ForgotPasswordDto {
  email: string;
}

export interface ResetPasswordDto {
  token: string;
  newPassword: string;
}

export interface ForgotPasswordResponse {
  success: boolean;
  message?: string;
}

export interface ResetPasswordResponse {
  success: boolean;
  message?: string;
}

/** One row of GET /elk-product/suggest. */
export interface ProductSuggestion {
  id: string;
  name: string;
  slug: string;
  price: number;
  imageUrl: string | null;
}

/** Query for GET /product/search, which also serves catalog listing (leave `query` empty). */
export interface ProductSearchQuery {
  query?: string;
  page?: number;
  limit?: number;
  /** Includes products of all subcategories. */
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
  isActive?: boolean;
  sortBy?:
    | "relevance"
    | "price_asc"
    | "price_desc"
    | "rating_desc"
    | "popular"
    | "name_asc"
    | "name_desc"
    | "created_desc";
}

export interface LocaleApiRow {
  id: number;
  code: string;
  name: string;
  nativeName: string;
  isDefault: boolean;
  displayOrder: number;
}

export interface SupportedLocalesResponse {
  defaultLocale: string;
  locales: LocaleApiRow[];
}

export interface ProductTranslationRow {
  id: number;
  productId: number;
  locale: string;
  name: string;
  shortDescription?: string | null;
  description?: string | null;
}

export interface CategoryTranslationRow {
  id: number;
  categoryId: number;
  locale: string;
  name: string;
  description?: string | null;
}

export interface ProductHighlight {
  name: string;
  shortDescription: string;
  description: string;
}

export interface ProductAttribute {
  id: string;
  key: string;
  value: string;
  group?: string | null;
  displayOrder?: number;
  isFilterable?: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice: number;
  stockQuantity: number;
  sku: string;
  isActive: boolean;
  isFeatured: boolean;
  categoryId: string;
  categoryName: string;
  ratingAverage: number;
  reviewCount: number;
  score: number;
  highlights: ProductHighlight[];
  imageUrl?: string;
  hasVariants?: boolean;
  variants?: ProductVariant[];
  options?: ProductOption[];
}

/** One card in GET /product/search, /featured and /landing. */
export interface ProductListItem {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  stockQuantity: number;
  sku: string;
  isActive: boolean;
  isFeatured: boolean;
  hasVariants: boolean;
  categoryId: string;
  categoryName: string;
  ratingAverage: number;
  reviewCount: number;
  viewCount: number;
  /** Primary image, null when the product has none. */
  imageUrl: string | null;
}

/** Paged response of GET /product/search, /featured and /landing. */
export interface ProductResponse {
  products: ProductListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** `GET /category`: active categories, flat; `parentId` links subcategories. */
export interface CatalogCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  isActive: boolean;
}

/** `GET /product/:id`, as the backend actually returns it. */
export interface ProductDetailView {
  id: string;
  categoryId: string | null;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  /** Base price; a variant's own price, or base + option modifiers, overrides it. */
  price: number;
  compareAtPrice: number | null;
  stockQuantity: number;
  sku: string;
  isActive: boolean;
  isFeatured: boolean;
  hasVariants: boolean;
  ratingAverage: number;
  reviewCount: number;
  weight: number | null;
  category: { id: string; name: string; slug: string } | null;
  options: ProductOption[];
  variants: ProductVariant[];
  attributes: ProductAttribute[];
  images: ProductImage[];
}

/**
 * `imageUrl` is the full public URL; `imageKey` is the storage path the
 * backend stores (only on /product-image responses, not on product detail).
 */
export interface ProductImage {
  id: string;
  productId?: string;
  variantId: string | null;
  imageUrl: string;
  imageKey?: string;
  altText: string | null;
  displayOrder: number;
  isPrimary: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UploadedImageFile {
  originalName: string;
  filename: string;
  path: string;
  publicUrl: string;
  size: number;
  mimetype: string;
}

export interface UploadImagesResponse {
  files: UploadedImageFile[];
  message: string;
}

/** One review, as anyone may see it. */
export interface Review {
  id: string;
  productId: string;
  rating: number;
  comment: string | null;
  authorName: string;
  /** The author received this product in a delivered order. */
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

/** `GET /product/:id/reviews`, newest first. */
export interface ProductReviews {
  reviews: Review[];
  summary: {
    average: number;
    count: number;
    /** Number of reviews per star, keys 1 to 5. */
    breakdown: Record<number, number>;
  };
  /** The signed-in user's own review; null without a session. */
  myReview: Review | null;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateReviewDto {
  productId: string;
  rating: number;
  comment?: string;
}

/** An empty comment removes it. */
export interface UpdateReviewDto {
  rating?: number;
  comment?: string;
}

export interface AdminReviewQuery {
  page: number;
  limit: number;
  productId?: string;
}

export interface AdminReview extends Review {
  productName: string;
  userId: string;
  authorEmail: string;
  orderId: string | null;
}

export interface AdminReviewPage {
  reviews: AdminReview[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductPricing {
  price: number;
  compareAtPrice: number | null;
  stockQuantity: number;
  variantPricing: Array<{
    id: string;
    price: number;
    compareAtPrice: number | null;
    stockQuantity: number;
  }>;
}

export interface ProductOptionValue {
  id: string;
  value: string;
  label: string;
  priceModifier?: number;
  displayOrder?: number;
  metadata?: Record<string, unknown> | null;
  optionId?: string;
}

export interface ProductOption {
  id: string;
  name: string;
  type?: string;
  displayOrder?: number;
  values?: ProductOptionValue[];
}

/** One option value picked by a variant, as flattened by GET /product/:id (in option order). */
export interface ProductVariantOptionSelection {
  optionValueId: string;
  optionId: string;
  /** Option name, e.g. "Màu sắc". */
  option: string;
  /** Option value code, e.g. "black". */
  value: string;
  /** Display label, e.g. "Đen". */
  label: string;
}

export interface ProductVariant {
  id: string;
  sku: string;
  slug?: string;
  barcode?: string;
  price?: number | null;
  compareAtPrice?: number | null;
  stockQuantity: number;
  lowStockThreshold?: number;
  weight?: number | null;
  imageUrl?: string | null;
  isActive: boolean;
  optionValues?: ProductVariantOptionSelection[];
}

export interface Category {
  id: number;
  name: string;
  slug?: string;
  description?: string;
  isActive?: boolean;
}

export interface CreateOrderItemDto {
  productId: number;
  variantId?: number;
  quantity: number;
}

export interface CreateOrderDto {
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: string;
  billingAddress?: string;
  customerNote?: string;
  couponId?: number;
  items?: CreateOrderItemDto[];
}

export interface OrderItemProductSnapshot {
  id: number;
  name?: string;
  slug?: string;
  sku?: string;
  imageUrl?: string;
  compareAtPrice?: number | null;
  images?: ProductImage[];
  category?: {
    id: number;
    name: string;
    slug: string;
  } | null;
}

/**
 * Only `available` lines count towards `subtotal`; the others are shown so the
 * shopper can fix them (deleted/deactivated product, not enough stock).
 */
export type CartItemStatus =
  | "available"
  | "insufficient_stock"
  | "out_of_stock"
  | "unavailable";

export interface CartItem {
  id: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  name: string;
  slug: string;
  sku: string;
  variantName: string | null;
  options: Array<{ name: string; value: string }>;
  imageUrl: string | null;
  unitPrice: number;
  compareAtPrice: number | null;
  lineTotal: number;
  stockQuantity: number;
  status: CartItemStatus;
}

export type CouponDiscountType = "percentage" | "fixed_amount";

export interface CartCoupon {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  /** False when the coupon no longer applies; `message` says why. */
  valid: boolean;
  message: string;
}

export interface Cart {
  id: string;
  items: CartItem[];
  totalItems: number;
  totalQuantity: number;
  /** Sum of `available` lines only. */
  subtotal: number;
  coupon: CartCoupon | null;
  /** 0 when there is no coupon or it does not apply. */
  discountAmount: number;
  /** Estimated shipping; 0 for an empty cart or above the free threshold. */
  shippingFee: number;
  /** subtotal - discountAmount + shippingFee. */
  total: number;
  hasUnavailableItems: boolean;
}

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "shipping"
  | "delivered"
  | "cancelled";
export type OrderPaymentStatus = "unpaid" | "pending" | "paid" | "refunded";
export type PaymentMethod = "cod" | "bank_transfer";

export interface OrderItem {
  id: string;
  orderId: string;
  /** Null if the product was deleted; the snapshot below remains. */
  productId: string | null;
  variantId: string | null;
  productName: string;
  variantName: string | null;
  sku: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  paymentMethod: PaymentMethod | null;
  totalAmount: number;
  itemCount: number;
  totalQuantity: number;
  previewItem: Pick<OrderItem, "productName" | "variantName" | "imageUrl"> | null;
  createdAt: string;
}

export interface Order extends Omit<OrderSummary, "previewItem"> {
  userId: string | null;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingFee: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  shippingAddress: string;
  shippingProvinceCode: string | null;
  shippingWardCode: string | null;
  customerNote: string | null;
  /** An unpaid pending order is cancelled automatically after this. */
  expiresAt: string | null;
  confirmedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  updatedAt: string;
}

/** `POST /cart/checkout`; omit `addressId` to use the default address. */
export interface CheckoutInput {
  addressId?: string;
  customerNote?: string | null;
}

/** `POST /orders` ("buy now"). */
export interface CreateOrderInput extends CheckoutInput {
  items: Array<{ productId: string; variantId?: string; quantity: number }>;
  couponCode?: string;
}

export interface OrderHistoryPage {
  data: OrderSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type PaymentStatus =
  | "pending"
  | "completed"
  | "failed"
  | "cancelled"
  | "expired"
  | "refunded";

/** One payment attempt; an order has at most one `pending` attempt. */
export interface Payment {
  id: string;
  orderId: string;
  userId: string | null;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  /** payOS fields: set for `bank_transfer` only. */
  payosOrderCode: number | null;
  paymentLinkId: string | null;
  /** Send the customer here to pay (payOS hosted page). */
  checkoutUrl: string | null;
  /** VietQR payload, to render the QR code ourselves. */
  qrCode: string | null;
  expiresAt: string | null;
  transactionId: string | null;
  note: string | null;
  paidAt: string | null;
  cancelledAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePaymentInput {
  orderId: string;
  paymentMethod: PaymentMethod;
  /** If sent, must equal the order total. */
  amount?: number;
  note?: string;
}

/** `GET /payments/return/payos`: the page payOS sends the buyer back to. */
export interface PaymentResult {
  success: boolean;
  paymentId: string;
  orderId: string;
  orderNumber: string;
  status: PaymentStatus;
  paymentStatus: OrderPaymentStatus;
  message: string;
}

/** A coupon as customers see it (`GET /coupons/featured`). */
export interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discountType: CouponDiscountType;
  /** Percent for `percentage`, money for `fixed_amount`. */
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  validFrom: string;
  validUntil: string;
}

/** `POST /coupons/validate`: an unusable code is `valid: false`, not an error. */
export interface CouponValidation {
  valid: boolean;
  code: string;
  /** Null when no subtotal was sent or the code is not valid. */
  discountAmount: number | null;
  message: string;
  coupon: Coupon | null;
}

export interface AddCartItemInput {
  productId: string;
  /** Required for products with variants. */
  variantId?: string;
  /** 1–99; adds to the quantity already in the cart. */
  quantity: number;
}

/* ----------------------------------------------------------------------------
 * Admin
 * ------------------------------------------------------------------------- */

/** `GET /product/search` as the admin list uses it. */
export interface AdminProductQuery {
  query?: string;
  page?: number;
  limit?: number;
  categoryId?: string;
  /** The search has no "all": the list shows active or inactive products. */
  isActive: boolean;
}

export interface AdminProductOptionValueInput {
  /** Technical code, unique across the product; variants refer to it. */
  value: string;
  label: string;
  priceModifier?: number | null;
  displayOrder?: number;
  metadata?: Record<string, unknown> | null;
}

export interface AdminProductOptionInput {
  name: string;
  type?: string;
  displayOrder?: number;
  values: AdminProductOptionValueInput[];
}

/**
 * PUT semantics per variant: a field left out resets to its default, so send
 * every field the variant already has.
 */
export interface AdminProductVariantInput {
  sku: string;
  slug?: string | null;
  barcode?: string | null;
  /** null: product price plus the option values' modifiers. */
  price?: number | null;
  compareAtPrice?: number | null;
  stockQuantity: number;
  lowStockThreshold?: number;
  weight?: number | null;
  imageUrl?: string | null;
  isActive: boolean;
  optionValues: string[];
}

export interface AdminProductAttributeInput {
  key: string;
  value: string;
  group?: string | null;
  displayOrder?: number;
  isFilterable?: boolean;
}

/** Body of `POST /product` and `PUT /product/:id`. */
export interface AdminProductInput {
  categoryId: string;
  name: string;
  slug: string;
  sku: string;
  shortDescription?: string | null;
  description?: string | null;
  price: number;
  compareAtPrice?: number | null;
  /** Ignored when the product has variants: their active stock is summed. */
  stockQuantity?: number;
  weight?: number | null;
  isActive: boolean;
  isFeatured: boolean;
  /** Options and variants are sent together; empty lists remove them. */
  options: AdminProductOptionInput[];
  variants: AdminProductVariantInput[];
  /** Replaces every attribute. */
  attributes: AdminProductAttributeInput[];
}

/** `GET /category?includeInactive=true` (admin): hidden categories too. */
export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  isActive: boolean;
  displayOrder: number;
}

/** Body of `POST /category` and `PUT /category/:id`. */
export interface AdminCategoryInput {
  name: string;
  slug: string;
  description: string | null;
  /** null puts the category at the top level. */
  parentId: string | null;
  isActive: boolean;
  displayOrder: number;
}

/** A language of the storefront, from `GET /i18n/locales`. */
export interface SiteLocale {
  id: string;
  code: string;
  name: string;
  nativeName: string | null;
  /** The language of the catalog's own texts; it has no translations. */
  isDefault: boolean;
  displayOrder: number;
  /** Only in the admin's list, which includes hidden languages. */
  isActive?: boolean;
}

export interface SiteLocales {
  defaultLocale: string;
  locales: SiteLocale[];
}

export interface AdminLocaleInput {
  code: string;
  name: string;
  nativeName: string;
  isActive: boolean;
  displayOrder: number;
}

/** Nested UI texts, shaped like the files in `messages/`. */
export interface MessageTree {
  [key: string]: string | MessageTree;
}

/** The admin's overrides of the UI texts in one language. */
export interface LocaleConfig {
  id: string;
  localeId: string;
  locale: string;
  source: string;
  configJson: MessageTree;
}

export interface CategoryTranslation {
  id: string;
  categoryId: string;
  locale: string;
  name: string;
  description: string | null;
}

export interface ProductTranslation {
  productId: string;
  locale: string;
  name: string;
}

type Texts<Field extends string> = Record<Field, string | null>;

/** Original texts next to their translations; null when there is none. */
export interface TranslatedTexts<Field extends string> {
  id: string;
  source: Texts<Field>;
  translation: Texts<Field> | null;
}

/** `GET /i18n/products/:id/content/:locale`: every text of one product. */
export interface ProductContent {
  locale: string;
  product: TranslatedTexts<"name" | "shortDescription" | "description">;
  options: Array<
    TranslatedTexts<"name"> & { values: TranslatedTexts<"label">[] }
  >;
  attributes: TranslatedTexts<"key" | "value" | "group">[];
}

/** Blank texts fall back to the original; an all-blank entry is removed. */
export interface ProductContentInput {
  product: Texts<"name" | "shortDescription" | "description">;
  options: Array<{ id: string } & Texts<"name">>;
  optionValues: Array<{ id: string } & Texts<"label">>;
  attributes: Array<{ id: string } & Texts<"key" | "value" | "group">>;
}

export interface AdminCoupon extends Coupon {
  usageLimit: number | null;
  usageLimitPerUser: number | null;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCouponPage {
  data: AdminCoupon[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminCouponQuery {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
}

/** Body of `POST /coupons` and `PUT /coupons/:id`; the code is upper-cased by the server. */
export interface AdminCouponInput {
  code: string;
  description: string | null;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  usageLimitPerUser: number | null;
  /** ISO 8601. */
  validFrom: string;
  validUntil: string;
  isActive: boolean;
}

/** `GET /orders/page` as an admin sees it: each row says whose order it is. */
export interface AdminOrderSummary extends OrderSummary {
  customerName: string;
  customerPhone: string;
}

export interface AdminOrderPage {
  data: AdminOrderSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminOrderQuery {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  paymentStatus?: OrderPaymentStatus;
  /** Order number, recipient name or phone. */
  search?: string;
}

/** `GET /orders/:id/detailed`. */
export interface AdminOrderDetailed extends Order {
  /** Null once the account is deleted; the recipient snapshot remains. */
  user: { id: string; name: string; email: string } | null;
  coupon: Pick<
    Coupon,
    "id" | "code" | "description" | "discountType" | "discountValue" | "minOrderAmount" | "maxDiscountAmount"
  > | null;
}

/** `PUT /orders/:id` as an admin: `cancelReason` only goes with `cancelled`. */
export interface AdminOrderStatusInput {
  status: OrderStatus;
  cancelReason?: string | null;
}

export interface AdminPayment extends Payment {
  orderNumber: string | null;
}

export interface AdminPaymentPage {
  data: AdminPayment[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminPaymentQuery {
  page?: number;
  limit?: number;
  status?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  orderId?: string;
}

/** Body of `PATCH /payments/:id/complete|refund`. */
export interface AdminPaymentStatusInput {
  transactionId?: string | null;
  note?: string | null;
}

/** `GET /dashboard/summary`: one period of whole Vietnam days. */
export interface DashboardSummary {
  from: string;
  to: string;
  orders: number;
  paidOrders: number;
  /** Paid, not cancelled orders, dated by when the money arrived. */
  revenue: number;
  averageOrderValue: number;
  cancelledOrders: number;
  newProducts: number;
  newCustomers: number;
  /** Right now, whatever the period. */
  pendingOrders: number;
  toShipOrders: number;
  /** The same number of days just before `from`. */
  previous: { orders: number; paidOrders: number; revenue: number };
}

export interface DashboardOrdersDay {
  date: string;
  orders: number;
  cancelled: number;
}

export interface DashboardRevenueDay {
  date: string;
  revenue: number;
  orders: number;
}

export interface DashboardStatusCount {
  status: OrderStatus;
  count: number;
}

export interface DashboardTopProduct {
  /** Null for a product deleted since. */
  productId: string | null;
  name: string;
  sku: string | null;
  imageUrl: string | null;
  quantity: number;
  revenue: number;
}

export interface DashboardCategoryRevenue {
  /** Null groups the lines of deleted products. */
  categoryId: string | null;
  name: string | null;
  revenue: number;
  quantity: number;
}
