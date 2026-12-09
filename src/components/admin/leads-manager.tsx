import { useMemo, useState } from "react";
import { ArrowDownUp, Download, Plus, Search, Trash2, X } from "lucide-react";
import {
  createManualLead,
  deleteLeadRecord,
  updateLeadRecord,
} from "@/lib/backoffice";
import type { LeadPriority, LeadRecord, LeadStatus } from "@/lib/cms-types";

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

type SortKey = "date" | "priority" | "status" | "destination" | "name";

export function LeadsManager({
  token,
  leads,
  onReload,
  onNotify,
}: {
  token: string;
  leads: LeadRecord[];
  onReload: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | LeadStatus>("all");
  const [destFilter, setDestFilter] = useState<"all" | "Serbia" | "Georgia" | "Both">("all");
  const [sortBy, setSortBy] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [selectedLead, setSelectedLead] = useState<LeadRecord | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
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
    assignedAdvisor: "",
    internalNotes: "",
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    const list = leads.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (destFilter !== "all" && item.destination !== destFilter) return false;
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
  }, [leads, search, statusFilter, destFilter, sortBy, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortBy === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(key);
      setSortDir(key === "name" || key === "destination" ? "asc" : "desc");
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
        },
      });
      await onReload();
      if (selectedLead?.id === lead.id) {
        setSelectedLead({ ...lead, ...patch });
      }
      onNotify(`Updated ${lead.referenceCode}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to update lead");
    } finally {
      setSavingId(null);
    }
  }

  async function handleSaveDetail(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedLead) return;
    setSavingId(selectedLead.id);
    try {
      await updateLeadRecord({
        headers: { Authorization: `Bearer ${token}` },
        data: {
          token,
          id: selectedLead.id,
          leadName: selectedLead.leadName,
          countryOfOrigin: selectedLead.countryOfOrigin,
          destination: (selectedLead.destination as "Serbia" | "Georgia" | "Both") || "Both",
          programTitle: selectedLead.programTitle,
          intakePlan: selectedLead.intakePlan,
          preferredChannel:
            (selectedLead.preferredChannel as "email" | "whatsapp" | "phone") || "email",
          contactHandle: selectedLead.contactHandle,
          status: selectedLead.status,
          priority: selectedLead.priority,
          assignedAdvisor: selectedLead.assignedAdvisor,
          internalNotes: selectedLead.internalNotes,
        },
      });
      await onReload();
      onNotify(`Saved details for ${selectedLead.referenceCode}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to save lead details");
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
        data: { token, ...newLead },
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
        assignedAdvisor: "",
        internalNotes: "",
      });
      onNotify(`Logged new lead ${res.referenceCode}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to add lead");
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(lead: LeadRecord) {
    setSavingId(lead.id);
    try {
      await deleteLeadRecord({
        headers: { Authorization: `Bearer ${token}` },
        data: { token, id: lead.id },
      });
      if (selectedLead?.id === lead.id) setSelectedLead(null);
      await onReload();
      onNotify(`Removed lead ${lead.referenceCode}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to delete lead");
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
          <strong>{leads.filter((l) => l.status === "contacted" || l.status === "qualified").length}</strong>
        </div>
        <div className="adm-kpi">
          <span>Applied / active</span>
          <strong>{leads.filter((l) => l.status === "applied").length}</strong>
        </div>
      </div>

      <div className="adm-toolbar">
        <label className="adm-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, student name, handle, advisor, or program..."
          />
        </label>
        <div className="adm-toolbar-controls">
          <select
            className="adm-select"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | LeadStatus)}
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
            aria-label="Filter by destination"
            value={destFilter}
            onChange={(e) =>
              setDestFilter(e.target.value as "all" | "Serbia" | "Georgia" | "Both")
            }
          >
            <option value="all">All destinations</option>
            <option value="Serbia">Serbia</option>
            <option value="Georgia">Georgia</option>
            <option value="Both">Both</option>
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

      {showAddForm ? (
        <form className="adm-card adm-form-grid" onSubmit={handleCreateLead}>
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
              <input
                type="text"
                value={newLead.programTitle}
                onChange={(e) => setNewLead({ ...newLead, programTitle: e.target.value })}
                placeholder="e.g., General Medicine — EU Tbilisi"
              />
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
                placeholder="Email or WhatsApp"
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
              <input
                type="text"
                value={newLead.assignedAdvisor}
                onChange={(e) => setNewLead({ ...newLead, assignedAdvisor: e.target.value })}
                placeholder="Advisor name"
              />
            </label>
          </div>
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
          <div className="adm-actions">
            <button type="submit" className="btn btn-primary adm-btn-sm" disabled={savingId === -1}>
              Save manual lead
            </button>
          </div>
        </form>
      ) : null}

      <div className={selectedLead ? "adm-split" : undefined}>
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
                  setDestFilter("all");
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="table-wrap adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>
                      <button type="button" className="adm-th-btn" onClick={() => toggleSort("name")}>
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
                    <th>Contact</th>
                    <th>
                      <button
                        type="button"
                        className="adm-th-btn"
                        onClick={() => toggleSort("status")}
                      >
                        Status <ArrowDownUp aria-hidden="true" />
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
                      <button type="button" className="adm-th-btn" onClick={() => toggleSort("date")}>
                        Submitted <ArrowDownUp aria-hidden="true" />
                      </button>
                    </th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((lead) => {
                    const isSelected = selectedLead?.id === lead.id;
                    return (
                      <tr key={lead.id} className={isSelected ? "is-selected" : undefined}>
                        <td>
                          <strong>{lead.leadName || "Anonymous applicant"}</strong>
                          <span className="adm-sub">
                            {lead.referenceCode}
                            {lead.countryOfOrigin ? ` · ${lead.countryOfOrigin}` : ""}
                          </span>
                        </td>
                        <td>
                          <strong>{lead.destination}</strong>
                          <span className="adm-sub">
                            {lead.programTitle || "General guidance"}
                          </span>
                        </td>
                        <td>
                          <span>{lead.preferredChannel}</span>
                          <span className="adm-sub">{lead.contactHandle || "Share later"}</span>
                        </td>
                        <td>
                          <select
                            className={`adm-inline-select adm-status-${lead.status}`}
                            aria-label={`Status for ${lead.referenceCode}`}
                            value={lead.status}
                            disabled={savingId === lead.id}
                            onChange={(e) =>
                              handleQuickChange(lead, { status: e.target.value as LeadStatus })
                            }
                          >
                            {STATUS_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <select
                            className={`adm-inline-select adm-priority-${lead.priority}`}
                            aria-label={`Priority for ${lead.referenceCode}`}
                            value={lead.priority}
                            disabled={savingId === lead.id}
                            onChange={(e) =>
                              handleQuickChange(lead, { priority: e.target.value as LeadPriority })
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
                          <div className="adm-row-actions">
                            <button
                              type="button"
                              className="table-link-btn"
                              onClick={() => setSelectedLead(lead)}
                            >
                              Manage
                            </button>
                            <button
                              type="button"
                              className="adm-icon-btn adm-danger-text"
                              aria-label={`Delete ${lead.referenceCode}`}
                              disabled={savingId === lead.id}
                              onClick={() => handleDelete(lead)}
                            >
                              <Trash2 aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {selectedLead ? (
          <form className="adm-card adm-inspector" onSubmit={handleSaveDetail}>
            <div className="adm-card-head">
              <div>
                <p className="eyebrow">Lead record</p>
                <h3>{selectedLead.referenceCode}</h3>
              </div>
              <button
                type="button"
                className="adm-icon-btn"
                onClick={() => setSelectedLead(null)}
                aria-label="Close lead editor"
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <div className="adm-grid-2">
              <label className="adm-field">
                <span>Applicant name</span>
                <input
                  type="text"
                  value={selectedLead.leadName}
                  onChange={(e) =>
                    setSelectedLead({ ...selectedLead, leadName: e.target.value })
                  }
                />
              </label>
              <label className="adm-field">
                <span>Country / city of origin</span>
                <input
                  type="text"
                  value={selectedLead.countryOfOrigin}
                  onChange={(e) =>
                    setSelectedLead({ ...selectedLead, countryOfOrigin: e.target.value })
                  }
                />
              </label>
              <label className="adm-field">
                <span>Pipeline status</span>
                <select
                  value={selectedLead.status}
                  onChange={(e) =>
                    setSelectedLead({ ...selectedLead, status: e.target.value as LeadStatus })
                  }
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
                  value={selectedLead.priority}
                  onChange={(e) =>
                    setSelectedLead({ ...selectedLead, priority: e.target.value as LeadPriority })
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
                <span>Destination</span>
                <select
                  value={selectedLead.destination}
                  onChange={(e) => setSelectedLead({ ...selectedLead, destination: e.target.value })}
                >
                  <option value="Serbia">Serbia</option>
                  <option value="Georgia">Georgia</option>
                  <option value="Both">Both</option>
                </select>
              </label>
              <label className="adm-field">
                <span>Assigned advisor</span>
                <input
                  type="text"
                  value={selectedLead.assignedAdvisor}
                  onChange={(e) =>
                    setSelectedLead({ ...selectedLead, assignedAdvisor: e.target.value })
                  }
                  placeholder="Advisor name"
                />
              </label>
            </div>

            <label className="adm-field">
              <span>Program title</span>
              <input
                type="text"
                value={selectedLead.programTitle}
                onChange={(e) =>
                  setSelectedLead({ ...selectedLead, programTitle: e.target.value })
                }
              />
            </label>

            <div className="adm-grid-2">
              <label className="adm-field">
                <span>Preferred channel</span>
                <select
                  value={selectedLead.preferredChannel}
                  onChange={(e) =>
                    setSelectedLead({ ...selectedLead, preferredChannel: e.target.value })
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
                  value={selectedLead.contactHandle}
                  onChange={(e) =>
                    setSelectedLead({ ...selectedLead, contactHandle: e.target.value })
                  }
                />
              </label>
            </div>

            <div className="adm-field">
              <span>Submitted questions</span>
              <div className="adm-readonly-box">{selectedLead.questions}</div>
            </div>

            <label className="adm-field">
              <span>Internal advisor notes</span>
              <textarea
                rows={4}
                value={selectedLead.internalNotes}
                onChange={(e) =>
                  setSelectedLead({ ...selectedLead, internalNotes: e.target.value })
                }
                placeholder="Document check status, follow-up call date, fee quote sent..."
              />
            </label>

            <div className="adm-actions">
              <button
                type="submit"
                className="btn btn-primary adm-btn-sm"
                disabled={savingId === selectedLead.id}
              >
                Save lead changes
              </button>
              <button
                type="button"
                className="btn btn-line adm-btn-sm adm-danger-text"
                disabled={savingId === selectedLead.id}
                onClick={() => handleDelete(selectedLead)}
              >
                Delete lead
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
}
