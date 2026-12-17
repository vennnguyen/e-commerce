import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { OrderStatus } from 'src/app/order/order.constants';
import { StorageService } from 'src/app/storage/storage.service';
import { UserRole } from 'src/shared/types/enum';
import {
  DASHBOARD_TIME_ZONE,
  DashboardRange,
  previousRange,
  resolveDashboardRange,
} from './dashboard-range';
import {
  DashboardRangeQueryDto,
  DashboardTopProductsQueryDto,
} from './dto/dashboard-query.dto';

/*
 * Every query takes $1 = first day and $2 = last day (YYYY-MM-DD, Vietnam
 * time, inclusive) and turns them into timestamptz bounds once.
 */
const BOUNDS = `bounds AS (
  SELECT ($1::date::timestamp AT TIME ZONE '${DASHBOARD_TIME_ZONE}') AS start_at,
         (($2::date + 1)::timestamp AT TIME ZONE '${DASHBOARD_TIME_ZONE}') AS end_at
)`;

/*
 * Revenue is money kept: orders that are paid and not cancelled, dated by
 * when the money arrived (the completed payment). A refund turns the order
 * `refunded`, and a paid order that is cancelled waits for one, so neither
 * counts.
 */
const PAID = `paid AS (
  SELECT o.id, o.total_amount, COALESCE(MAX(p.paid_at), MAX(p.updated_at)) AS paid_at
  FROM orders o
  JOIN payment p ON p.order_id = o.id AND p.status = 'completed'
  WHERE o.payment_status = 'paid' AND o.status <> 'cancelled'
  GROUP BY o.id, o.total_amount
)`;

const DAYS = `generate_series($1::date, $2::date, interval '1 day') AS d(day)`;
const localDay = (column: string) =>
  `(${column} AT TIME ZONE '${DASHBOARD_TIME_ZONE}')::date`;

const money = (value: unknown) => Number(value ?? 0);
const count = (value: unknown) => Number(value ?? 0);

