import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchCustomerIntelligence } from "@/lib/customers/fetch-customer-intelligence";
import { fetchExpensesPageData } from "@/lib/expenses/fetch-expenses";
import { fetchInventoryPageData } from "@/lib/inventory/fetch-inventory";
import { fetchMenuIntelligence } from "@/lib/menu/fetch-menu-intelligence";
import { fetchReportData } from "@/lib/reports/fetch-report-data";
import type { ReportGranularity } from "@/lib/reports/types";
import { fetchStaffPerformanceData } from "@/lib/staff/fetch-staff-performance";
import type { MenuItem } from "@/types/database";

export const LIBRARY_REPORT_IDS = [
  "daily_sales",
  "weekly_sales",
  "monthly_sales",
  "profitability",
  "employees",
  "customers",
  "expenses",
  "waste",
  "suppliers",
  "locations",
  "menu",
] as const;

export type LibraryReportId = (typeof LIBRARY_REPORT_IDS)[number];

export type LibraryTable = {
  title: string;
  headers: string[];
  rows: (string | number)[][];
  /** Column indexes holding stored-USD amounts (converted on export). */
  moneyColumns?: number[];
  /** Row indexes whose Value cell is a stored-USD amount (Metric/Value tables). */
  moneyRows?: number[];
};

export type LibraryReportPayload = {
  id: LibraryReportId;
  title: string;
  tables: LibraryTable[];
};

function salesGranularity(id: LibraryReportId): ReportGranularity | null {
  if (id === "daily_sales") return "daily";
  if (id === "weekly_sales") return "weekly";
  if (id === "monthly_sales") return "monthly";
  return null;
}

