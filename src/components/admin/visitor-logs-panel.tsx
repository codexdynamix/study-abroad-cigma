import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Search, Trash2 } from "lucide-react";
import {
  clearVisitorLogs,
  queryVisitorLogsPage,
  type AnalyticsSummary,
} from "@/lib/backoffice";
import type { VisitorEventType, VisitorLogRecord } from "@/lib/cms-types";
import { AnalyticsCharts } from "@/components/admin/analytics-charts";

const EVENT_LABELS: Record<VisitorEventType, string> = {
  page_view: "Page visit",
  program_inspect: "Program inspect",
  calculator_use: "Cost calculator",
  compare_add: "Compare shortlist",
  inquiry_submit: "Lead submitted",
  outbound_uni_click: "Official site click",
};

const PAGE_SIZE = 25;

export function VisitorLogsPanel({
  token,
  logs: initialLogs,
  stats,
  analytics,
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
  analytics: AnalyticsSummary;
  onReload: () => Promise<void>;
  onNotify: (msg: string, tone?: "info" | "error") => void;
}) {
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState<"all" | VisitorEventType>("all");
  const [countryFilter, setCountryFilter] = useState<"all" | "Serbia" | "Georgia">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<VisitorLogRecord[]>(initialLogs.slice(0, PAGE_SIZE));
  const [totalCount, setTotalCount] = useState(stats.totalEvents);
  const [loadingPage, setLoadingPage] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const fetchPage = useCallback(
    async (nextPage: number) => {
      setLoadingPage(true);
      try {
        const res = await queryVisitorLogsPage({
          headers: { Authorization: `Bearer ${token}` },
          data: {
            token,
            search,
            eventType: eventFilter,
            countryFilter,
            dateFrom,
            dateTo,
            page: nextPage,
            pageSize: PAGE_SIZE,
          },
        });
        setRows(res.logs);
        setTotalCount(res.totalCount);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : "Failed to load visitor logs", "error");
      } finally {
        setLoadingPage(false);
      }
    },
    [token, search, eventFilter, countryFilter, dateFrom, dateTo, onNotify],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchPage(page);
    }, 140);
    return () => window.clearTimeout(timer);
  }, [fetchPage, page, initialLogs.length]);

  const topPrograms = useMemo(() => {
    const counts = new Map<string, number>();
    for (const log of initialLogs) {
      if (log.eventType === "program_inspect" && log.eventLabel) {
        counts.set(log.eventLabel, (counts.get(log.eventLabel) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [initialLogs]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  async function handleClearConfirmed() {
    setClearing(true);
    try {
      await clearVisitorLogs({
        headers: { Authorization: `Bearer ${token}` },
        data: { token },
      });
      setConfirmClear(false);
      await onReload();
      setPage(1);
      await fetchPage(1);
      onNotify("Cleared visitor logs.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to clear visitor logs", "error");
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
    const csvRows = rows.map((l) =>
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
    const csv = [header.map(escape).join(","), ...csvRows].join("\n");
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

      <AnalyticsCharts analytics={analytics} mode="visitors" />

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
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search session, viewed faculty, path, or country..."
          />
        </label>
        <div className="adm-toolbar-controls">
          <select
            className="adm-select"
            aria-label="Filter by event type"
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value as "all" | VisitorEventType);
              setPage(1);
            }}
          >
            <option value="all">All event types</option>
            {(Object.keys(EVENT_LABELS) as VisitorEventType[]).map((key) => (
              <option key={key} value={key}>
                {EVENT_LABELS[key]}
              </option>
            ))}
          </select>
          <select
            className="adm-select"
            aria-label="Filter by country"
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value as "all" | "Serbia" | "Georgia");
              setPage(1);
            }}
          >
            <option value="all">All countries</option>
            <option value="Serbia">Serbia</option>
            <option value="Georgia">Georgia</option>
          </select>
          <input
            type="date"
            className="adm-select"
            aria-label="From date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
          />
          <input
            type="date"
            className="adm-select"
            aria-label="To date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
          />
          <button type="button" className="btn btn-line adm-btn-sm" onClick={exportCsv}>
            <Download aria-hidden="true" />
            Export page CSV
          </button>
          {confirmClear ? (
            <div className="adm-confirm-inline">
              <span>Clear all logs?</span>
              <button
                type="button"
                className="btn btn-line adm-btn-sm"
                onClick={() => setConfirmClear(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-line adm-btn-sm adm-danger-text"
                disabled={clearing}
                onClick={handleClearConfirmed}
              >
                Confirm clear
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-line adm-btn-sm adm-danger-text"
              disabled={clearing || stats.totalEvents === 0}
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 aria-hidden="true" />
              Clear logs
            </button>
          )}
        </div>
      </div>

      <div className="adm-table-card">
        {rows.length === 0 ? (
          <div className="adm-empty">
            <p>
              {loadingPage
                ? "Loading visitor logs..."
                : "No visitor events match the selected filters."}
            </p>
          </div>
        ) : (
          <>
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
                  {rows.map((log) => (
                    <tr key={log.id}>
                      <td className="adm-mono">{new Date(log.createdAt).toLocaleString()}</td>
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

            <div className="adm-pagination">
              <span className="adm-sub">
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalCount)} of{" "}
                {totalCount} events
              </span>
              <div className="adm-actions">
                <button
                  type="button"
                  className="btn btn-line adm-btn-sm"
                  disabled={page <= 1 || loadingPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft aria-hidden="true" />
                  Previous
                </button>
                <span className="adm-mono" style={{ alignSelf: "center", fontSize: "0.85rem" }}>
                  Page {page} / {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-line adm-btn-sm"
                  disabled={page >= totalPages || loadingPage}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
