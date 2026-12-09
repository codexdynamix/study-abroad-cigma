import { useMemo, useState } from "react";
import {
  ArrowDownUp,
  BarChart3,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Plus,
  Search,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import {
  bulkUpdateLeads,
  createManualLead,
  deleteLeadRecord,
  updateLeadRecord,
  type AnalyticsSummary,
  type SessionActor,
} from "@/lib/backoffice";
import type {
  AdvisorAccountRecord,
  CmsProgram,
  LeadPriority,
  LeadRecord,
  LeadStatus,
} from "@/lib/cms-types";
import { AnalyticsCharts } from "@/components/admin/analytics-charts";
import { LeadDrawer } from "@/components/admin/lead-drawer";

const STATUS_OPTIONS: { id: LeadStatus; label: string }[] = [
  { id: "new", label: "New" },
  { id: "contacted", label: "Contacted" },
  { id: "qualified", label: "Qualified" },
  { id: "applied", label: "Applied" },
  { id: "archived", label: "Archived" },
];

const PRIORITY_OPTIONS: { id: LeadPriority; label: string }[] = [
  { id: "low", label: "Low" },
  { id: "normal", label: "Normal" },
  { id: "high", label: "High" },
  { id: "urgent", label: "Urgent" },
];

const PRIORITY_RANK: Record<LeadPriority, number> = {
  urgent: 4,
  high: 3,
  normal: 2,
  low: 1,
};

const STATUS_RANK: Record<LeadStatus, number> = {
  new: 1,
  contacted: 2,
  qualified: 3,
  applied: 4,
  archived: 5,
};

const PAGE_SIZE = 25;

type SortKey = "date" | "priority" | "status" | "destination" | "name";
type QuickScope = "all" | "mine" | "due";

function isFollowupDue(lead: LeadRecord): boolean {
  if (!lead.nextFollowupAt || lead.status === "archived") return false;
  const endToday = new Date();
  endToday.setHours(23, 59, 59, 999);
  return new Date(lead.nextFollowupAt).getTime() <= endToday.getTime();
}

function isFollowupOverdue(lead: LeadRecord): boolean {
  if (!lead.nextFollowupAt || lead.status === "archived") return false;
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  return new Date(lead.nextFollowupAt).getTime() < startToday.getTime();
}

export function LeadsManager({
  token,
  leads,
  programs,
  advisors,
  analytics,
  actor,
  onReload,
  onNotify,
}: {
  token: string;
  leads: LeadRecord[];
  programs: CmsProgram[];
  advisors: AdvisorAccountRecord[];
  analytics: AnalyticsSummary;
  actor: SessionActor;
  onReload: () => Promise<void>;
  onNotify: (msg: string, tone?: "info" | "error") => void;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | LeadStatus>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | LeadPriority>("all");
  const [destFilter, setDestFilter] = useState<"all" | "Serbia" | "Georgia" | "Both">("all");
  const [advisorFilter, setAdvisorFilter] = useState<string>("all");
  const [dateWindow, setDateWindow] = useState<"all" | "7d" | "30d">("all");
  const [quickScope, setQuickScope] = useState<QuickScope>("all");
  const [sortBy, setSortBy] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [showCharts, setShowCharts] = useState(true);
  const [page, setPage] = useState(1);

  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkStatus, setBulkStatus] = useState<"" | LeadStatus>("");
  const [bulkPriority, setBulkPriority] = useState<"" | LeadPriority>("");
  const [bulkAdvisor, setBulkAdvisor] = useState<string>("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [draggedLeadId, setDraggedLeadId] = useState<number | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newLead, setNewLead] = useState({
    leadName: "",
    countryOfOrigin: "",
    destination: "Serbia" as "Serbia" | "Georgia" | "Both",
    programTitle: "",
    intakePlan: "2027/28 academic year",
    preferredChannel: "email" as "email" | "whatsapp" | "phone",
    contactHandle: "",
    questions: "",
    status: "new" as LeadStatus,
    priority: "normal" as LeadPriority,
    assignedAdvisor: actor.advisorName || "",
    internalNotes: "",
    nextFollowupAt: "" as string,
  });

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId],
  );

  const advisorNames = useMemo(() => {
    const active = advisors.filter((a) => a.active).map((a) => a.name);
    if (actor.advisorName && !active.includes(actor.advisorName)) {
      active.unshift(actor.advisorName);
    }
    return [...new Set(active)];
  }, [advisors, actor.advisorName]);

  const advisorFilterOptions = useMemo(() => {
    const names = new Set<string>(advisorNames);
    for (const l of leads) {
      if (l.assignedAdvisor.trim()) {
        names.add(l.assignedAdvisor.trim());
      }
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [advisorNames, leads]);

  const programTitles = useMemo(
    () => programs.map((p) => `${p.faculty} — ${p.university} (${p.city})`),
    [programs],
  );

  const dueCount = useMemo(() => leads.filter(isFollowupDue).length, [leads]);
  const myCount = useMemo(
    () =>
      leads.filter(
        (l) => l.assignedAdvisor.toLowerCase() === actor.advisorName.toLowerCase(),
      ).length,
    [leads, actor.advisorName],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    const now = Date.now();
    const cutoff =
      dateWindow === "7d"
        ? now - 7 * 86400_000
        : dateWindow === "30d"
          ? now - 30 * 86400_000
          : 0;

    const list = leads.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter) return false;
      if (destFilter !== "all" && item.destination !== destFilter) return false;
      if (advisorFilter === "__unassigned__") {
        if (item.assignedAdvisor.trim() !== "") return false;
      } else if (
        advisorFilter !== "all" &&
        item.assignedAdvisor.trim().toLowerCase() !== advisorFilter.toLowerCase()
      ) {
        return false;
      }
      if (cutoff && new Date(item.createdAt).getTime() < cutoff) return false;
      if (
        quickScope === "mine" &&
        item.assignedAdvisor.toLowerCase() !== actor.advisorName.toLowerCase()
      ) {
        return false;
      }
      if (quickScope === "due" && !isFollowupDue(item)) return false;
      if (!q) return true;
      const blob =
        `${item.referenceCode} ${item.leadName} ${item.countryOfOrigin} ${item.destination} ${item.programTitle} ${item.contactHandle} ${item.assignedAdvisor} ${item.questions} ${item.internalNotes}`.toLocaleLowerCase();
      return blob.includes(q);
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === "date") {
        cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortBy === "priority") {
        cmp = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      } else if (sortBy === "status") {
        cmp = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      } else if (sortBy === "destination") {
        cmp = a.destination.localeCompare(b.destination);
      } else {
        cmp = (a.leadName || a.referenceCode).localeCompare(b.leadName || b.referenceCode);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [
    leads,
    search,
    statusFilter,
    priorityFilter,
    destFilter,
    advisorFilter,
    dateWindow,
    quickScope,
    actor.advisorName,
    sortBy,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedLeads = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  function toggleSort(key: SortKey) {
    if (sortBy === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(key);
      setSortDir(key === "name" || key === "destination" ? "asc" : "desc");
    }
  }

  function toggleRowSelect(id: number) {
    setSelectedIds((curr) => (curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id]));
  }

  function toggleSelectAllPage() {
    const pageIds = pagedLeads.map((l) => l.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((curr) => curr.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((curr) => [...new Set([...curr, ...pageIds])]);
    }
  }

  async function handleQuickChange(
    lead: LeadRecord,
    patch: Partial<Pick<LeadRecord, "status" | "priority">>,
  ) {
    setSavingId(lead.id);
    try {
      await updateLeadRecord({
        headers: { Authorization: `Bearer ${token}` },
        data: {
          token,
          id: lead.id,
          leadName: lead.leadName,
          countryOfOrigin: lead.countryOfOrigin,
          destination: (lead.destination as "Serbia" | "Georgia" | "Both") || "Both",
          programTitle: lead.programTitle,
          intakePlan: lead.intakePlan,
          preferredChannel: (lead.preferredChannel as "email" | "whatsapp" | "phone") || "email",
          contactHandle: lead.contactHandle,
          status: patch.status ?? lead.status,
          priority: patch.priority ?? lead.priority,
          assignedAdvisor: lead.assignedAdvisor,
          internalNotes: lead.internalNotes,
          nextFollowupAt: lead.nextFollowupAt,
          checklist: lead.checklist,
        },
      });
      await onReload();
      onNotify(`Updated ${lead.referenceCode}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to update lead", "error");
    } finally {
      setSavingId(null);
    }
  }

  async function handleApplyBulk() {
    if (selectedIds.length === 0) return;
    if (!bulkStatus && !bulkPriority && !bulkAdvisor) {
      onNotify("Select a status, priority, or advisor to apply.", "error");
      return;
    }
    setSavingId(-2);
    try {
      const res = await bulkUpdateLeads({
        headers: { Authorization: `Bearer ${token}` },
        data: {
          token,
          ids: selectedIds,
          status: bulkStatus || undefined,
          priority: bulkPriority || undefined,
          assignedAdvisor:
            bulkAdvisor === "__unassign__"
              ? ""
              : bulkAdvisor
                ? bulkAdvisor
                : undefined,
        },
      });
      setSelectedIds([]);
      setBulkStatus("");
      setBulkPriority("");
      setBulkAdvisor("");
      await onReload();
      onNotify(`Updated ${res.updated} selected leads`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Bulk update failed", "error");
    } finally {
      setSavingId(null);
    }
  }

  async function handleCreateLead(event: React.FormEvent) {
    event.preventDefault();
    setSavingId(-1);
    try {
      const res = await createManualLead({
        headers: { Authorization: `Bearer ${token}` },
        data: {
          token,
          ...newLead,
          nextFollowupAt: newLead.nextFollowupAt
            ? new Date(`${newLead.nextFollowupAt}T10:00:00`).toISOString()
            : null,
        },
      });
      await onReload();
      setShowAddForm(false);
      setNewLead({
        leadName: "",
        countryOfOrigin: "",
        destination: "Serbia",
        programTitle: "",
        intakePlan: "2027/28 academic year",
        preferredChannel: "email",
        contactHandle: "",
        questions: "",
        status: "new",
        priority: "normal",
        assignedAdvisor: actor.advisorName || "",
        internalNotes: "",
        nextFollowupAt: "",
      });
      onNotify(`Logged new lead ${res.referenceCode}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to add lead", "error");
    } finally {
      setSavingId(null);
    }
  }

  async function handleDeleteConfirmed(lead: LeadRecord) {
    setSavingId(lead.id);
    try {
      await deleteLeadRecord({
        headers: { Authorization: `Bearer ${token}` },
        data: { token, id: lead.id },
      });
      if (selectedLeadId === lead.id) setSelectedLeadId(null);
      setSelectedIds((curr) => curr.filter((x) => x !== lead.id));
      setConfirmDeleteId(null);
      await onReload();
      onNotify(`Removed lead ${lead.referenceCode}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to delete lead", "error");
    } finally {
      setSavingId(null);
    }
  }

  function exportCsv() {
    const header = [
      "Reference",
      "Created",
      "Name",
      "Country of Origin",
      "Destination",
      "Program",
      "Intake",
      "Channel",
      "Contact",
      "Status",
      "Priority",
      "Advisor",
      "Next Follow-up",
      "Questions",
      "Internal Notes",
    ];
    const escape = (val: string) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = filtered.map((l) =>
      [
        l.referenceCode,
        l.createdAt,
        l.leadName,
        l.countryOfOrigin,
        l.destination,
        l.programTitle,
        l.intakePlan,
        l.preferredChannel,
        l.contactHandle,
        l.status,
        l.priority,
        l.assignedAdvisor,
        l.nextFollowupAt ?? "",
        l.questions,
        l.internalNotes,
      ]
        .map(escape)
        .join(","),
    );
    const csv = [header.map(escape).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cigma-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="adm-stack">
      <div className="adm-kpi-strip">
        <div className="adm-kpi">
          <span>Total leads</span>
          <strong>{leads.length}</strong>
        </div>
        <div className="adm-kpi">
          <span>New inquiries</span>
          <strong>{leads.filter((l) => l.status === "new").length}</strong>
        </div>
        <div className="adm-kpi">
          <span>In follow-up</span>
          <strong>
            {leads.filter((l) => l.status === "contacted" || l.status === "qualified").length}
          </strong>
        </div>
        <div className="adm-kpi">
          <span>Applied / active</span>
          <strong>{leads.filter((l) => l.status === "applied").length}</strong>
        </div>
        <div className="adm-kpi">
          <span>Follow-ups due</span>
          <strong className={dueCount > 0 ? "adm-danger-text" : undefined}>{dueCount}</strong>
        </div>
      </div>

      {showCharts ? <AnalyticsCharts analytics={analytics} mode="leads" /> : null}

      <div className="adm-toolbar">
        <div className="adm-scope-bar">
          <div className="adm-seg-group" role="group" aria-label="Quick lead scope">
            <button
              type="button"
              className={quickScope === "all" ? "adm-seg-btn is-on" : "adm-seg-btn"}
              onClick={() => {
                setQuickScope("all");
                setPage(1);
              }}
            >
              All ({leads.length})
            </button>
            <button
              type="button"
              className={quickScope === "mine" ? "adm-seg-btn is-on" : "adm-seg-btn"}
              onClick={() => {
                setQuickScope("mine");
                setPage(1);
              }}
            >
              My Leads ({myCount})
            </button>
            <button
              type="button"
              className={quickScope === "due" ? "adm-seg-btn is-on" : "adm-seg-btn"}
              onClick={() => {
                setQuickScope("due");
                setPage(1);
              }}
            >
              Due Follow-ups ({dueCount})
            </button>
          </div>

          <div className="adm-seg-group" role="group" aria-label="Lead view mode">
            <button
              type="button"
              className={viewMode === "table" ? "adm-seg-btn is-on" : "adm-seg-btn"}
              onClick={() => setViewMode("table")}
            >
              <Table2 aria-hidden="true" />
              Table
            </button>
            <button
              type="button"
              className={viewMode === "kanban" ? "adm-seg-btn is-on" : "adm-seg-btn"}
              onClick={() => setViewMode("kanban")}
            >
              <Columns3 aria-hidden="true" />
              Pipeline
            </button>
          </div>
        </div>

        <div className="adm-toolbar-controls">
          <button
            type="button"
            className="btn btn-line adm-btn-sm"
            onClick={() => setShowCharts((v) => !v)}
          >
            <BarChart3 aria-hidden="true" />
            {showCharts ? "Hide charts" : "Show charts"}
          </button>
          <button type="button" className="btn btn-line adm-btn-sm" onClick={exportCsv}>
            <Download aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            className="btn btn-primary adm-btn-sm"
            onClick={() => setShowAddForm((v) => !v)}
          >
            <Plus aria-hidden="true" />
            {showAddForm ? "Close form" : "Add lead"}
          </button>
        </div>
      </div>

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
            placeholder="Search reference, student name, handle, advisor, or program..."
          />
        </label>
        <div className="adm-toolbar-controls">
          <select
            className="adm-select"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | LeadStatus);
              setPage(1);
            }}
          >
            <option value="all">All statuses</option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <select
            className="adm-select"
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value as "all" | LeadPriority);
              setPage(1);
            }}
          >
            <option value="all">All priorities</option>
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label} priority
              </option>
            ))}
          </select>
          <select
            className="adm-select"
            aria-label="Filter by destination"
            value={destFilter}
            onChange={(e) => {
              setDestFilter(e.target.value as "all" | "Serbia" | "Georgia" | "Both");
              setPage(1);
            }}
          >
            <option value="all">All destinations</option>
            <option value="Serbia">Serbia</option>
            <option value="Georgia">Georgia</option>
            <option value="Both">Both</option>
          </select>
          <select
            className="adm-select"
            aria-label="Filter by advisor"
            value={advisorFilter}
            onChange={(e) => {
              setAdvisorFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All advisors</option>
            <option value="__unassigned__">Unassigned</option>
            {advisorFilterOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <select
            className="adm-select"
            aria-label="Filter by date range"
            value={dateWindow}
            onChange={(e) => {
              setDateWindow(e.target.value as "all" | "7d" | "30d");
              setPage(1);
            }}
          >
            <option value="all">All dates</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
          <select
            className="adm-select"
            aria-label="Sort leads by"
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [k, d] = e.target.value.split(":") as [SortKey, "asc" | "desc"];
              setSortBy(k);
              setSortDir(d);
            }}
          >
            <option value="date:desc">Newest first</option>
            <option value="date:asc">Oldest first</option>
            <option value="priority:desc">Highest priority</option>
            <option value="status:asc">Pipeline stage</option>
            <option value="destination:asc">Destination (A–Z)</option>
            <option value="name:asc">Applicant name (A–Z)</option>
          </select>
        </div>
      </div>

      {showAddForm ? (
        <form className="adm-card adm-stack" onSubmit={handleCreateLead}>
          <div className="adm-card-head">
            <h3>Record manual student lead</h3>
            <button
              type="button"
              className="adm-icon-btn"
              onClick={() => setShowAddForm(false)}
              aria-label="Close form"
            >
              <X aria-hidden="true" />
            </button>
          </div>
          <div className="adm-grid-3">
            <label className="adm-field">
              <span>Applicant name</span>
              <input
                required
                type="text"
                value={newLead.leadName}
                onChange={(e) => setNewLead({ ...newLead, leadName: e.target.value })}
                placeholder="Full name"
              />
            </label>
            <label className="adm-field">
              <span>Origin country / city</span>
              <input
                type="text"
                value={newLead.countryOfOrigin}
                onChange={(e) => setNewLead({ ...newLead, countryOfOrigin: e.target.value })}
                placeholder="e.g., Lagos, Nigeria"
              />
            </label>
            <label className="adm-field">
              <span>Destination</span>
              <select
                value={newLead.destination}
                onChange={(e) =>
                  setNewLead({
                    ...newLead,
                    destination: e.target.value as "Serbia" | "Georgia" | "Both",
                  })
                }
              >
                <option value="Serbia">Serbia</option>
                <option value="Georgia">Georgia</option>
                <option value="Both">Both</option>
              </select>
            </label>
            <label className="adm-field">
              <span>Target program</span>
              <select
                value={newLead.programTitle}
                onChange={(e) => setNewLead({ ...newLead, programTitle: e.target.value })}
              >
                <option value="">General guidance inquiry</option>
                {programTitles.map((title) => (
                  <option key={title} value={title}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field">
              <span>Reply channel</span>
              <select
                value={newLead.preferredChannel}
                onChange={(e) =>
                  setNewLead({
                    ...newLead,
                    preferredChannel: e.target.value as "email" | "whatsapp" | "phone",
                  })
                }
              >
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="phone">Phone</option>
              </select>
            </label>
            <label className="adm-field">
              <span>Contact handle</span>
              <input
                type="text"
                value={newLead.contactHandle}
                onChange={(e) => setNewLead({ ...newLead, contactHandle: e.target.value })}
                placeholder="Email or +phone"
              />
            </label>
          </div>
          <div className="adm-grid-3">
            <label className="adm-field">
              <span>Status</span>
              <select
                value={newLead.status}
                onChange={(e) => setNewLead({ ...newLead, status: e.target.value as LeadStatus })}
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field">
              <span>Priority</span>
              <select
                value={newLead.priority}
                onChange={(e) =>
                  setNewLead({ ...newLead, priority: e.target.value as LeadPriority })
                }
              >
                {PRIORITY_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field">
              <span>Assigned advisor</span>
              <select
                value={newLead.assignedAdvisor}
                onChange={(e) => setNewLead({ ...newLead, assignedAdvisor: e.target.value })}
              >
                <option value="">Unassigned</option>
                {advisorNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="adm-grid-2">
            <label className="adm-field">
              <span>Inquiry summary / study goals</span>
              <textarea
                required
                rows={2}
                value={newLead.questions}
                onChange={(e) => setNewLead({ ...newLead, questions: e.target.value })}
                placeholder="Summary of student inquiry..."
              />
            </label>
            <label className="adm-field">
              <span>Initial follow-up date (optional)</span>
              <input
                type="date"
                value={newLead.nextFollowupAt}
                onChange={(e) => setNewLead({ ...newLead, nextFollowupAt: e.target.value })}
              />
            </label>
          </div>
          <div className="adm-actions">
            <button type="submit" className="btn btn-primary adm-btn-sm" disabled={savingId === -1}>
              Save manual lead
            </button>
          </div>
        </form>
      ) : null}

      {selectedIds.length > 0 && viewMode === "table" ? (
        <div className="adm-bulk-bar">
          <strong>{selectedIds.length} selected</strong>
          <div className="adm-toolbar-controls">
            <select
              className="adm-select"
              aria-label="Bulk status"
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as "" | LeadStatus)}
            >
              <option value="">Set status...</option>
              {STATUS_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              className="adm-select"
              aria-label="Bulk priority"
              value={bulkPriority}
              onChange={(e) => setBulkPriority(e.target.value as "" | LeadPriority)}
            >
              <option value="">Set priority...</option>
              {PRIORITY_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              className="adm-select"
              aria-label="Bulk assign advisor"
              value={bulkAdvisor}
              onChange={(e) => setBulkAdvisor(e.target.value)}
            >
              <option value="">Assign advisor...</option>
              <option value="__unassign__">Unassign</option>
              {advisorNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-primary adm-btn-sm"
              disabled={savingId === -2}
              onClick={handleApplyBulk}
            >
              Apply to {selectedIds.length}
            </button>
            <button
              type="button"
              className="btn btn-line adm-btn-sm"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </button>
          </div>
        </div>
      ) : null}

      {viewMode === "kanban" ? (
        <div className="adm-kanban">
          {STATUS_OPTIONS.map((col) => {
            const colLeads = filtered.filter((l) => l.status === col.id);
            return (
              <section
                key={col.id}
                className="adm-kanban-col"
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedLeadId === null) return;
                  const targetLead = leads.find((l) => l.id === draggedLeadId);
                  setDraggedLeadId(null);
                  if (targetLead && targetLead.status !== col.id) {
                    void handleQuickChange(targetLead, { status: col.id });
                  }
                }}
              >
                <header className="adm-kanban-head">
                  <span className={`adm-stage-dot adm-dot-${col.id}`} aria-hidden="true" />
                  <strong>{col.label}</strong>
                  <span className="adm-mono adm-sub">{colLeads.length}</span>
                </header>

                <div className="adm-kanban-list">
                  {colLeads.length === 0 ? (
                    <p className="adm-kanban-empty">No leads in {col.label.toLowerCase()}</p>
                  ) : (
                    colLeads.map((lead) => {
                      const overdue = isFollowupOverdue(lead);
                      const due = isFollowupDue(lead);
                      return (
                        <article
                          key={lead.id}
                          draggable
                          onDragStart={() => setDraggedLeadId(lead.id)}
                          onDragEnd={() => setDraggedLeadId(null)}
                          className={
                            selectedLeadId === lead.id
                              ? "adm-kanban-card is-selected"
                              : "adm-kanban-card"
                          }
                        >
                          <button
                            type="button"
                            className="adm-kanban-card-btn"
                            onClick={() => setSelectedLeadId(lead.id)}
                          >
                            <div className="adm-kanban-meta">
                              <span className="adm-mono">{lead.referenceCode}</span>
                              <span aria-hidden="true">·</span>
                              <span className={`adm-priority-${lead.priority}`}>
                                {lead.priority}
                              </span>
                            </div>
                            <strong>{lead.leadName || "Anonymous applicant"}</strong>
                            <span className="adm-sub">
                              {lead.destination}
                              {lead.programTitle ? ` · ${lead.programTitle}` : ""}
                            </span>
                            <div className="adm-kanban-foot">
                              <span>{lead.assignedAdvisor || "Unassigned"}</span>
                              {lead.nextFollowupAt ? (
                                <span
                                  className={
                                    overdue || due ? "adm-danger-text adm-mono" : "adm-mono"
                                  }
                                >
                                  <CalendarClock
                                    aria-hidden="true"
                                    style={{ width: "0.75rem", height: "0.75rem", display: "inline", marginRight: "0.2rem" }}
                                  />
                                  {new Date(lead.nextFollowupAt).toLocaleDateString()}
                                </span>
                              ) : null}
                            </div>
                          </button>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="adm-table-card">
          {filtered.length === 0 ? (
            <div className="adm-empty">
              <p>No leads match the current filters.</p>
              <button
                type="button"
                className="btn btn-line adm-btn-sm"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setPriorityFilter("all");
                  setDestFilter("all");
                  setAdvisorFilter("all");
                  setDateWindow("all");
                  setQuickScope("all");
                  setPage(1);
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <>
              <div className="table-wrap adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th style={{ width: "2.5rem" }}>
                        <input
                          type="checkbox"
                          aria-label="Select all leads on this page"
                          checked={
                            pagedLeads.length > 0 &&
                            pagedLeads.every((l) => selectedIds.includes(l.id))
                          }
                          onChange={toggleSelectAllPage}
                        />
                      </th>
                      <th>
                        <button
                          type="button"
                          className="adm-th-btn"
                          onClick={() => toggleSort("name")}
                        >
                          Applicant / Ref <ArrowDownUp aria-hidden="true" />
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          className="adm-th-btn"
                          onClick={() => toggleSort("destination")}
                        >
                          Destination &amp; Program <ArrowDownUp aria-hidden="true" />
                        </button>
                      </th>
                      <th>Advisor &amp; Follow-up</th>
                      <th>
                        <button
                          type="button"
                          className="adm-th-btn"
                          onClick={() => toggleSort("status")}
                        >
                          Stage <ArrowDownUp aria-hidden="true" />
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          className="adm-th-btn"
                          onClick={() => toggleSort("priority")}
                        >
                          Priority <ArrowDownUp aria-hidden="true" />
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          className="adm-th-btn"
                          onClick={() => toggleSort("date")}
                        >
                          Submitted <ArrowDownUp aria-hidden="true" />
                        </button>
                      </th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedLeads.map((lead) => {
                      const isSelected = selectedLeadId === lead.id;
                      const isChecked = selectedIds.includes(lead.id);
                      const due = isFollowupDue(lead);
                      return (
                        <tr key={lead.id} className={isSelected ? "is-selected" : undefined}>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Select ${lead.referenceCode}`}
                              checked={isChecked}
                              onChange={() => toggleRowSelect(lead.id)}
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="adm-row-link"
                              onClick={() => setSelectedLeadId(lead.id)}
                            >
                              <strong>{lead.leadName || "Anonymous applicant"}</strong>
                            </button>
                            <span className="adm-sub">
                              {lead.referenceCode}
                              {lead.countryOfOrigin ? ` · ${lead.countryOfOrigin}` : ""}
                              {lead.contactHandle ? ` · ${lead.contactHandle}` : ""}
                            </span>
                          </td>
                          <td>
                            <strong>{lead.destination}</strong>
                            <span className="adm-sub">
                              {lead.programTitle || "General guidance"}
                            </span>
                          </td>
                          <td>
                            <span>{lead.assignedAdvisor || "Unassigned"}</span>
                            <span className={due ? "adm-sub adm-danger-text" : "adm-sub"}>
                              {lead.nextFollowupAt
                                ? `Follow-up: ${new Date(lead.nextFollowupAt).toLocaleDateString()}`
                                : "No follow-up set"}
                            </span>
                          </td>
                          <td>
                            <div className="adm-stage-cell">
                              <span
                                className={`adm-stage-dot adm-dot-${lead.status}`}
                                aria-hidden="true"
                              />
                              <select
                                className={`adm-inline-select adm-status-${lead.status}`}
                                aria-label={`Status for ${lead.referenceCode}`}
                                value={lead.status}
                                disabled={savingId === lead.id}
                                onChange={(e) =>
                                  void handleQuickChange(lead, {
                                    status: e.target.value as LeadStatus,
                                  })
                                }
                              >
                                {STATUS_OPTIONS.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>
                          <td>
                            <select
                              className={`adm-inline-select adm-priority-${lead.priority}`}
                              aria-label={`Priority for ${lead.referenceCode}`}
                              value={lead.priority}
                              disabled={savingId === lead.id}
                              onChange={(e) =>
                                void handleQuickChange(lead, {
                                  priority: e.target.value as LeadPriority,
                                })
                              }
                            >
                              {PRIORITY_OPTIONS.map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="adm-mono">
                            {new Date(lead.createdAt).toLocaleDateString()}
                          </td>
                          <td>
                            {confirmDeleteId === lead.id ? (
                              <div className="adm-row-actions">
                                <button
                                  type="button"
                                  className="table-link-btn adm-danger-text"
                                  disabled={savingId === lead.id}
                                  onClick={() => void handleDeleteConfirmed(lead)}
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  className="table-link-btn"
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="adm-row-actions">
                                <button
                                  type="button"
                                  className="table-link-btn"
                                  onClick={() => setSelectedLeadId(lead.id)}
                                >
                                  Open
                                </button>
                                <button
                                  type="button"
                                  className="adm-icon-btn adm-danger-text"
                                  aria-label={`Delete ${lead.referenceCode}`}
                                  disabled={savingId === lead.id}
                                  onClick={() => setConfirmDeleteId(lead.id)}
                                >
                                  <Trash2 aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="adm-pagination">
                <span className="adm-sub">
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} leads
                </span>
                <div className="adm-actions">
                  <button
                    type="button"
                    className="btn btn-line adm-btn-sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft aria-hidden="true" />
                    Previous
                  </button>
                  <span className="adm-mono" style={{ alignSelf: "center", fontSize: "0.85rem" }}>
                    Page {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-line adm-btn-sm"
                    disabled={safePage >= totalPages}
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
      )}

      {selectedLead ? (
        <LeadDrawer
          token={token}
          lead={selectedLead}
          programs={programs}
          advisors={advisors}
          actor={actor}
          onClose={() => setSelectedLeadId(null)}
          onReload={onReload}
          onNotify={onNotify}
        />
      ) : null}
    </div>
  );
}