export async function fetchLibraryReport(
  supabase: SupabaseClient,
  restaurantId: string,
  reportId: LibraryReportId
): Promise<LibraryReportPayload> {
  const salesG = salesGranularity(reportId);
  if (salesG) {
    const data = await fetchReportData(supabase, restaurantId, salesG, 0);
    return {
      id: reportId,
      title:
        reportId === "daily_sales"
          ? "Daily Sales"
          : reportId === "weekly_sales"
            ? "Weekly Sales"
            : "Monthly Sales",
      tables: [
        {
          title: "KPIs",
          headers: ["Metric", "Value"],
          rows: [
            ["Orders", data.kpi.total_orders],
            ["Revenue", data.kpi.total_revenue],
            ["Avg order value", data.kpi.avg_order_value],
            ["Items sold", data.kpi.items_sold],
            ["Top item", data.kpi.top_item_name ?? "—"],
          ],
          moneyRows: [1, 2],
        },
        {
          title: "Top items",
          headers: ["Item", "Qty", "Revenue"],
          rows: data.topItems.map((i) => [i.item_name, i.quantity_sold, i.revenue]),
          moneyColumns: [2],
        },
        {
          title: "Payment split",
          headers: ["Method", "Orders", "Revenue"],
          rows: data.paymentSplit.map((p) => [p.payment_method, p.order_count, p.revenue]),
          moneyColumns: [2],
        },
      ],
    };
  }

  if (reportId === "profitability" || reportId === "expenses") {
    const data = await fetchExpensesPageData(supabase, restaurantId);
    return {
      id: reportId,
      title: reportId === "profitability" ? "Profitability" : "Expenses",
      tables: [
        {
          title: "P&L summary",
          headers: ["Metric", "Value"],
          rows: [
            ["Revenue", data.waterfall.revenue],
            ["COGS", data.waterfall.cogs],
            ["Labor", data.waterfall.labor],
            ["Operating", data.waterfall.operating],
            ["Est. profit", data.waterfall.estProfit],
            ["Gross margin %", data.margins.grossMarginPct ?? "—"],
            ["Net margin %", data.margins.netMarginPct ?? "—"],
            ["Month expenses", data.monthExpenseTotal],
            ["Prev month expenses", data.prevMonthExpenseTotal],
          ],
          moneyRows: [0, 1, 2, 3, 4, 7, 8],
        },
        {
          title: "Expense lines (this month)",
          headers: ["Date", "Category", "Amount", "Note"],
          rows: data.expenses.map((e) => [
            e.date,
            e.category,
            e.amount,
            e.note ?? "",
          ]),
          moneyColumns: [2],
        },
      ],
    };
  }

  if (reportId === "employees") {
    const { data: staff } = await supabase
      .from("profiles")
      .select("id, full_name, role, is_active")
      .eq("restaurant_id", restaurantId)
      .in("role", ["waiter", "kitchen", "cashier", "manager"]);
    const perf = await fetchStaffPerformanceData(supabase, restaurantId, staff ?? []);
    return {
      id: reportId,
      title: "Employees",
      tables: [
        {
          title: "Staff performance (30 days)",
          headers: ["Name", "Role", "Sales", "Orders", "Scheduled hours/wk", "Scheduled days/wk"],
          rows: perf.rows.map((r) => [
            r.name,
            r.role,
            r.salesAttributed ?? "—",
            r.ordersAttributed ?? "—",
            r.scheduledHoursPerWeek,
            r.scheduledDaysPerWeek,
          ]),
          moneyColumns: [2],
        },
      ],
    };
  }

  if (reportId === "customers") {
    const data = await fetchCustomerIntelligence(supabase, restaurantId);
    return {
      id: reportId,
      title: "Customers",
      tables: [
        {
          title: "Summary",
          headers: ["Metric", "Value"],
          rows: [
            ["Total customers", data.totalCustomers],
            ["New this month", data.newThisMonth],
            ["Returning", data.returningCount],
            ["Avg spend", data.avgSpend],
            ["Returning sales %", data.returningSalesPct ?? "—"],
            ["VIP", data.segments.vip],
            ["Regular", data.segments.regular],
            ["New", data.segments.new],
            ["At risk", data.segments.at_risk],
            ["Ratings total", data.feedback.total],
            ["Positive (4–5)", data.feedback.positive],
            ["Neutral (3)", data.feedback.neutral],
            ["Negative (1–2)", data.feedback.negative],
          ],
          moneyRows: [3],
        },
        {
          title: "Top products",
          headers: ["Product", "Qty", "Revenue"],
          rows: data.topProducts.map((p) => [p.name, p.quantity, p.revenue]),
          moneyColumns: [2],
        },
      ],
    };
  }

  if (reportId === "waste") {
    const data = await fetchInventoryPageData(supabase, restaurantId);
    return {
      id: reportId,
      title: "Waste",
      tables: [
        {
          title: "Waste this month",
          headers: ["Date", "Item", "Quantity", "Loss", "Note"],
          rows:
            data.wasteThisMonth.length > 0
              ? data.wasteThisMonth.map((w) => [
                  w.date,
                  w.productName,
                  w.amount,
                  w.lossUsd,
                  w.note ?? "",
                ])
              : [["—", "No waste logged", "—", data.monthlyWasteTotal, ""]],
          moneyColumns: [3],
        },
      ],
    };
  }

  if (reportId === "suppliers") {
    // No supplier records exist yet: this report is built only from what inventory
    // already stores per item (delivery lead time, cost, recommended reorder).
    const data = await fetchInventoryPageData(supabase, restaurantId);
    const byLead = [...data.rows].sort(
      (a, b) =>
        (Number(b.supplier_delivery_days) || 0) - (Number(a.supplier_delivery_days) || 0) ||
        a.name.localeCompare(b.name)
    );
    // null when the item has no cost price — never show a made-up $0.
    const reorderCost = (r: (typeof data.rows)[number]): number | null =>
      r.cost_per_unit == null
        ? null
        : Math.round(r.recommendedOrder * Number(r.cost_per_unit) * 100) / 100;
    const needs = data.actionRows;
    const costed = needs.map(reorderCost).filter((c): c is number => c != null);
    const uncosted = needs.length - costed.length;
    const leadTimes = data.rows
      .map((r) => Number(r.supplier_delivery_days))
      .filter((n) => Number.isFinite(n) && n > 0);
    const statusLabel = { good: "Good", reorder: "Reorder", out: "Out of stock" } as const;
    return {
      id: reportId,
      title: "Suppliers",
      tables: [
        {
          title: "Summary",
          headers: ["Metric", "Value"],
          rows: [
            ["Items tracked", data.rows.length],
            ["Items to reorder now", needs.length],
            [
              uncosted > 0
                ? `Est. reorder cost (${uncosted} item${uncosted === 1 ? "" : "s"} without a cost price excluded)`
                : "Est. reorder cost",
              costed.length ? costed.reduce((s, c) => s + c, 0) : "—",
            ],
            [
              "Avg delivery lead time (days)",
              leadTimes.length
                ? Math.round((leadTimes.reduce((s, n) => s + n, 0) / leadTimes.length) * 10) / 10
                : "—",
            ],
            ["Longest lead time (days)", leadTimes.length ? Math.max(...leadTimes) : "—"],
          ],
          moneyRows: [2],
        },
        {
          title: "Reorder now",
          headers: ["Item", "Status", "Stock", "Lead time (days)", "Recommended order", "Est. cost"],
          rows:
            needs.length > 0
              ? needs.map((r) => [
                  r.name,
                  statusLabel[r.status],
                  `${r.current_stock} ${r.unit}`,
                  r.supplier_delivery_days ?? "—",
                  `${r.recommendedOrder} ${r.unit}`,
                  reorderCost(r) ?? "—",
                ])
              : [["Nothing needs reorder right now", "—", "—", "—", "—", "—"]],
          moneyColumns: [5],
        },
        {
          title: "Lead times by item",
          headers: ["Item", "Lead time (days)", "Cost per unit", "Days of stock left"],
          rows: byLead.map((r) => [
            r.name,
            r.supplier_delivery_days ?? "—",
            r.cost_per_unit == null ? "—" : Number(r.cost_per_unit),
            r.daysRemaining == null ? "—" : Math.round(r.daysRemaining * 10) / 10,
          ]),
          moneyColumns: [2],
        },
      ],
    };
  }

  if (reportId === "menu") {
    const { data: menuItems } = await supabase
      .from("menu_items")
      .select("*")
      .eq("restaurant_id", restaurantId);
    const intel = await fetchMenuIntelligence(
      supabase,
      restaurantId,
      (menuItems ?? []) as MenuItem[]
    );
    return {
      id: reportId,
      title: "Menu",
      tables: [
        {
          title: "Classifications",
          headers: ["Item", "Class", "Units", "Margin %", "Est. profit"],
          rows: intel.items.map((i) => [
            i.name,
            i.classification,
            i.unitsSold,
            i.marginPct,
            i.estProfit,
          ]),
          moneyColumns: [4],
        },
        {
          title: "Summary",
          headers: ["Metric", "Value"],
          rows: [
            ["Has cost prices", intel.hasCostPrices ? "yes" : "no"],
            ["Stars", intel.counts.stars],
            ["Sellers", intel.counts.sellers],
            ["High profit", intel.counts.high_profit],
            ["Slow", intel.counts.slow],
            ["Most ordered", intel.summary.mostOrdered?.name ?? "—"],
            ["Most profitable", intel.summary.mostProfitable?.name ?? "—"],
          ],
        },
      ],
    };
  }

  // locations — placeholder table; comparison lives in Locations tab
  return {
    id: "locations",
    title: "Locations",
    tables: [
      {
        title: "Note",
        headers: ["Info"],
        rows: [["Use the Locations tab for live multi-branch comparison."]],
      },
    ],
  };
}
