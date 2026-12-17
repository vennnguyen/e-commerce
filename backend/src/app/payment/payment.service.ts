import { ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import { Order } from 'src/app/order/entities/order.entity';
import { roundMoney } from 'src/app/order/order-lines.service';
import {
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethod,
} from 'src/app/order/order.constants';
import { PayosClient } from 'src/app/payos/payos.client';
import type { User } from 'src/app/user/entities/user.entity';
import { apiBadRequest, apiNotFound } from 'src/shared/helpers/api-i18n';
import {
  isAdmin,
  requireRegistered,
} from 'src/shared/helpers/require-registered';
import { DataSource, EntityManager, Not, Repository } from 'typeorm';
import {
  CreatePaymentDto,
  PaymentPageQueryDto,
  UpdatePaymentStatusDto,
} from './dto/payment.dto';
import { Payment, PaymentStatus } from './entities/payment.entity';

export interface PaymentView {
  id: string;
  orderId: string;
  userId: string | null;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  payosOrderCode: number | null;
  paymentLinkId: string | null;
  checkoutUrl: string | null;
  qrCode: string | null;
  expiresAt: Date | null;
  transactionId: string | null;
  note: string | null;
  paidAt: Date | null;
  cancelledAt: Date | null;
  refundedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentOrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  paymentMethod: PaymentMethod | null;
  totalAmount: number;
}

export interface PaymentDetailedView extends PaymentView {
  order: PaymentOrderSummary & {
    customerName: string;
    customerPhone: string;
    customerEmail: string | null;
    shippingAddress: string;
    createdAt: Date;
  };
  user: { id: string; name: string; email: string } | null;
  /** Admins only: the last verified PayOS webhook payload. */
  providerData?: Record<string, unknown> | null;
}

export interface PaymentResultView {
  success: boolean;
  paymentId: string;
  orderId: string;
  orderNumber: string;
  status: PaymentStatus;
  paymentStatus: OrderPaymentStatus;
  message: string;
}

/** Methods with a working flow; the others exist in the enum for the spec. */
const SUPPORTED_METHODS: readonly PaymentMethod[] = [
  PaymentMethod.COD,
  PaymentMethod.BANK_TRANSFER,
];
const GUEST_MESSAGE = 'Vui lòng đăng ký hoặc đăng nhập để thanh toán';
/** A reused PayOS link must stay payable at least this long. */
const LINK_REUSE_MARGIN_MS = 60_000;
/** payOS rejects links that expire sooner than this. */
const MIN_LINK_LIFETIME_MS = 5 * 60_000;

interface PaidEvidence {
  amount: number;
  transactionId: string | null;
  providerData?: Record<string, unknown> | null;
  note?: string | null;
}

/**
 * Payment attempts for orders: cash on delivery, or bank transfer through
 * a payOS link. The order's `paymentStatus` follows its payments:
 * unpaid → pending (a link is open) → paid → refunded.
 */
@Injectable()
export class PaymentService {
  private readonly paymentTimeoutMs: number;
  private readonly returnUrl: string;
  private readonly cancelUrl: string;

  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    private readonly dataSource: DataSource,
    private readonly payos: PayosClient,
    private readonly logger: PinoLogger,
    config: ConfigService,
  ) {
    this.logger.setContext(PaymentService.name);
    this.paymentTimeoutMs =
      Number(config.get('ORDER_PAYMENT_TIMEOUT_MINUTES') ?? 30) * 60_000;
    const clientUrl = (config.get<string>('CLIENT_URL') ?? '').replace(
      /\/+$/,
      '',
    );
    const resultUrl = `${clientUrl}/payment/result`;
    this.returnUrl =
      config.get<string>('PAYOS_RETURN_URL')?.trim() || resultUrl;
    this.cancelUrl =
      config.get<string>('PAYOS_CANCEL_URL')?.trim() || resultUrl;
  }

  // --- customers ---

  /**
   * Chooses how an order is paid. COD needs nothing more; bank transfer
   * opens a payOS link that expires with the order. Choosing again
   * replaces the pending attempt (the same open link is returned as is).
   */
  async create(user: User, dto: CreatePaymentDto): Promise<PaymentView> {
    requireRegistered(user, GUEST_MESSAGE);
    if (!SUPPORTED_METHODS.includes(dto.paymentMethod)) {
      apiBadRequest('Phương thức thanh toán chưa được hỗ trợ');
    }
    if (dto.paymentMethod === PaymentMethod.BANK_TRANSFER) {
      this.payos.assertConfigured();
    }
    await this.loadOrderFor(user, dto.orderId);

    type Prepared =
      | { kind: 'done'; payment: Payment; payosCodes: number[] }
      | { kind: 'link'; payment: Payment; order: Order };
    const prepared = await this.dataSource.transaction<Prepared>(
      async (manager) => {
        const order = await this.lockOrder(manager, dto.orderId);
        this.assertPayable(order, dto.amount);
        const pending = await manager.find(Payment, {
          where: { orderId: order.id, status: PaymentStatus.PENDING },
          order: { createdAt: 'DESC' },
        });
        const reusable = pending.find((payment) =>
          this.isReusable(payment, dto.paymentMethod, order.totalAmount),
        );
        if (reusable)
          return { kind: 'done', payment: reusable, payosCodes: [] };

        if (dto.paymentMethod === PaymentMethod.COD) {
          const payosCodes = await this.closePending(manager, pending);
          const payment = await manager.save(
            manager.create(Payment, {
              orderId: order.id,
              userId: order.userId,
              paymentMethod: PaymentMethod.COD,
              status: PaymentStatus.PENDING,
              amount: order.totalAmount,
              note: dto.note ?? null,
            }),
          );
          // COD orders wait for the shop to confirm instead of expiring.
          order.paymentMethod = PaymentMethod.COD;
          order.paymentStatus = OrderPaymentStatus.UNPAID;
          order.expiresAt = null;
          await manager.save(order);
          return { kind: 'done', payment, payosCodes };
        }

        if (Math.round(order.totalAmount) < 1) {
          apiBadRequest('Đơn hàng không có số tiền cần chuyển khoản');
        }
        const [row] = await manager.query<{ code: string }[]>(
          `SELECT nextval('payos_order_code_seq')::text AS code`,
        );
        const payment = await manager.save(
          manager.create(Payment, {
            orderId: order.id,
            userId: order.userId,
            paymentMethod: PaymentMethod.BANK_TRANSFER,
            status: PaymentStatus.PENDING,
            amount: order.totalAmount,
            payosOrderCode: Number(row.code),
            expiresAt: this.linkExpiry(order),
            note: dto.note ?? null,
          }),
        );
        return { kind: 'link', payment, order };
      },
    );

    if (prepared.kind === 'done') {
      await this.cancelPayosLinks(prepared.payosCodes);
      return this.toView(prepared.payment);
    }
    return this.openPayosLink(prepared.payment, prepared.order);
  }

  async page(user: User, query: PaymentPageQueryDto) {
    requireRegistered(user, GUEST_MESSAGE);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const qb = this.paymentRepository
      .createQueryBuilder('p')
      .leftJoin('p.order', 'o')
      .addSelect(['o.id', 'o.orderNumber'])
      .orderBy('p.createdAt', 'DESC')
      .addOrderBy('p.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);
    if (!isAdmin(user)) qb.andWhere('p.userId = :userId', { userId: user.id });
    if (query.status)
      qb.andWhere('p.status = :status', { status: query.status });
    if (query.paymentMethod) {
      qb.andWhere('p.paymentMethod = :method', { method: query.paymentMethod });
    }
    if (query.orderId) {
      qb.andWhere('p.orderId = :orderId', { orderId: query.orderId });
    }
    const [rows, total] = await qb.getManyAndCount();
    return {
      data: rows.map((payment) => ({
        ...this.toView(payment),
        orderNumber: payment.order?.orderNumber ?? null,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * A pending PayOS payment is checked with payOS first, so the result is
   * right even when the webhook has not arrived (or is not set up).
   */
  async status(user: User, id: string): Promise<PaymentView> {
    requireRegistered(user, GUEST_MESSAGE);
    const payment = await this.loadAccessible(user, id);
    return this.toView(await this.syncFromPayos(payment));
  }

  async detailed(user: User, id: string): Promise<PaymentDetailedView> {
    requireRegistered(user, GUEST_MESSAGE);
    await this.loadAccessible(user, id);
    const payment = await this.paymentRepository.findOneOrFail({
      where: { id },
      relations: { order: true, user: true },
    });
    const { order } = payment;
    return {
      ...this.toView(payment),
      order: {
        ...this.orderSummary(order),
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerEmail: order.customerEmail,
        shippingAddress: order.shippingAddress,
        createdAt: order.createdAt,
      },
      user: payment.user
        ? {
            id: payment.user.id,
            name: payment.user.name,
            email: payment.user.email,
          }
        : null,
      ...(isAdmin(user) ? { providerData: payment.providerData } : {}),
    };
  }

  /** Where payOS sends the buyer back: `?code&id&cancel&status&orderCode`. */
  async payosReturn(
    user: User,
    orderCode: string | undefined,
  ): Promise<PaymentResultView> {
    requireRegistered(user, GUEST_MESSAGE);
    const code = Number(orderCode);
    if (!orderCode || !Number.isSafeInteger(code) || code <= 0) {
      apiBadRequest('orderCode không hợp lệ');
    }
    const found = await this.paymentRepository.findOne({
      where: { payosOrderCode: code },
    });
    if (!found || (!isAdmin(user) && found.userId !== user.id)) {
      apiNotFound('Không tìm thấy thanh toán');
    }
    const payment = await this.syncFromPayos(found);
    const order = await this.dataSource.manager.findOneByOrFail(Order, {
      id: payment.orderId,
    });
    const messages: Record<PaymentStatus, string> = {
      [PaymentStatus.COMPLETED]: 'Thanh toán thành công',
      [PaymentStatus.PENDING]: 'Đang chờ thanh toán',
      [PaymentStatus.CANCELLED]: 'Thanh toán đã bị hủy',
      [PaymentStatus.EXPIRED]: 'Liên kết thanh toán đã hết hạn',
      [PaymentStatus.FAILED]: 'Thanh toán thất bại',
      [PaymentStatus.REFUNDED]: 'Thanh toán đã được hoàn tiền',
    };
    return {
      success: payment.status === PaymentStatus.COMPLETED,
      paymentId: payment.id,
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: payment.status,
      paymentStatus: order.paymentStatus,
      message: messages[payment.status],
    };
  }

  // --- payOS webhook ---

  /**
   * Verified by signature. Unknown order codes answer 200 too: payOS sends
   * a sample payload when the webhook URL is registered.
   */
  async payosWebhook(
    body: Record<string, unknown>,
  ): Promise<{ success: true; message: string }> {
    const data = body?.data as Record<string, unknown> | undefined;
    if (!this.payos.verifyWebhook(data, body?.signature)) {
      this.logger.warn({ msg: 'payos.webhook.bad_signature' });
      apiBadRequest('Chữ ký webhook không hợp lệ');
    }
    const orderCode = Number(data.orderCode);
    const payment = Number.isSafeInteger(orderCode)
      ? await this.paymentRepository.findOne({
          where: { payosOrderCode: orderCode },
        })
      : null;
    if (!payment) {
      this.logger.info({ msg: 'payos.webhook.unknown', orderCode });
      return { success: true, message: 'Không có thanh toán tương ứng' };
    }
    if (body.code !== '00' || data.code !== '00') {
      this.logger.warn({
        msg: 'payos.webhook.not_success',
        paymentId: payment.id,
        code: data.code,
        desc: data.desc,
      });
      return { success: true, message: 'Đã ghi nhận' };
    }
    await this.markPaid(payment.id, {
      amount: Number(data.amount),
      transactionId: typeof data.reference === 'string' ? data.reference : null,
      providerData: data,
    });
    return { success: true, message: 'Đã ghi nhận' };
  }

  // --- admins ---

  /** Records money received outside the automatic flows. */
  async markCompleted(id: string, dto: UpdatePaymentStatusDto) {
    const payment = await this.findById(id);
    if (payment.status === PaymentStatus.COMPLETED) {
      apiBadRequest('Thanh toán đã hoàn tất');
    }
    if (payment.status === PaymentStatus.REFUNDED) {
      apiBadRequest('Thanh toán đã được hoàn tiền');
    }
    const { order, payosCodes } = await this.dataSource.transaction(
      async (manager) => {
        const order = await this.lockOrder(manager, payment.orderId);
        const locked = await this.lockPayment(manager, id);
        if (locked.status === PaymentStatus.COMPLETED) {
          apiBadRequest('Thanh toán đã hoàn tất');
        }
        if (order.paymentStatus === OrderPaymentStatus.PAID) {
          apiBadRequest('Đơn hàng đã được thanh toán bằng giao dịch khác');
        }
        const payosCodes = await this.completeLocked(manager, order, locked, {
          amount: locked.amount,
          transactionId: dto.transactionId ?? locked.transactionId,
          note: dto.note,
        });
        return { order, payosCodes };
      },
    );
    await this.cancelPayosLinks(payosCodes);
    return this.withOrder(await this.findById(id), order);
  }

  async markRefunded(id: string, dto: UpdatePaymentStatusDto) {
    const payment = await this.findById(id);
    const order = await this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrder(manager, payment.orderId);
      const locked = await this.lockPayment(manager, id);
      if (locked.status !== PaymentStatus.COMPLETED) {
        apiBadRequest('Chỉ hoàn tiền được thanh toán đã hoàn tất');
      }
      if (
        order.status !== OrderStatus.CANCELLED &&
        order.status !== OrderStatus.DELIVERED
      ) {
        apiBadRequest('Chỉ hoàn tiền cho đơn hàng đã hủy hoặc đã giao');
      }
      locked.status = PaymentStatus.REFUNDED;
      locked.refundedAt = new Date();
      if (dto.transactionId) locked.transactionId = dto.transactionId;
      if (dto.note !== undefined) locked.note = dto.note;
      await manager.save(locked);
      order.paymentStatus = OrderPaymentStatus.REFUNDED;
      await manager.save(order);
      return order;
    });
    this.logger.info({ msg: 'payment.refunded', paymentId: id });
    return this.withOrder(await this.findById(id), order);
  }

  // --- helpers: flows ---

  private async openPayosLink(
    payment: Payment,
    order: Order,
  ): Promise<PaymentView> {
    const orderCode = payment.payosOrderCode as number;
    let link: Awaited<ReturnType<PayosClient['createLink']>>;
    try {
      link = await this.payos.createLink({
        orderCode,
        amount: Math.round(payment.amount),
        // Unlinked bank accounts allow 9 characters.
        description: `DH${String(orderCode).slice(-7)}`,
        returnUrl: this.returnUrl,
        cancelUrl: this.cancelUrl,
        expiresAt: payment.expiresAt as Date,
        buyerName: order.customerName,
        buyerPhone: order.customerPhone,
        buyerEmail: order.customerEmail ?? undefined,
      });
    } catch (error) {
      await this.paymentRepository.update(
        { id: payment.id, status: PaymentStatus.PENDING },
        { status: PaymentStatus.FAILED },
      );
      throw error;
    }

    const payosCodes = await this.dataSource.transaction(async (manager) => {
      const current = await this.lockOrder(manager, order.id);
      const locked = await this.lockPayment(manager, payment.id);
      // The order may have been cancelled or edited while payOS answered.
      const stale =
        locked.status !== PaymentStatus.PENDING ||
        current.status !== OrderStatus.PENDING ||
        current.paymentStatus === OrderPaymentStatus.PAID ||
        roundMoney(current.totalAmount) !== roundMoney(locked.amount);
      if (stale) {
        if (locked.status === PaymentStatus.PENDING) {
          locked.status = PaymentStatus.FAILED;
          await manager.save(locked);
        }
        return null;
      }
      Object.assign(locked, {
        paymentLinkId: link.paymentLinkId,
        checkoutUrl: link.checkoutUrl,
        qrCode: link.qrCode,
      });
      await manager.save(locked);
      const others = await manager.find(Payment, {
        where: {
          orderId: current.id,
          status: PaymentStatus.PENDING,
          id: Not(locked.id),
        },
      });
      const closed = await this.closePending(manager, others);
      current.paymentMethod = PaymentMethod.BANK_TRANSFER;
      current.paymentStatus = OrderPaymentStatus.PENDING;
      current.expiresAt = locked.expiresAt;
      await manager.save(current);
      return closed;
    });

    if (payosCodes === null) {
      await this.payos.cancelLink(orderCode, 'Đơn hàng đã thay đổi');
      throw new ConflictException(
        'Đơn hàng vừa thay đổi, vui lòng thử thanh toán lại',
      );
    }
    await this.cancelPayosLinks(payosCodes);
    this.logger.info({
      msg: 'payment.payos.link_created',
      paymentId: payment.id,
      orderCode,
    });
    return this.toView(await this.findById(payment.id));
  }

  /** Asks payOS about a pending link and applies what it reports. */
  private async syncFromPayos(payment: Payment): Promise<Payment> {
    if (
      payment.status !== PaymentStatus.PENDING ||
      payment.paymentMethod !== PaymentMethod.BANK_TRANSFER ||
      payment.payosOrderCode === null ||
      !payment.paymentLinkId ||
      !this.payos.configured
    ) {
      return payment;
    }
    const info = await this.payos.getLink(payment.payosOrderCode);
    if (info.status === 'PAID') {
      await this.markPaid(payment.id, {
        amount: info.amountPaid,
        transactionId: info.reference,
      });
    } else if (info.status === 'CANCELLED' || info.status === 'EXPIRED') {
      await this.markClosed(
        payment.id,
        info.status === 'CANCELLED'
          ? PaymentStatus.CANCELLED
          : PaymentStatus.EXPIRED,
      );
    }
    return this.findById(payment.id);
  }

  /** Idempotent: a payment already completed is left as it is. */
  private async markPaid(paymentId: string, evidence: PaidEvidence) {
    const payment = await this.findById(paymentId);
    const payosCodes = await this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrder(manager, payment.orderId);
      const locked = await this.lockPayment(manager, paymentId);
      if (
        locked.status === PaymentStatus.COMPLETED ||
        locked.status === PaymentStatus.REFUNDED
      ) {
        return [];
      }
      if (roundMoney(evidence.amount) < roundMoney(locked.amount)) {
        this.logger.warn({
          msg: 'payment.underpaid',
          paymentId,
          expected: locked.amount,
          received: evidence.amount,
        });
        return [];
      }
      return this.completeLocked(manager, order, locked, evidence);
    });
    await this.cancelPayosLinks(payosCodes);
  }

  private async completeLocked(
    manager: EntityManager,
    order: Order,
    payment: Payment,
    evidence: PaidEvidence,
  ): Promise<number[]> {
    const now = new Date();
    Object.assign(payment, {
      status: PaymentStatus.COMPLETED,
      paidAt: now,
      transactionId: evidence.transactionId ?? payment.transactionId,
      ...(evidence.providerData !== undefined
        ? { providerData: evidence.providerData }
        : {}),
      ...(evidence.note !== undefined ? { note: evidence.note } : {}),
    });
    await manager.save(payment);
    // Another attempt (say COD chosen after this link was opened) is moot.
    const others = await manager.find(Payment, {
      where: {
        orderId: order.id,
        status: PaymentStatus.PENDING,
        id: Not(payment.id),
      },
    });
    const payosCodes = await this.closePending(manager, others);
    order.paymentStatus = OrderPaymentStatus.PAID;
    order.paymentMethod = payment.paymentMethod;
    if (order.status === OrderStatus.PENDING) order.expiresAt = null;
    await manager.save(order);
    if (order.status === OrderStatus.CANCELLED) {
      // Money arrived for a cancelled order: an admin has to refund it.
      this.logger.warn({
        msg: 'payment.paid_after_cancel',
        paymentId: payment.id,
        orderId: order.id,
      });
    }
    this.logger.info({ msg: 'payment.completed', paymentId: payment.id });
    // The caller cancels these links once the transaction has committed.
    return payosCodes;
  }

  /** payOS reports the link cancelled or expired. */
  private async markClosed(paymentId: string, status: PaymentStatus) {
    const payment = await this.findById(paymentId);
    await this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrder(manager, payment.orderId);
      const locked = await this.lockPayment(manager, paymentId);
      if (locked.status !== PaymentStatus.PENDING) return;
      locked.status = status;
      locked.cancelledAt = new Date();
      await manager.save(locked);
      const stillPending = await manager.count(Payment, {
        where: { orderId: order.id, status: PaymentStatus.PENDING },
      });
      if (!stillPending && order.paymentStatus === OrderPaymentStatus.PENDING) {
        // Back to "no method chosen": the customer can pick again or edit.
        order.paymentStatus = OrderPaymentStatus.UNPAID;
        order.paymentMethod = null;
        await manager.save(order);
      }
    });
  }

  /** Marks the given pending attempts cancelled; returns their payOS codes. */
  private async closePending(
    manager: EntityManager,
    payments: Payment[],
  ): Promise<number[]> {
    if (!payments.length) return [];
    const now = new Date();
    for (const payment of payments) {
      payment.status = PaymentStatus.CANCELLED;
      payment.cancelledAt = now;
    }
    await manager.save(payments);
    return payments
      .filter((payment) => payment.paymentLinkId)
      .map((payment) => payment.payosOrderCode)
      .filter((code): code is number => code !== null);
  }

  private async cancelPayosLinks(orderCodes: number[]) {
    for (const code of orderCodes) {
      await this.payos.cancelLink(
        code,
        'Khách hàng đổi phương thức thanh toán',
      );
    }
  }

  private assertPayable(order: Order, amount: number | undefined) {
    if (order.paymentStatus === OrderPaymentStatus.PAID) {
      apiBadRequest('Đơn hàng đã được thanh toán');
    }
    if (order.status !== OrderStatus.PENDING) {
      apiBadRequest('Chỉ thanh toán được đơn hàng đang chờ xác nhận');
    }
    if (
      amount !== undefined &&
      roundMoney(amount) !== roundMoney(order.totalAmount)
    ) {
      apiBadRequest('Số tiền thanh toán không khớp với tổng tiền đơn hàng');
    }
  }

  private isReusable(
    payment: Payment,
    method: PaymentMethod,
    total: number,
  ): boolean {
    if (payment.paymentMethod !== method) return false;
    if (roundMoney(payment.amount) !== roundMoney(total)) return false;
    if (method === PaymentMethod.COD) return true;
    return (
      Boolean(payment.checkoutUrl) &&
      payment.expiresAt !== null &&
      payment.expiresAt.getTime() > Date.now() + LINK_REUSE_MARGIN_MS
    );
  }

  /** The link lives as long as the order's payment window. */
  private linkExpiry(order: Order): Date {
    const now = Date.now();
    const orderExpiry = order.expiresAt?.getTime() ?? 0;
    return new Date(
      orderExpiry > now + MIN_LINK_LIFETIME_MS
        ? orderExpiry
        : now + this.paymentTimeoutMs,
    );
  }

  // --- helpers: loading ---

  /** 404 unless the user owns the order or is an admin. */
  private async loadOrderFor(user: User, orderId: string) {
    const order = await this.dataSource.manager.findOne(Order, {
      where: { id: orderId },
      select: { id: true, userId: true },
    });
    if (!order || (!isAdmin(user) && order.userId !== user.id)) {
      apiNotFound('Không tìm thấy đơn hàng');
    }
  }

  private async loadAccessible(user: User, id: string): Promise<Payment> {
    const payment = await this.paymentRepository.findOne({ where: { id } });
    if (!payment || (!isAdmin(user) && payment.userId !== user.id)) {
      apiNotFound('Không tìm thấy thanh toán');
    }
    return payment;
  }

  private async findById(id: string): Promise<Payment> {
    const payment = await this.paymentRepository.findOne({ where: { id } });
    if (!payment) apiNotFound('Không tìm thấy thanh toán');
    return payment;
  }

  /** Locks are taken order first, then payment, everywhere. */
  private async lockOrder(manager: EntityManager, id: string): Promise<Order> {
    const order = await manager
      .createQueryBuilder(Order, 'o')
      .setLock('pessimistic_write')
      .where('o.id = :id', { id })
      .getOne();
    if (!order) apiNotFound('Không tìm thấy đơn hàng');
    return order;
  }

  private async lockPayment(
    manager: EntityManager,
    id: string,
  ): Promise<Payment> {
    const payment = await manager
      .createQueryBuilder(Payment, 'p')
      .setLock('pessimistic_write')
      .where('p.id = :id', { id })
      .getOne();
    if (!payment) apiNotFound('Không tìm thấy thanh toán');
    return payment;
  }

  // --- views ---

  private withOrder(payment: Payment, order: Order) {
    return {
      ...this.toView(payment),
      order: {
        id: order.id,
        status: order.status,
        paymentStatus: order.paymentStatus,
      },
    };
  }

  private orderSummary(order: Order): PaymentOrderSummary {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      totalAmount: order.totalAmount,
    };
  }

  private toView(payment: Payment): PaymentView {
    return {
      id: payment.id,
      orderId: payment.orderId,
      userId: payment.userId,
      paymentMethod: payment.paymentMethod,
      status: payment.status,
      amount: payment.amount,
      payosOrderCode: payment.payosOrderCode,
      paymentLinkId: payment.paymentLinkId,
      checkoutUrl: payment.checkoutUrl,
      qrCode: payment.qrCode,
      expiresAt: payment.expiresAt,
      transactionId: payment.transactionId,
      note: payment.note,
      paidAt: payment.paidAt,
      cancelledAt: payment.cancelledAt,
      refundedAt: payment.refundedAt,
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
    };
  }
}
