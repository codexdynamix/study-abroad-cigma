import { useMemo, useState } from "react";
import { Download, Search, Trash2 } from "lucide-react";
import { clearVisitorLogs } from "@/lib/backoffice";
import type { VisitorEventType, VisitorLogRecord } from "@/lib/cms-types";

const EVENT_LABELS: Record<VisitorEventType, string> = {
  page_view: "Page visit",
  program_inspect: "Program inspect",
  calculator_use: "Cost calculator",
  compare_add: "Compare shortlist",
  inquiry_submit: "Lead submitted",
  outbound_uni_click: "Official site click",
};

export function VisitorLogsPanel({
  token,
  logs,
  stats,
  onReload,
  onNotify,
}: {
  token: string;
  logs: VisitorLogRecord[];
  stats: {
    totalEvents: number;
    uniqueVisitors: number;
    programInspections: number;
    calculatorRuns: number;
  };
  onReload: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState<"all" | VisitorEventType>("all");
  const [clearing, setClearing] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return logs.filter((log) => {
      if (eventFilter !== "all" && log.eventType !== eventFilter) return false;
      if (!q) return true;
      const blob =
        `${log.sessionId} ${log.eventType} ${log.eventLabel} ${log.countryFilter} ${log.path} ${log.referrer}`.toLocaleLowerCase();
      return blob.includes(q);
    });
  }, [logs, search, eventFilter]);

  const topPrograms = useMemo(() => {
    const counts = new Map<string, number>();
    for (const log of logs) {
      if (log.eventType === "program_inspect" && log.eventLabel) {
        counts.set(log.eventLabel, (counts.get(log.eventLabel) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [logs]);

  async function handleClear() {
    setClearing(true);
    try {
      await clearVisitorLogs({
        headers: { Authorization: `Bearer ${token}` },
        data: { token },
      });
      await onReload();
      onNotify("Cleared visitor logs.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to clear visitor logs");
    } finally {
      setClearing(false);
    }
  }

  function exportCsv() {
    const header = [
      "ID",
      "Timestamp",
      "Session ID",
      "Event",
      "Detail",
      "Country Filter",
      "Path",
      "Viewport Width",
      "Referrer",
    ];
    const escape = (val: string | number) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = filtered.map((l) =>
      [
        l.id,
        l.createdAt,
        l.sessionId,
        l.eventType,
        l.eventLabel,
        l.countryFilter,
        l.path,
        l.viewportWidth,
        l.referrer,
      ]
        .map(escape)
        .join(","),
    );
    const csv = [header.map(escape).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cigma-visitor-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="adm-stack">
      <div className="adm-kpi-strip">
        <div className="adm-kpi">
          <span>Logged events</span>
          <strong>{stats.totalEvents}</strong>
        </div>
        <div className="adm-kpi">
          <span>Unique visitor sessions</span>
          <strong>{stats.uniqueVisitors}</strong>
        </div>
        <div className="adm-kpi">
          <span>Program inspections</span>
          <strong>{stats.programInspections}</strong>
        </div>
        <div className="adm-kpi">
          <span>Year-1 calculator runs</span>
          <strong>{stats.calculatorRuns}</strong>
        </div>
      </div>

      {topPrograms.length > 0 ? (
        <div className="adm-card">
          <h3>Most inspected programs</h3>
          <div className="adm-top-list">
            {topPrograms.map(([label, count]) => (
              <div key={label} className="adm-top-row">
                <span>{label}</span>
                <strong className="adm-mono">{count} views</strong>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="adm-toolbar">
        <label className="adm-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search session, viewed faculty, path, or country..."
          />
        </label>
        <div className="adm-toolbar-controls">
          <select
            className="adm-select"
            aria-label="Filter by event type"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value as "all" | VisitorEventType)}
          >
            <option value="all">All event types</option>
            {(Object.keys(EVENT_LABELS) as VisitorEventType[]).map((key) => (
              <option key={key} value={key}>
                {EVENT_LABELS[key]}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-line adm-btn-sm" onClick={exportCsv}>
            <Download aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            className="btn btn-line adm-btn-sm adm-danger-text"
            disabled={clearing || logs.length === 0}
            onClick={handleClear}
          >
            <Trash2 aria-hidden="true" />
            Clear logs
          </button>
        </div>
      </div>

      <div className="adm-table-card">
        {filtered.length === 0 ? (
          <div className="adm-empty">
            <p>No visitor events recorded yet. Public page visits and interactions appear here automatically.</p>
          </div>
        ) : (
          <div className="table-wrap adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Session</th>
                  <th>Event</th>
                  <th>Program / Detail</th>
                  <th>Country</th>
                  <th>Viewport &amp; Path</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => (
                  <tr key={log.id}>
                    <td className="adm-mono">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="adm-mono">{log.sessionId.slice(0, 10)}</td>
                    <td>{EVENT_LABELS[log.eventType] ?? log.eventType}</td>
                    <td>
                      <strong>{log.eventLabel || "—"}</strong>
                      {log.referrer ? <span className="adm-sub">Ref: {log.referrer}</span> : null}
                    </td>
                    <td>{log.countryFilter || "All"}</td>
                    <td className="adm-mono">
                      {log.viewportWidth ? `${log.viewportWidth}px` : "—"} · {log.path}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