export interface DashboardTotals {
  orders: number;
  paidOrders: number;
  revenue: number;
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
  ) {}

  private range(query: DashboardRangeQueryDto): DashboardRange {
    const result = resolveDashboardRange(query.from, query.to);
    // `in` narrows the union; this project builds without strictNullChecks.
    if ('message' in result) throw new BadRequestException(result.message);
    return result.range;
  }

  private async totals(range: DashboardRange): Promise<DashboardTotals> {
    const [row] = await this.dataSource.query<Record<string, string>[]>(
      `WITH ${BOUNDS}, ${PAID}
       SELECT
         (SELECT count(*) FROM orders o, bounds b
           WHERE o.created_at >= b.start_at AND o.created_at < b.end_at) AS orders,
         (SELECT count(*) FROM paid, bounds b
           WHERE paid.paid_at >= b.start_at AND paid.paid_at < b.end_at) AS paid_orders,
         (SELECT COALESCE(sum(paid.total_amount), 0) FROM paid, bounds b
           WHERE paid.paid_at >= b.start_at AND paid.paid_at < b.end_at) AS revenue`,
      [range.from, range.to],
    );
    return {
      orders: count(row.orders),
      paidOrders: count(row.paid_orders),
      revenue: money(row.revenue),
    };
  }

  async summary(query: DashboardRangeQueryDto) {
    const range = this.range(query);
    const [current, previous, [row]] = await Promise.all([
      this.totals(range),
      this.totals(previousRange(range)),
      this.dataSource.query<Record<string, string>[]>(
        `WITH ${BOUNDS}
         SELECT
           (SELECT count(*) FROM orders o, bounds b WHERE o.status = 'cancelled'
             AND o.created_at >= b.start_at AND o.created_at < b.end_at) AS cancelled_orders,
           (SELECT count(*) FROM product p, bounds b WHERE p.deleted_at IS NULL
             AND p.created_at >= b.start_at AND p.created_at < b.end_at) AS new_products,
           (SELECT count(*) FROM "user" u, bounds b WHERE u.role = $3 AND u.deleted_at IS NULL
             AND u.created_at >= b.start_at AND u.created_at < b.end_at) AS new_customers,
           (SELECT count(*) FROM orders WHERE status = 'pending') AS pending_orders,
           (SELECT count(*) FROM orders WHERE status = 'confirmed') AS to_ship_orders`,
        [range.from, range.to, UserRole.CUSTOMER],
      ),
    ]);
    return {
      from: range.from,
      to: range.to,
      ...current,
      averageOrderValue:
        current.paidOrders > 0
          ? Math.round(current.revenue / current.paidOrders)
          : 0,
      cancelledOrders: count(row.cancelled_orders),
      newProducts: count(row.new_products),
      newCustomers: count(row.new_customers),
      /** Right now, whatever the period: work waiting for the shop. */
      pendingOrders: count(row.pending_orders),
      toShipOrders: count(row.to_ship_orders),
      previous,
    };
  }

  async ordersByDay(query: DashboardRangeQueryDto) {
    const range = this.range(query);
    const rows = await this.dataSource.query<Record<string, string>[]>(
      `WITH ${BOUNDS},
       o AS (
         SELECT ${localDay('o.created_at')} AS day, o.status
         FROM orders o, bounds b
         WHERE o.created_at >= b.start_at AND o.created_at < b.end_at
       )
       SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
              count(o.day) AS orders,
              count(o.day) FILTER (WHERE o.status = 'cancelled') AS cancelled
       FROM ${DAYS}
       LEFT JOIN o ON o.day = d.day::date
       GROUP BY d.day ORDER BY d.day`,
      [range.from, range.to],
    );
    return rows.map((r) => ({
      date: r.date,
      orders: count(r.orders),
      cancelled: count(r.cancelled),
    }));
  }

  async revenueByDay(query: DashboardRangeQueryDto) {
    const range = this.range(query);
    const rows = await this.dataSource.query<Record<string, string>[]>(
      `WITH ${BOUNDS}, ${PAID},
       r AS (
         SELECT ${localDay('paid.paid_at')} AS day, paid.total_amount
         FROM paid, bounds b
         WHERE paid.paid_at >= b.start_at AND paid.paid_at < b.end_at
       )
       SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
              COALESCE(sum(r.total_amount), 0) AS revenue,
              count(r.day) AS orders
       FROM ${DAYS}
       LEFT JOIN r ON r.day = d.day::date
       GROUP BY d.day ORDER BY d.day`,
      [range.from, range.to],
    );
    return rows.map((r) => ({
      date: r.date,
      revenue: money(r.revenue),
      orders: count(r.orders),
    }));
  }

  async orderStatus(query: DashboardRangeQueryDto) {
    const range = this.range(query);
    const rows = await this.dataSource.query<Record<string, string>[]>(
      `WITH ${BOUNDS}
       SELECT o.status, count(*) AS count
       FROM orders o, bounds b
       WHERE o.created_at >= b.start_at AND o.created_at < b.end_at
       GROUP BY o.status`,
      [range.from, range.to],
    );
    const byStatus = new Map(rows.map((r) => [r.status, count(r.count)]));
    return Object.values(OrderStatus).map((status) => ({
      status,
      count: byStatus.get(status) ?? 0,
    }));
  }

  async topProducts(query: DashboardTopProductsQueryDto) {
    const range = this.range(query);
    const rows = await this.dataSource.query<Record<string, string | null>[]>(
      `WITH ${BOUNDS}, ${PAID}
       SELECT oi.product_id,
              COALESCE(max(p.name), max(oi.product_name)) AS name,
              COALESCE(max(p.sku), max(oi.sku)) AS sku,
              COALESCE(
                (SELECT pi.image_key FROM product_image pi
                  WHERE pi.product_id = oi.product_id AND pi.variant_id IS NULL
                  ORDER BY pi.is_primary DESC, pi.display_order ASC LIMIT 1),
                max(oi.image_key)
              ) AS image_key,
              sum(oi.quantity) AS quantity,
              sum(oi.line_total) AS revenue
       FROM order_item oi
       JOIN paid ON paid.id = oi.order_id
       JOIN bounds b ON paid.paid_at >= b.start_at AND paid.paid_at < b.end_at
       LEFT JOIN product p ON p.id = oi.product_id
       -- Lines of a deleted product keep their own name instead of merging.
       GROUP BY oi.product_id, CASE WHEN oi.product_id IS NULL THEN oi.product_name END
       ORDER BY revenue DESC, quantity DESC
       LIMIT $3`,
      [range.from, range.to, query.limit ?? 10],
    );
    return rows.map((r) => ({
      productId: r.product_id,
      name: r.name,
      sku: r.sku,
      imageUrl: this.storage.publicUrl(r.image_key),
      quantity: count(r.quantity),
      revenue: money(r.revenue),
    }));
  }

  async productsCreatedByDay(query: DashboardRangeQueryDto) {
    const range = this.range(query);
    const rows = await this.dataSource.query<Record<string, string>[]>(
      `WITH ${BOUNDS},
       p AS (
         SELECT ${localDay('p.created_at')} AS day
         FROM product p, bounds b
         WHERE p.deleted_at IS NULL
           AND p.created_at >= b.start_at AND p.created_at < b.end_at
       )
       SELECT to_char(d.day, 'YYYY-MM-DD') AS date, count(p.day) AS count
       FROM ${DAYS}
       LEFT JOIN p ON p.day = d.day::date
       GROUP BY d.day ORDER BY d.day`,
      [range.from, range.to],
    );
    return rows.map((r) => ({ date: r.date, count: count(r.count) }));
  }

  /** By each product's current category; lines of deleted products go under null. */
  async revenueByCategory(query: DashboardRangeQueryDto) {
    const range = this.range(query);
    const rows = await this.dataSource.query<Record<string, string | null>[]>(
      `WITH ${BOUNDS}, ${PAID}
       SELECT c.id AS category_id, c.name,
              sum(oi.line_total) AS revenue,
              sum(oi.quantity) AS quantity
       FROM order_item oi
       JOIN paid ON paid.id = oi.order_id
       JOIN bounds b ON paid.paid_at >= b.start_at AND paid.paid_at < b.end_at
       LEFT JOIN product p ON p.id = oi.product_id
       LEFT JOIN category c ON c.id = p.category_id
       GROUP BY c.id, c.name
       ORDER BY revenue DESC`,
      [range.from, range.to],
    );
    return rows.map((r) => ({
      categoryId: r.category_id,
      name: r.name,
      revenue: money(r.revenue),
      quantity: count(r.quantity),
    }));
  }
}
