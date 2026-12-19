import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import {
  type AddressView,
  AddressService,
} from 'src/app/address/address.service';
import { CacheService, CATALOG_CACHE } from 'src/app/cache/cache.service';
import { CartItem } from 'src/app/cart/entities/cart-item.entity';
import { Cart } from 'src/app/cart/entities/cart.entity';
import { couponDiscount, formatVnd } from 'src/app/coupon/coupon-rules';
import {
  CouponService,
  type PublicCouponView,
} from 'src/app/coupon/coupon.service';
import { CouponUsage } from 'src/app/coupon/entities/coupon-usage.entity';
import { Coupon } from 'src/app/coupon/entities/coupon.entity';
import {
  Payment,
  PaymentStatus,
} from 'src/app/payment/entities/payment.entity';
import { PayosClient } from 'src/app/payos/payos.client';
import { ShippingService } from 'src/app/shipping/shipping.service';
import { StorageService } from 'src/app/storage/storage.service';
import type { User } from 'src/app/user/entities/user.entity';
import { apiBadRequest, apiNotFound } from 'src/shared/helpers/api-i18n';
import {
  isAdmin,
  requireRegistered,
} from 'src/shared/helpers/require-registered';
import {
  Brackets,
  DataSource,
  EntityManager,
  In,
  LessThan,
  Repository,
} from 'typeorm';
import { CheckoutDto, CreateOrderDto } from './dto/create-order.dto';
import { OrderPageQueryDto, ProfileOrderQueryDto } from './dto/order-query.dto';
import {
  AddOrderItemDto,
  UpdateOrderDto,
  UpdateOrderItemDto,
} from './dto/update-order.dto';
import { OrderItem } from './entities/order-item.entity';
import { Order } from './entities/order.entity';
import {
  type LineInput,
  OrderLinesService,
  roundMoney,
} from './order-lines.service';
import {
  MAX_ORDER_ITEM_QUANTITY,
  MAX_ORDER_LINES,
  ORDER_TRANSITIONS,
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethod,
} from './order.constants';

