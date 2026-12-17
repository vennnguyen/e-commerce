import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { serverApiGet } from "@/lib/api/server-api";
import { formatVnd } from "@/lib/format";
import type {
  DashboardCategoryRevenue,
  DashboardOrdersDay,
  DashboardRevenueDay,
  DashboardStatusCount,
  DashboardSummary,
  DashboardTopProduct,
} from "@/types/api.type";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { BarList, ChartCard, DataTable, StatTile, type Delta } from "@/components/admin/dashboard/dashboard-bits";
import { DashboardFrame } from "@/components/admin/dashboard/dashboard-frame";
import { parseDashboardRange, rangeToQuery } from "@/components/admin/dashboard/dashboard-range";
import { TimeSeriesChart } from "@/components/admin/dashboard/time-series-chart";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.dashboard");
  return { title: t("title") };
}

const day = (value: string) => `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`;

async function load(query: { from: string; to: string }) {
  // The dashboard DTOs take no `locale`: they reject unknown params.
  const get = <T,>(path: string, params: Record<string, string | number> = {}) =>
    serverApiGet<T>(`/dashboard/${path}`, { locale: null, params: { ...query, ...params } });
  const [summary, ordersByDay, revenueByDay, orderStatus, topProducts, byCategory] = await Promise.all([
    get<DashboardSummary>("summary"),
    get<DashboardOrdersDay[]>("orders-by-day"),
    get<DashboardRevenueDay[]>("revenue-by-day"),
    get<DashboardStatusCount[]>("order-status"),
    get<DashboardTopProduct[]>("top-products", { limit: 10 }),
    get<DashboardCategoryRevenue[]>("revenue-by-category"),
  ]);
  return { summary, ordersByDay, revenueByDay, orderStatus, topProducts, byCategory };
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getTranslations("admin.dashboard");
  const ts = await getTranslations("orderStatus");
  const locale = await getLocale();
  const selection = parseDashboardRange(await searchParams);
  const query = rangeToQuery(selection);

  let data: Awaited<ReturnType<typeof load>> | null = null;
  let error: string | null = null;
  try {
    data = await load(query);
  } catch (e) {
    error = e instanceof Error ? e.message : t("loadFailed");
  }

  const count = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero" });
  const period = t("period", { from: day(query.from), to: day(query.to) });

  /** Change against the same number of days just before; none when there is nothing to compare. */
  const delta = (current: number, previous: number): Delta | undefined => {
    if (previous === 0) return current === 0 ? undefined : { text: t("delta.new"), direction: "up", caption: t("delta.caption") };
    const change = (current - previous) / previous;
    return {
      text: percent.format(change),
      direction: change > 0 ? "up" : change < 0 ? "down" : "flat",
      caption: t("delta.caption"),
    };
  };

  return (
    <>
      <AdminPageHeader title={t("title")} description={period} />
      <div className="p-4 md:p-8">
        <DashboardFrame selection={selection} from={query.from} to={query.to}>
          {error || !data ? (
            <div role="alert" className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
              {error ?? t("loadFailed")}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile
                  hero
                  className="sm:col-span-2 lg:row-span-2"
                  label={t("kpi.revenue")}
                  value={formatVnd(data.summary.revenue)}
                  delta={delta(data.summary.revenue, data.summary.previous.revenue)}
                  hint={t("kpi.revenueHint")}
                />
                <StatTile
                  label={t("kpi.orders")}
                  value={count.format(data.summary.orders)}
                  delta={delta(data.summary.orders, data.summary.previous.orders)}
                />
                <StatTile
                  label={t("kpi.paidOrders")}
                  value={count.format(data.summary.paidOrders)}
                  delta={delta(data.summary.paidOrders, data.summary.previous.paidOrders)}
                />
                <StatTile label={t("kpi.averageOrderValue")} value={formatVnd(data.summary.averageOrderValue)} />
                <StatTile label={t("kpi.newCustomers")} value={count.format(data.summary.newCustomers)} />
                <StatTile
                  label={t("kpi.pendingOrders")}
                  value={count.format(data.summary.pendingOrders)}
                  hint={t("kpi.now")}
                  href="/admin/orders?status=pending"
                />
                <StatTile
                  label={t("kpi.toShipOrders")}
                  value={count.format(data.summary.toShipOrders)}
                  hint={t("kpi.now")}
                  href="/admin/orders?status=confirmed"
                />
                <StatTile label={t("kpi.cancelledOrders")} value={count.format(data.summary.cancelledOrders)} />
                <StatTile label={t("kpi.newProducts")} value={count.format(data.summary.newProducts)} />
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <ChartCard
                  className="lg:col-span-2"
                  title={t("revenueByDay.title")}
                  subtitle={t("revenueByDay.subtitle")}
                  tableLabel={t("showTable")}
                  table={
                    <DataTable
                      head={[t("columns.date"), t("columns.paidOrders"), t("columns.revenue")]}
                      rows={data.revenueByDay.map((d) => [day(d.date), count.format(d.orders), formatVnd(d.revenue)])}
                    />
                  }
                >
                  <TimeSeriesChart
                    kind="area"
                    unit="vnd"
                    label={`${t("revenueByDay.title")}, ${period}`}
                    points={data.revenueByDay.map((d) => ({
                      date: d.date,
                      value: d.revenue,
                      note: t("revenueByDay.note", { count: d.orders }),
                    }))}
                  />
                </ChartCard>

                <ChartCard title={t("orderStatus.title")} subtitle={t("orderStatus.subtitle")}>
                  <BarList
                    emptyText={t("empty")}
                    rows={data.orderStatus.map((s) => ({
                      key: s.status,
                      label: ts(s.status),
                      value: s.count,
                      valueText: count.format(s.count),
                      href: `/admin/orders?status=${s.status}`,
                    }))}
                  />
                </ChartCard>
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <ChartCard
                  className="lg:col-span-2"
                  title={t("ordersByDay.title")}
                  subtitle={t("ordersByDay.subtitle")}
                  tableLabel={t("showTable")}
                  table={
                    <DataTable
                      head={[t("columns.date"), t("columns.orders"), t("columns.cancelled")]}
                      rows={data.ordersByDay.map((d) => [day(d.date), count.format(d.orders), count.format(d.cancelled)])}
                    />
                  }
                >
                  <TimeSeriesChart
                    kind="column"
                    unit="count"
                    label={`${t("ordersByDay.title")}, ${period}`}
                    points={data.ordersByDay.map((d) => ({
                      date: d.date,
                      value: d.orders,
                      note: t("ordersByDay.note", { count: d.cancelled }),
                    }))}
                  />
                </ChartCard>

                <ChartCard
                  title={t("byCategory.title")}
                  subtitle={t("byCategory.subtitle")}
                  tableLabel={t("showTable")}
                  table={
                    data.byCategory.length > 0 ? (
                      <DataTable
                        head={[t("columns.category"), t("columns.quantity"), t("columns.revenue")]}
                        rows={data.byCategory.map((c) => [c.name ?? t("deletedProducts"), count.format(c.quantity), formatVnd(c.revenue)])}
                      />
                    ) : undefined
                  }
                >
                  <BarList
                    emptyText={t("noSales")}
                    rows={data.byCategory.map((c) => ({
                      key: c.categoryId ?? "deleted",
                      label: c.name ?? t("deletedProducts"),
                      value: c.revenue,
                      valueText: formatVnd(c.revenue),
                    }))}
                  />
                </ChartCard>
              </div>

              <ChartCard
                title={t("topProducts.title")}
                subtitle={t("topProducts.subtitle")}
                tableLabel={t("showTable")}
                table={
                  data.topProducts.length > 0 ? (
                    <DataTable
                      head={[t("columns.product"), t("columns.quantity"), t("columns.revenue")]}
                      rows={data.topProducts.map((p) => [p.name, count.format(p.quantity), formatVnd(p.revenue)])}
                    />
                  ) : undefined
                }
              >
                <BarList
                  emptyText={t("noSales")}
                  rows={data.topProducts.map((p, i) => ({
                    key: p.productId ?? `deleted-${i}`,
                    label: (
                      <>
                        <span className="mr-2 text-muted-foreground tabular-nums">{i + 1}.</span>
                        {p.name}
                        {p.sku ? <span className="ml-2 font-mono text-xs text-muted-foreground">{p.sku}</span> : null}
                      </>
                    ),
                    value: p.revenue,
                    valueText: formatVnd(p.revenue),
                    href: p.productId ? `/admin/products/${p.productId}` : undefined,
                  }))}
                />
              </ChartCard>
            </div>
          )}
        </DashboardFrame>
      </div>
    </>
  );
}
