import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnalyticsSummary } from "@/lib/backoffice";

const FUNNEL_COLORS = ["#0f172a", "#1d4ed8", "#2563eb", "#15803d"];
const DEST_COLORS = ["#1d4ed8", "#0f766e", "#64748b"];

export function AnalyticsCharts({
  analytics,
  mode,
}: {
  analytics: AnalyticsSummary;
  mode: "leads" | "visitors";
}) {
  const hasTrendData = analytics.dailySeries.some(
    (d) => d.visits > 0 || d.inspects > 0 || d.inquiries > 0,
  );
  const totalDest = analytics.destinationBreakdown.reduce((acc, d) => acc + d.count, 0);

  return (
    <div className="adm-charts-grid">
      <div className="adm-card adm-chart-card">
        <div className="adm-card-head">
          <div>
            <h3>{mode === "leads" ? "14-day inquiry & engagement trend" : "14-day traffic & inspection trend"}</h3>
            <p className="adm-sub">Daily page visits, program inspections, and submitted inquiries</p>
          </div>
        </div>
        {hasTrendData ? (
          <div className="adm-chart-box">
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={analytics.dailySeries} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="cigmaVisitsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="cigmaInqFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#15803d" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#15803d" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="visits"
                  name="Visits"
                  stroke="#1d4ed8"
                  strokeWidth={2}
                  fill="url(#cigmaVisitsFill)"
                />
                <Area
                  type="monotone"
                  dataKey="inspects"
                  name="Program views"
                  stroke="#0f172a"
                  strokeWidth={1.75}
                  fillOpacity={0}
                />
                <Area
                  type="monotone"
                  dataKey="inquiries"
                  name="Leads"
                  stroke="#15803d"
                  strokeWidth={2}
                  fill="url(#cigmaInqFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="adm-chart-empty">
            No activity recorded in the last 14 days yet. Public visits and inquiries will plot here automatically.
          </div>
        )}
      </div>

      <div className="adm-card adm-chart-card">
        <div className="adm-card-head">
          <div>
            <h3>{mode === "leads" ? "Destination interest split" : "Visitor conversion funnel"}</h3>
            <p className="adm-sub">
              {mode === "leads"
                ? "Submitted inquiries across Serbia, Georgia, and undecided/both"
                : "Progression from landing visits to inquiry submission"}
            </p>
          </div>
        </div>
        {mode === "leads" ? (
          totalDest > 0 ? (
            <div className="adm-chart-box">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={analytics.destinationBreakdown}
                  margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="destination" tick={{ fontSize: 12, fill: "#334155" }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" name="Leads" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {analytics.destinationBreakdown.map((entry, idx) => (
                      <Cell key={entry.destination} fill={DEST_COLORS[idx % DEST_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="adm-chart-empty">No leads recorded yet.</div>
          )
        ) : (
          <div className="adm-chart-box">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={analytics.funnel}
                layout="vertical"
                margin={{ top: 6, right: 18, left: 16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="stage" width={94} tick={{ fontSize: 12, fill: "#334155" }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" name="Events" radius={[0, 6, 6, 0]} maxBarSize={26}>
                  {analytics.funnel.map((entry, idx) => (
                    <Cell key={entry.stage} fill={FUNNEL_COLORS[idx % FUNNEL_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