export interface OrderItemView {
  id: string;
  orderId: string;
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

export interface OrderSummaryView {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  paymentMethod: PaymentMethod | null;
  totalAmount: number;
  itemCount: number;
  totalQuantity: number;
  /** The first line, for a thumbnail in order lists. */
  previewItem: Pick<
    OrderItemView,
    'productName' | 'variantName' | 'imageUrl'
  > | null;
  createdAt: Date;
}

export interface OrderView extends Omit<OrderSummaryView, 'previewItem'> {
  userId: string | null;
  items: OrderItemView[];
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
  expiresAt: Date | null;
  confirmedAt: Date | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  updatedAt: Date;
}

export interface OrderDetailedView extends OrderView {
  user: { id: string; name: string; email: string } | null;
  coupon: PublicCouponView | null;
}

const GUEST_MESSAGE = 'Vui lòng đăng ký hoặc đăng nhập để đặt hàng';
const EXPIRED_REASON = 'Quá thời hạn thanh toán';

const formatAddress = (address: AddressView) =>
  [
    address.addressLine1,
    address.addressLine2,
    address.ward,
    address.district,
    address.city,
  ]
    .filter(Boolean)
    .join(', ');

/** yyMMdd in Vietnam time. */
const orderDatePrefix = (now: Date) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part('year')}${part('month')}${part('day')}`;
};

interface PlaceOrderInput {
  userId: string;
  email: string | null;
  inputs: LineInput[];
  address: AddressView;
  customerNote: string | null;
  /** The cart's coupon, or a code typed for "buy now". */
  couponId?: string | null;
  couponCode?: string | null;
}

@Injectable()
export class OrderService {
  private readonly paymentTimeoutMs: number;

  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    private readonly dataSource: DataSource,
    private readonly lines: OrderLinesService,
    private readonly couponService: CouponService,
    private readonly addressService: AddressService,
    private readonly shipping: ShippingService,
    private readonly storage: StorageService,
    private readonly payos: PayosClient,
    private readonly cache: CacheService,
    private readonly logger: PinoLogger,
    config: ConfigService,
  ) {
    this.logger.setContext(OrderService.name);
    this.paymentTimeoutMs =
      Number(config.get('ORDER_PAYMENT_TIMEOUT_MINUTES') ?? 30) * 60_000;
  }

  // --- placing orders ---

  /** Turns the cart (its lines and coupon) into an order and empties it. */
  async checkout(user: User, dto: CheckoutDto): Promise<OrderView> {
    const userId = requireRegistered(user, GUEST_MESSAGE);
    const address = await this.shippingAddress(userId, dto.addressId);

    const orderId = await this.stockTransaction(async (manager) => {
      // Locking the cart makes a double-clicked checkout place one order:
      // the second one finds the cart empty.
      const cart = await manager
        .createQueryBuilder(Cart, 'cart')
        .setLock('pessimistic_write')
        .where('cart.userId = :userId', { userId })
        .getOne();
      const items = cart
        ? await manager.find(CartItem, { where: { cartId: cart.id } })
        : [];
      if (!cart || !items.length) apiBadRequest('Giỏ hàng đang trống');

      const order = await this.place(manager, {
        userId,
        email: user.email,
        inputs: items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
        })),
        address,
        customerNote: dto.customerNote ?? null,
        couponId: cart.couponId,
      });
      await manager.delete(CartItem, { cartId: cart.id });
      await manager.update(Cart, { id: cart.id }, { couponId: null });
      return order.id;
    });

    return this.findOne(user, orderId);
  }

  /** "Buy now": an order from the given items; the cart is untouched. */
  async create(user: User, dto: CreateOrderDto): Promise<OrderView> {
    const userId = requireRegistered(user, GUEST_MESSAGE);
    const address = await this.shippingAddress(userId, dto.addressId);
    const order = await this.stockTransaction((manager) =>
      this.place(manager, {
        userId,
        email: user.email,
        inputs: dto.items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId ?? null,
          quantity: item.quantity,
        })),
        address,
        customerNote: dto.customerNote ?? null,
        couponCode: dto.couponCode ?? null,
      }),
    );
    return this.findOne(user, order.id);
  }

  private async place(
    manager: EntityManager,
    input: PlaceOrderInput,
  ): Promise<Order> {
    const lines = await this.lines.resolve(
      manager,
      this.lines.mergeInputs(input.inputs),
    );
    await this.lines.reserve(manager, lines);
    const subtotal = roundMoney(
      lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0),
    );

    const coupon = await this.lockCoupon(
      manager,
      input.couponId ?? null,
      input.couponCode ?? null,
    );
    let discountAmount = 0;
    if (coupon) {
      discountAmount = await this.redeemableDiscount(
        manager,
        coupon,
        input.userId,
        subtotal,
      );
      await manager.increment(Coupon, { id: coupon.id }, 'usedCount', 1);
    }

    const shippingFee = this.shipping.fee(subtotal - discountAmount);
    const now = new Date();
    const order = await manager.save(
      manager.create(Order, {
        orderNumber: await this.nextOrderNumber(manager, now),
        userId: input.userId,
        status: OrderStatus.PENDING,
        paymentStatus: OrderPaymentStatus.UNPAID,
        paymentMethod: null,
        subtotal,
        discountAmount,
        shippingFee,
        totalAmount: roundMoney(subtotal - discountAmount + shippingFee),
        couponId: coupon?.id ?? null,
        couponCode: coupon?.code ?? null,
        ...this.shippingFields(input.address, input.email),
        customerNote: input.customerNote,
        expiresAt: new Date(now.getTime() + this.paymentTimeoutMs),
      }),
    );
    await manager.save(
      lines.map((line) =>
        manager.create(OrderItem, {
          ...line,
          orderId: order.id,
          lineTotal: roundMoney(line.unitPrice * line.quantity),
        }),
      ),
    );
    if (coupon) {
      await manager.save(
        manager.create(CouponUsage, {
          couponId: coupon.id,
          userId: input.userId,
          orderId: order.id,
          discountAmount,
        }),
      );
    }

    this.logger.info({
      msg: 'order.placed',
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId: input.userId,
      totalAmount: order.totalAmount,
    });
    return order;
  }

  // --- reading ---

  /** The current user's latest orders (at most 100), newest first. */
  async listMine(user: User): Promise<OrderSummaryView[]> {
    const userId = requireRegistered(user, GUEST_MESSAGE);
    const orders = await this.orderRepository.find({
      where: { userId },
      relations: { items: true },
      order: { createdAt: 'DESC', id: 'DESC', items: { createdAt: 'ASC' } },
      take: 100,
    });
    return orders.map((order) => this.toSummary(order));
  }

  /** Admins see every order; customers only their own. */
  async page(user: User, query: OrderPageQueryDto) {
    requireRegistered(user, GUEST_MESSAGE);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const qb = this.orderRepository
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.items', 'item')
      .orderBy('o.createdAt', 'DESC')
      .addOrderBy('o.id', 'DESC')
      .addOrderBy('item.createdAt', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (!isAdmin(user)) {
      qb.andWhere('o.userId = :self', { self: user.id });
    } else if (query.userId) {
      qb.andWhere('o.userId = :userId', { userId: query.userId });
    }
    if (query.status) {
      qb.andWhere('o.status = :status', { status: query.status });
    }
    if (query.paymentStatus) {
      qb.andWhere('o.paymentStatus = :paymentStatus', {
        paymentStatus: query.paymentStatus,
      });
    }
    if (query.search?.trim()) {
      const search = `%${query.search.trim().replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere(
        new Brackets((where) =>
          where
            .where('o.orderNumber ILIKE :search', { search })
            .orWhere('o.customerName ILIKE :search', { search })
            .orWhere('o.customerPhone ILIKE :search', { search }),
        ),
      );
    }

    const [orders, total] = await qb.getManyAndCount();
    const admin = isAdmin(user);
    return {
      // Admins list everyone's orders, so they need to see whose each one is.
      data: orders.map((order) =>
        admin
          ? {
              ...this.toSummary(order),
              customerName: order.customerName,
              customerPhone: order.customerPhone,
            }
          : this.toSummary(order),
      ),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /** `GET /profile/orders`: paged with `pageSize`, as in the reference spec. */
  async history(userId: string, query: ProfileOrderQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const [orders, total] = await this.orderRepository.findAndCount({
      where: { userId, ...(query.status ? { status: query.status } : {}) },
      relations: { items: true },
      order: { createdAt: 'DESC', id: 'DESC', items: { createdAt: 'ASC' } },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return {
      data: orders.map((order) => this.toSummary(order)),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async findOne(user: User, id: string): Promise<OrderView> {
    requireRegistered(user, GUEST_MESSAGE);
    return this.toView(await this.loadAccessible(user, id));
  }

  async findDetailed(user: User, id: string): Promise<OrderDetailedView> {
    requireRegistered(user, GUEST_MESSAGE);
    const order = await this.loadAccessible(user, id, true);
    const coupon = order.couponId
      ? await this.couponService.findById(order.couponId)
      : null;
    return {
      ...this.toView(order),
      user: order.user
        ? { id: order.user.id, name: order.user.name, email: order.user.email }
        : null,
      coupon: coupon ? this.couponService.toPublicView(coupon) : null,
    };
  }

  // --- changing orders ---

  /**
   * Customers may change the address and note while the order is pending;
   * admins may also move it through its statuses.
   */
  async update(user: User, id: string, dto: UpdateOrderDto) {
    requireRegistered(user, GUEST_MESSAGE);
    if (dto.status !== undefined && !isAdmin(user)) {
      throw new ForbiddenException(
        'Chỉ quản trị viên được đổi trạng thái đơn hàng; hãy dùng chức năng hủy đơn',
      );
    }
    const changesShipping =
      dto.addressId !== undefined || dto.customerNote !== undefined;
    // The address is looked up in the order owner's address book.
    const owner = await this.loadAccessible(user, id);
    const address =
      dto.addressId && owner.userId
        ? await this.addressService.findOne(owner.userId, dto.addressId)
        : null;

    const payosCodes = await this.stockTransaction(async (manager) => {
      const order = await this.lockOrder(manager, id);
      if (changesShipping) {
        if (order.status !== OrderStatus.PENDING) {
          apiBadRequest(
            'Chỉ đổi được địa chỉ và ghi chú khi đơn hàng đang chờ xác nhận',
          );
        }
        if (address) {
          Object.assign(
            order,
            this.shippingFields(address, order.customerEmail),
          );
        }
        if (dto.customerNote !== undefined) {
          order.customerNote = dto.customerNote ?? null;
        }
        await manager.save(order);
      }
      if (dto.status !== undefined && dto.status !== order.status) {
        return this.changeStatus(manager, order, dto.status, dto.cancelReason);
      }
      return [];
    });
    await this.cancelPayosLinks(payosCodes);
    return this.findOne(user, id);
  }

  /** `DELETE /orders/:id`: cancels (orders are never deleted). */
  async cancel(user: User, id: string): Promise<{ success: true }> {
    requireRegistered(user, GUEST_MESSAGE);
    await this.loadAccessible(user, id);
    const payosCodes = await this.stockTransaction(async (manager) => {
      const order = await this.lockOrder(manager, id);
      if (
        order.status !== OrderStatus.PENDING &&
        order.status !== OrderStatus.CONFIRMED
      ) {
        apiBadRequest(
          'Chỉ hủy được đơn hàng đang chờ xác nhận hoặc đã xác nhận',
        );
      }
      if (!isAdmin(user) && order.paymentStatus === OrderPaymentStatus.PAID) {
        apiBadRequest(
          'Đơn hàng đã thanh toán, vui lòng liên hệ cửa hàng để hủy và hoàn tiền',
        );
      }
      return this.cancelLocked(
        manager,
        order,
        isAdmin(user) ? 'Cửa hàng hủy đơn' : 'Khách hàng hủy đơn',
      );
    });
    await this.cancelPayosLinks(payosCodes);
    return { success: true };
  }

  async addItem(
    user: User,
    id: string,
    dto: AddOrderItemDto,
  ): Promise<OrderItemView> {
    requireRegistered(user, GUEST_MESSAGE);
    await this.loadAccessible(user, id);
    const itemId = await this.stockTransaction(async (manager) => {
      const order = await this.lockOrder(manager, id);
      this.assertEditable(order);
      const items = await manager.find(OrderItem, { where: { orderId: id } });
      const variantId = dto.variantId ?? null;
      const [line] = await this.lines.resolve(manager, [
        { productId: dto.productId, variantId, quantity: dto.quantity },
      ]);
      await this.lines.reserve(manager, [line]);

      // The same product again adds to its line, at the line's price.
      let item = items.find(
        (i) => i.productId === line.productId && i.variantId === variantId,
      );
      if (item) {
        item.quantity += dto.quantity;
        if (item.quantity > MAX_ORDER_ITEM_QUANTITY) {
          apiBadRequest(
            `Tối đa ${MAX_ORDER_ITEM_QUANTITY} sản phẩm cho mỗi dòng hàng`,
          );
        }
        item.lineTotal = roundMoney(item.unitPrice * item.quantity);
        await manager.save(item);
      } else {
        if (items.length >= MAX_ORDER_LINES) {
          apiBadRequest(`Mỗi đơn hàng tối đa ${MAX_ORDER_LINES} dòng hàng`);
        }
        item = await manager.save(
          manager.create(OrderItem, {
            ...line,
            orderId: id,
            lineTotal: roundMoney(line.unitPrice * line.quantity),
          }),
        );
        items.push(item);
      }
      await this.recalculate(manager, order, items);
      return item.id;
    });
    return this.itemView(id, itemId);
  }

  async updateItem(
    user: User,
    id: string,
    itemId: string,
    dto: UpdateOrderItemDto,
  ): Promise<OrderItemView> {
    requireRegistered(user, GUEST_MESSAGE);
    await this.loadAccessible(user, id);
    await this.stockTransaction(async (manager) => {
      const order = await this.lockOrder(manager, id);
      this.assertEditable(order);
      const items = await manager.find(OrderItem, { where: { orderId: id } });
      const item = items.find((i) => i.id === itemId);
      if (!item) apiNotFound('Không tìm thấy dòng hàng trong đơn');

      const delta = dto.quantity - item.quantity;
      if (delta > 0) {
        if (!item.productId) apiBadRequest('Sản phẩm này không còn được bán');
        // Still for sale? (resolve throws if not); the line keeps its price.
        await this.lines.resolve(manager, [
          {
            productId: item.productId,
            variantId: item.variantId,
            quantity: delta,
          },
        ]);
        await this.lines.reserve(manager, [
          {
            productId: item.productId,
            variantId: item.variantId,
            quantity: delta,
            productName: item.productName,
          },
        ]);
      } else if (delta < 0) {
        await this.lines.release(manager, [{ ...item, quantity: -delta }]);
      }
      item.quantity = dto.quantity;
      item.lineTotal = roundMoney(item.unitPrice * item.quantity);
      await manager.save(item);
      await this.recalculate(manager, order, items);
    });
    return this.itemView(id, itemId);
  }

  async removeItem(
    user: User,
    id: string,
    itemId: string,
  ): Promise<{ success: true }> {
    requireRegistered(user, GUEST_MESSAGE);
    await this.loadAccessible(user, id);
    await this.stockTransaction(async (manager) => {
      const order = await this.lockOrder(manager, id);
      this.assertEditable(order);
      const items = await manager.find(OrderItem, { where: { orderId: id } });
      const item = items.find((i) => i.id === itemId);
      if (!item) apiNotFound('Không tìm thấy dòng hàng trong đơn');
      if (items.length === 1) {
        apiBadRequest(
          'Đơn hàng phải còn ít nhất 1 sản phẩm; hãy hủy đơn nếu không muốn mua nữa',
        );
      }
      await this.lines.release(manager, [item]);
      await manager.delete(OrderItem, { id: item.id });
      await this.recalculate(
        manager,
        order,
        items.filter((i) => i.id !== item.id),
      );
    });
    return { success: true };
  }

  /** Replaces the order's coupon (if any) with `code`. */
  async applyCoupon(user: User, id: string, code: string): Promise<OrderView> {
    requireRegistered(user, GUEST_MESSAGE);
    await this.loadAccessible(user, id);
    await this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrder(manager, id);
      this.assertEditable(order);
      if (!order.userId) apiBadRequest('Đơn hàng không còn gắn với tài khoản');
      await this.releaseCoupon(manager, order);

      const coupon = await this.lockCoupon(manager, null, code);
      if (!coupon) apiBadRequest('Mã giảm giá không tồn tại');
      await this.redeemableDiscount(
        manager,
        coupon,
        order.userId,
        order.subtotal,
      );
      await manager.increment(Coupon, { id: coupon.id }, 'usedCount', 1);
      order.couponId = coupon.id;
      order.couponCode = coupon.code;
      const items = await manager.find(OrderItem, { where: { orderId: id } });
      await this.recalculate(manager, order, items);
      await manager.save(
        manager.create(CouponUsage, {
          couponId: coupon.id,
          userId: order.userId,
          orderId: order.id,
          discountAmount: order.discountAmount,
        }),
      );
    });
    return this.findOne(user, id);
  }

  async removeCoupon(user: User, id: string): Promise<OrderView> {
    requireRegistered(user, GUEST_MESSAGE);
    await this.loadAccessible(user, id);
    await this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrder(manager, id);
      this.assertEditable(order);
      if (!order.couponId && !order.couponCode) return;
      await this.releaseCoupon(manager, order);
      const items = await manager.find(OrderItem, { where: { orderId: id } });
      await this.recalculate(manager, order, items);
    });
    return this.findOne(user, id);
  }

  /**
   * Cancels pending orders whose payment window has passed and releases
   * their stock. Run by `OrderExpiryService`; safe to run concurrently.
   */
  async expireDue(now = new Date(), batchSize = 100): Promise<number> {
    const due = await this.orderRepository.find({
      where: {
        status: OrderStatus.PENDING,
        paymentStatus: In([
          OrderPaymentStatus.UNPAID,
          OrderPaymentStatus.PENDING,
        ]),
        expiresAt: LessThan(now),
      },
      select: { id: true },
      order: { expiresAt: 'ASC' },
      take: batchSize,
    });
    let expired = 0;
    for (const { id } of due) {
      const payosCodes = await this.stockTransaction(async (manager) => {
        const order = await this.lockOrder(manager, id);
        const stillDue =
          order.status === OrderStatus.PENDING &&
          order.paymentStatus !== OrderPaymentStatus.PAID &&
          order.expiresAt !== null &&
          order.expiresAt < now;
        if (!stillDue) return null;
        return this.cancelLocked(manager, order, EXPIRED_REASON, true);
      });
      if (payosCodes) {
        expired++;
        await this.cancelPayosLinks(payosCodes);
      }
    }
    if (expired) this.logger.info({ msg: 'order.expired', count: expired });
    return expired;
  }

  /**
   * A transaction that may move stock. Cached catalog reads show stock, so
   * they are dropped once it has committed.
   */
  private async stockTransaction<T>(
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const result = await this.dataSource.transaction(work);
    await this.cache.invalidate(CATALOG_CACHE);
    return result;
  }

  // --- helpers: placing ---

  private async shippingAddress(
    userId: string,
    addressId?: string,
  ): Promise<AddressView> {
    if (addressId) return this.addressService.findOne(userId, addressId);
    const addresses = await this.addressService.list(userId);
    const address = addresses.find((a) => a.isDefault) ?? addresses[0];
    if (!address) {
      apiBadRequest('Vui lòng thêm địa chỉ giao hàng trước khi đặt hàng');
    }
    return address;
  }

  private shippingFields(address: AddressView, email: string | null) {
    return {
      customerName: address.fullName,
      customerPhone: address.phone,
      customerEmail: email,
      shippingAddress: formatAddress(address),
      shippingProvinceCode: address.provinceCode,
      shippingWardCode: address.wardCode,
    };
  }

  /** Locks the coupon row so its usage limit cannot be overshot. */
  private async lockCoupon(
    manager: EntityManager,
    couponId: string | null,
    code: string | null,
  ): Promise<Coupon | null> {
    if (!couponId && !code) return null;
    const qb = manager
      .createQueryBuilder(Coupon, 'coupon')
      .setLock('pessimistic_write');
    const coupon = couponId
      ? await qb.where('coupon.id = :couponId', { couponId }).getOne()
      : await qb
          .where('coupon.code = :code', {
            code: (code ?? '').trim().toUpperCase(),
          })
          .getOne();
    if (!coupon) {
      apiBadRequest(
        couponId
          ? 'Mã giảm giá trong giỏ không còn tồn tại; hãy gỡ mã rồi đặt lại'
          : 'Mã giảm giá không tồn tại',
      );
    }
    return coupon;
  }

  /** Full coupon rules; throws 400 with the reason when it does not apply. */
  private async redeemableDiscount(
    manager: EntityManager,
    coupon: Coupon,
    userId: string,
    subtotal: number,
  ): Promise<number> {
    const evaluation = await this.couponService.evaluate(
      coupon,
      userId,
      subtotal,
      manager,
    );
    if (!evaluation.valid) {
      apiBadRequest(
        `Mã giảm giá ${coupon.code} không áp dụng được: ${evaluation.message}`,
      );
    }
    return evaluation.discountAmount ?? 0;
  }

  /** e.g. DH261215000042, from a Postgres sequence (no collisions). */
  private async nextOrderNumber(manager: EntityManager, now: Date) {
    const [row] = await manager.query<Array<{ seq: string }>>(
      `SELECT nextval('order_number_seq') AS seq`,
    );
    return `DH${orderDatePrefix(now)}${row.seq.padStart(6, '0')}`;
  }

  // --- helpers: changing ---

  private async lockOrder(manager: EntityManager, id: string): Promise<Order> {
    const order = await manager
      .createQueryBuilder(Order, 'o')
      .setLock('pessimistic_write')
      .where('o.id = :id', { id })
      .getOne();
    if (!order) apiNotFound('Không tìm thấy đơn hàng');
    return order;
  }

  /** Items, prices and the coupon change only before any payment starts. */
  private assertEditable(order: Order) {
    if (order.status !== OrderStatus.PENDING) {
      apiBadRequest('Chỉ sửa được đơn hàng đang chờ xác nhận');
    }
    if (
      order.paymentStatus !== OrderPaymentStatus.UNPAID ||
      order.paymentMethod !== null
    ) {
      apiBadRequest(
        'Đơn hàng đã chọn phương thức thanh toán, không thể sửa sản phẩm hoặc mã giảm giá',
      );
    }
  }

  /**
   * Recomputes the totals after the lines or coupon changed. A coupon kept
   * through an edit only has to still meet its minimum order: it was already
   * redeemed, so its dates and limits are not checked again.
   */
  private async recalculate(
    manager: EntityManager,
    order: Order,
    items: OrderItem[],
  ) {
    const subtotal = roundMoney(
      items.reduce((sum, item) => sum + item.lineTotal, 0),
    );
    let discountAmount = 0;
    if (order.couponId) {
      const coupon = await manager.findOne(Coupon, {
        where: { id: order.couponId },
        withDeleted: true,
      });
      if (coupon) {
        if (subtotal < coupon.minOrderAmount) {
          apiBadRequest(
            `Đơn hàng cần tối thiểu ${formatVnd(
              coupon.minOrderAmount,
            )} để giữ mã ${coupon.code}; hãy gỡ mã trước khi giảm số lượng`,
          );
        }
        discountAmount = couponDiscount(coupon, subtotal);
        await manager.update(
          CouponUsage,
          { orderId: order.id },
          { discountAmount },
        );
      }
    }
    const shippingFee = this.shipping.fee(subtotal - discountAmount);
    Object.assign(order, {
      subtotal,
      discountAmount,
      shippingFee,
      totalAmount: roundMoney(subtotal - discountAmount + shippingFee),
    });
    await manager.save(order);
  }

  private async releaseCoupon(manager: EntityManager, order: Order) {
    if (order.couponId) {
      const removed = await manager.delete(CouponUsage, { orderId: order.id });
      if (removed.affected) {
        await manager
          .createQueryBuilder()
          .update(Coupon)
          .set({ usedCount: () => 'GREATEST(used_count - 1, 0)' })
          .where('id = :id', { id: order.couponId })
          .execute();
      }
    }
    order.couponId = null;
    order.couponCode = null;
  }

  private async changeStatus(
    manager: EntityManager,
    order: Order,
    next: OrderStatus,
    cancelReason?: string | null,
  ): Promise<number[]> {
    if (!ORDER_TRANSITIONS[order.status].includes(next)) {
      apiBadRequest(
        `Không thể chuyển đơn hàng từ "${order.status}" sang "${next}"`,
      );
    }
    const now = new Date();
    if (next === OrderStatus.CANCELLED) {
      return this.cancelLocked(
        manager,
        order,
        cancelReason ?? 'Cửa hàng hủy đơn',
      );
    }
    if (
      next === OrderStatus.CONFIRMED &&
      order.paymentMethod !== PaymentMethod.COD &&
      order.paymentStatus !== OrderPaymentStatus.PAID
    ) {
      apiBadRequest(
        'Chỉ xác nhận được đơn thanh toán khi nhận hàng (COD) hoặc đã thanh toán',
      );
    }
    order.status = next;
    if (next === OrderStatus.CONFIRMED) {
      order.confirmedAt = now;
      order.expiresAt = null;
    }
    if (next === OrderStatus.SHIPPING) order.shippedAt = now;
    if (next === OrderStatus.DELIVERED) {
      order.deliveredAt = now;
      await this.collectCod(manager, order, now);
    }
    await manager.save(order);
    return [];
  }

  /** Delivering a COD order means the cash was collected. */
  private async collectCod(manager: EntityManager, order: Order, now: Date) {
    if (order.paymentMethod !== PaymentMethod.COD) return;
    if (order.paymentStatus === OrderPaymentStatus.PAID) return;
    await manager.update(
      Payment,
      {
        orderId: order.id,
        paymentMethod: PaymentMethod.COD,
        status: PaymentStatus.PENDING,
      },
      { status: PaymentStatus.COMPLETED, paidAt: now },
    );
    order.paymentStatus = OrderPaymentStatus.PAID;
  }

  /**
   * Releases stock and the coupon redemption, closes pending payments and
   * marks the order cancelled. Returns the payOS order codes whose links
   * must be cancelled once the transaction has committed.
   */
  private async cancelLocked(
    manager: EntityManager,
    order: Order,
    reason: string,
    expired = false,
  ): Promise<number[]> {
    const items = await manager.find(OrderItem, {
      where: { orderId: order.id },
    });
    await this.lines.release(manager, items);
    // Keep the code on the order for the record; only the redemption goes.
    const { couponId, couponCode } = order;
    await this.releaseCoupon(manager, order);
    Object.assign(order, {
      couponId,
      couponCode,
      status: OrderStatus.CANCELLED,
      cancelledAt: new Date(),
      cancelReason: reason,
      expiresAt: null,
    });
    const pending = await manager.find(Payment, {
      where: { orderId: order.id, status: PaymentStatus.PENDING },
    });
    const now = new Date();
    for (const payment of pending) {
      payment.status = expired
        ? PaymentStatus.EXPIRED
        : PaymentStatus.CANCELLED;
      payment.cancelledAt = now;
    }
    if (pending.length) await manager.save(pending);
    if (order.paymentStatus === OrderPaymentStatus.PENDING) {
      order.paymentStatus = OrderPaymentStatus.UNPAID;
    }
    await manager.save(order);
    this.logger.info({ msg: 'order.cancelled', orderId: order.id, reason });
    // A payment without a link yet is handled by PaymentService once
    // payOS answers: it finds the payment closed and cancels the link.
    return pending
      .filter((payment) => payment.paymentLinkId)
      .map((payment) => payment.payosOrderCode)
      .filter((code): code is number => code !== null);
  }

  private async cancelPayosLinks(orderCodes: number[]) {
    for (const code of orderCodes) {
      await this.payos.cancelLink(code, 'Đơn hàng đã bị hủy');
    }
  }

  // --- helpers: reading ---

  /** 404 unless the user owns the order or is an admin. */
  private async loadAccessible(
    user: User,
    id: string,
    withUser = false,
  ): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { id },
      relations: { items: true, user: withUser },
      order: { items: { createdAt: 'ASC', id: 'ASC' } },
    });
    if (!order || (!isAdmin(user) && order.userId !== user.id)) {
      apiNotFound('Không tìm thấy đơn hàng');
    }
    return order;
  }

  private async itemView(orderId: string, itemId: string) {
    const item = await this.dataSource.manager.findOneOrFail(OrderItem, {
      where: { id: itemId, orderId },
    });
    return this.toItemView(item);
  }

  private toItemView(item: OrderItem): OrderItemView {
    return {
      id: item.id,
      orderId: item.orderId,
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      variantName: item.variantName,
      sku: item.sku,
      imageUrl: this.storage.publicUrl(item.imageKey),
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    };
  }

  private toSummary(order: Order): OrderSummaryView {
    const first = order.items?.[0] ? this.toItemView(order.items[0]) : null;
    return {
      ...this.summaryFields(order),
      previewItem: first
        ? {
            productName: first.productName,
            variantName: first.variantName,
            imageUrl: first.imageUrl,
          }
        : null,
    };
  }

  private summaryFields(order: Order): Omit<OrderSummaryView, 'previewItem'> {
    const items = order.items ?? [];
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      totalAmount: order.totalAmount,
      itemCount: items.length,
      totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
      createdAt: order.createdAt,
    };
  }

  private toView(order: Order): OrderView {
    return {
      ...this.summaryFields(order),
      userId: order.userId,
      items: (order.items ?? []).map((item) => this.toItemView(item)),
      subtotal: order.subtotal,
      discountAmount: order.discountAmount,
      couponCode: order.couponCode,
      shippingFee: order.shippingFee,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerEmail: order.customerEmail,
      shippingAddress: order.shippingAddress,
      shippingProvinceCode: order.shippingProvinceCode,
      shippingWardCode: order.shippingWardCode,
      customerNote: order.customerNote,
      expiresAt: order.expiresAt,
      confirmedAt: order.confirmedAt,
      shippedAt: order.shippedAt,
      deliveredAt: order.deliveredAt,
      cancelledAt: order.cancelledAt,
      cancelReason: order.cancelReason,
      updatedAt: order.updatedAt,
    };
  }
}
