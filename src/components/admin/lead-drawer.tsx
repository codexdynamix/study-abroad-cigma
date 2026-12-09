import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  Check,
  CheckSquare,
  Copy,
  Eye,
  Mail,
  MessageCircle,
  MessageSquarePlus,
  Phone,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  addLeadActivity,
  deleteLeadRecord,
  getLeadTimeline,
  updateLeadRecord,
  type SessionActor,
} from "@/lib/backoffice";
import type {
  AdvisorAccountRecord,
  CmsProgram,
  LeadActivityRecord,
  LeadChecklistState,
  LeadPriority,
  LeadRecord,
  LeadStatus,
  VisitorLogRecord,
} from "@/lib/cms-types";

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

function getChecklistItems(destination: string): { id: string; label: string }[] {
  const isGeorgia = destination === "Georgia";
  const isSerbia = destination === "Serbia";
  return [
    { id: "diploma", label: "Passport & academic transcripts verified" },
    { id: "legalization", label: "Apostille / notarized translations ready" },
    {
      id: "recognition",
      label: isGeorgia
        ? "EQE & Ministry of Education approval"
        : isSerbia
          ? "ENIC/NARIC diploma recognition filed"
          : "Qualification recognition (ENIC/NARIC or EQE)",
    },
    { id: "language", label: "English proficiency / interview readiness" },
    { id: "budget", label: "Tuition & Year-1 living budget confirmed" },
    {
      id: "visa",
      label: isGeorgia
        ? "Georgian D3 visa & TRC residence plan"
        : isSerbia
          ? "Serbian D-type visa & Beli Karton plan"
          : "Study visa & temporary residence steps",
    },
  ];
}

function buildTemplates(lead: LeadRecord): { id: string; label: string; body: string }[] {
  const name = lead.leadName || "there";
  const prog = lead.programTitle || `your ${lead.destination} study inquiry`;
  return [
    {
      id: "initial",
      label: "Initial greeting & checklist",
      body: `Hello ${name},\n\nThank you for contacting Cigma Educational Consultants (Ref: ${lead.referenceCode}) regarding ${prog} for the ${lead.intakePlan} intake.\n\nTo prepare your admissions review, please confirm your highest completed academic qualification and nationality so we can share the exact document recognition and visa timeline.\n\nBest regards,\nCigma Admissions Advisory`,
    },
    {
      id: "tuition",
      label: "Tuition & intake confirmation",
      body: `Hello ${name},\n\nFollowing up on reference ${lead.referenceCode}: we have prepared the current tuition schedule and estimated Year-1 living breakdown for ${prog}.\n\nLet us know your preferred time for a brief call so we can walk through official university deadlines and direct payment steps.\n\nBest regards,\nCigma Admissions Advisory`,
    },
    {
      id: "visa",
      label: "Visa & arrival next steps",
      body: `Hello ${name},\n\nRegarding your ${lead.destination} study plan (Ref: ${lead.referenceCode}), here is a quick reminder to prepare your legalized transcripts and check embassy visa appointment slots early ahead of the ${lead.intakePlan} intake.\n\nReply anytime if you need help reviewing your readiness checklist.\n\nBest regards,\nCigma Admissions Advisory`,
    },
  ];
}

function cleanPhoneDigits(handle: string): string {
  return handle.replace(/[^0-9+]/g, "").replace(/^\+/, "");
}

function formatDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function LeadDrawer({
  token,
  lead,
  programs,
  advisors,
  actor,
  onClose,
  onReload,
  onNotify,
}: {
  token: string;
  lead: LeadRecord;
  programs: CmsProgram[];
  advisors: AdvisorAccountRecord[];
  actor: SessionActor;
  onClose: () => void;
  onReload: () => Promise<void>;
  onNotify: (msg: string, tone?: "info" | "error") => void;
}) {
  const [draft, setDraft] = useState<LeadRecord>(lead);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [activities, setActivities] = useState<LeadActivityRecord[]>([]);
  const [journey, setJourney] = useState<VisitorLogRecord[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [noteType, setNoteType] = useState<"note" | "outreach" | "followup">("note");
  const [addingNote, setAddingNote] = useState(false);
  const [templateId, setTemplateId] = useState("initial");
  const [copiedTpl, setCopiedTpl] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"details" | "checklist" | "timeline">("details");

  useEffect(() => {
    setDraft(lead);
    setConfirmDelete(false);
    setConfirmDiscard(false);
  }, [lead]);

  const isDirty = useMemo(() => {
    return (
      draft.leadName !== lead.leadName ||
      draft.countryOfOrigin !== lead.countryOfOrigin ||
      draft.destination !== lead.destination ||
      draft.programTitle !== lead.programTitle ||
      draft.intakePlan !== lead.intakePlan ||
      draft.preferredChannel !== lead.preferredChannel ||
      draft.contactHandle !== lead.contactHandle ||
      draft.status !== lead.status ||
      draft.priority !== lead.priority ||
      draft.assignedAdvisor !== lead.assignedAdvisor ||
      draft.internalNotes !== lead.internalNotes ||
      (draft.nextFollowupAt ?? "") !== (lead.nextFollowupAt ?? "") ||
      JSON.stringify(draft.checklist) !== JSON.stringify(lead.checklist)
    );
  }, [draft, lead]);

  const loadTimeline = async () => {
    setTimelineLoading(true);
    try {
      const res = await getLeadTimeline({
        headers: { Authorization: `Bearer ${token}` },
        data: {
          token,
          inquiryId: lead.id,
          visitorSessionId: lead.visitorSessionId,
        },
      });
      setActivities(res.activities);
      setJourney(res.visitorJourney);
    } catch {
      // Keep drawer usable even if timeline fails
    } finally {
      setTimelineLoading(false);
    }
  };

  useEffect(() => {
    void loadTimeline();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id, lead.visitorSessionId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isDirty) setConfirmDiscard(true);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isDirty, onClose]);

  const programOptions = useMemo(() => {
    const titles = programs.map((p) => `${p.faculty} — ${p.university} (${p.city})`);
    if (draft.programTitle && !titles.includes(draft.programTitle)) {
      return [draft.programTitle, ...titles];
    }
    return titles;
  }, [programs, draft.programTitle]);

  const advisorOptions = useMemo(() => {
    const names = advisors.filter((a) => a.active).map((a) => a.name);
    if (actor.advisorName && !names.includes(actor.advisorName)) {
      names.unshift(actor.advisorName);
    }
    if (draft.assignedAdvisor && !names.includes(draft.assignedAdvisor)) {
      names.push(draft.assignedAdvisor);
    }
    return [...new Set(names)];
  }, [advisors, actor.advisorName, draft.assignedAdvisor]);

  const checklistItems = useMemo(() => getChecklistItems(draft.destination), [draft.destination]);
  const completedCount = checklistItems.filter((item) => Boolean(draft.checklist[item.id])).length;

  const templates = useMemo(() => buildTemplates(draft), [draft]);
  const activeTemplate = templates.find((t) => t.id === templateId) ?? templates[0];

  const handle = draft.contactHandle.trim();
  const isEmailHandle = handle.includes("@");
  const phoneDigits = cleanPhoneDigits(handle);
  const hasPhoneHandle = phoneDigits.length >= 7 && !isEmailHandle;

  function requestClose() {
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  async function handleSave(event?: React.FormEvent) {
    event?.preventDefault();
    setSaving(true);
    try {
      await updateLeadRecord({
        headers: { Authorization: `Bearer ${token}` },
        data: {
          token,
          id: draft.id,
          leadName: draft.leadName,
          countryOfOrigin: draft.countryOfOrigin,
          destination: (draft.destination as "Serbia" | "Georgia" | "Both") || "Both",
          programTitle: draft.programTitle,
          intakePlan: draft.intakePlan,
          preferredChannel: (draft.preferredChannel as "email" | "whatsapp" | "phone") || "email",
          contactHandle: draft.contactHandle,
          status: draft.status,
          priority: draft.priority,
          assignedAdvisor: draft.assignedAdvisor,
          internalNotes: draft.internalNotes,
          nextFollowupAt: draft.nextFollowupAt,
          checklist: draft.checklist,
        },
      });
      await onReload();
      await loadTimeline();
      setConfirmDiscard(false);
      onNotify(`Saved changes for ${draft.referenceCode}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to save lead", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteConfirmed() {
    setSaving(true);
    try {
      await deleteLeadRecord({
        headers: { Authorization: `Bearer ${token}` },
        data: { token, id: draft.id },
      });
      await onReload();
      onNotify(`Removed lead ${draft.referenceCode}`);
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to delete lead", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddActivity(e: React.FormEvent) {
    e.preventDefault();
    if (noteText.trim().length < 2) return;
    setAddingNote(true);
    try {
      const created = await addLeadActivity({
        headers: { Authorization: `Bearer ${token}` },
        data: {
          token,
          inquiryId: draft.id,
          activityType: noteType,
          summary: noteText.trim(),
        },
      });
      setActivities((prev) => [created, ...prev]);
      setNoteText("");
      onNotify("Activity logged to timeline");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to add activity", "error");
    } finally {
      setAddingNote(false);
    }
  }

  async function handleLogOutreach(channelLabel: string) {
    try {
      const created = await addLeadActivity({
        headers: { Authorization: `Bearer ${token}` },
        data: {
          token,
          inquiryId: draft.id,
          activityType: "outreach",
          summary: `Initiated ${channelLabel} outreach (${activeTemplate.label})`,
        },
      });
      setActivities((prev) => [created, ...prev]);
    } catch {
      // Non-blocking
    }
  }

  function setFollowupDaysOffset(days: number | null) {
    if (days === null) {
      setDraft((d) => ({ ...d, nextFollowupAt: null }));
      return;
    }
    const target = new Date();
    target.setDate(target.getDate() + days);
    target.setHours(10, 0, 0, 0);
    setDraft((d) => ({ ...d, nextFollowupAt: target.toISOString() }));
  }

  function toggleChecklist(id: string) {
    setDraft((d) => {
      const next: LeadChecklistState = { ...d.checklist, [id]: !d.checklist[id] };
      return { ...d, checklist: next };
    });
  }

  return (
    <div className="adm-drawer-backdrop" role="presentation" onClick={requestClose}>
      <aside
        className="adm-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`Manage lead ${draft.referenceCode}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="adm-drawer-head">
          <div>
            <div className="adm-drawer-kicker">
              <span className="eyebrow" style={{ margin: 0 }}>
                {draft.referenceCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>Submitted {new Date(draft.createdAt).toLocaleDateString()}</span>
              {isDirty ? (
                <>
                  <span aria-hidden="true">·</span>
                  <strong className="adm-dirty-flag">Unsaved changes</strong>
                </>
              ) : null}
            </div>
            <h2>{draft.leadName || "Anonymous applicant"}</h2>
          </div>
          <button
            type="button"
            className="adm-icon-btn"
            onClick={requestClose}
            aria-label="Close lead drawer"
          >
            <X aria-hidden="true" />
          </button>
        </div>

        {confirmDiscard ? (
          <div className="adm-confirm-bar" role="alert">
            <span>You have unsaved edits on this lead. Discard them?</span>
            <div className="adm-actions">
              <button
                type="button"
                className="btn btn-line adm-btn-sm"
                onClick={() => setConfirmDiscard(false)}
              >
                Keep editing
              </button>
              <button
                type="button"
                className="btn btn-line adm-btn-sm adm-danger-text"
                onClick={onClose}
              >
                Discard &amp; close
              </button>
            </div>
          </div>
        ) : null}

        {/* One-Click Outreach Bar */}
        <div className="adm-outreach-bar">
          <div className="adm-outreach-links">
            {isEmailHandle ? (
              <a
                className="btn btn-line adm-btn-sm"
                href={`mailto:${encodeURIComponent(handle)}?subject=${encodeURIComponent(
                  `Cigma Study Abroad — Reference ${draft.referenceCode}`,
                )}&body=${encodeURIComponent(activeTemplate.body)}`}
                onClick={() => void handleLogOutreach("Email")}
              >
                <Mail aria-hidden="true" />
                Email applicant
              </a>
            ) : null}
            {hasPhoneHandle ? (
              <>
                <a
                  className="btn btn-line adm-btn-sm"
                  href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(activeTemplate.body)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleLogOutreach("WhatsApp")}
                >
                  <MessageCircle aria-hidden="true" />
                  WhatsApp
                </a>
                <a
                  className="btn btn-line adm-btn-sm"
                  href={`tel:+${phoneDigits}`}
                  onClick={() => void handleLogOutreach("Phone")}
                >
                  <Phone aria-hidden="true" />
                  Call
                </a>
              </>
            ) : null}
            {!isEmailHandle && !hasPhoneHandle ? (
              <span className="adm-sub">
                Add an email or phone number in Contact Handle to enable 1-click outreach.
              </span>
            ) : null}
          </div>

          <div className="adm-template-row">
            <select
              className="adm-select"
              aria-label="Outreach template"
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  Template: {t.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-line adm-btn-sm"
              onClick={() => {
                window.navigator.clipboard?.writeText(activeTemplate.body).catch(() => {});
                setCopiedTpl(true);
                void handleLogOutreach("Template copied");
                window.setTimeout(() => setCopiedTpl(false), 2000);
              }}
            >
              {copiedTpl ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              {copiedTpl ? "Copied" : "Copy message"}
            </button>
          </div>
        </div>

        {/* Drawer Sub-tabs */}
        <div className="adm-drawer-tabs" role="tablist" aria-label="Lead workspace views">
          <button
            type="button"
            role="tab"
            aria-selected={drawerTab === "details"}
            className={drawerTab === "details" ? "adm-seg-btn is-on" : "adm-seg-btn"}
            onClick={() => setDrawerTab("details")}
          >
            Details &amp; Follow-up
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={drawerTab === "checklist"}
            className={drawerTab === "checklist" ? "adm-seg-btn is-on" : "adm-seg-btn"}
            onClick={() => setDrawerTab("checklist")}
          >
            Checklist ({completedCount}/{checklistItems.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={drawerTab === "timeline"}
            className={drawerTab === "timeline" ? "adm-seg-btn is-on" : "adm-seg-btn"}
            onClick={() => setDrawerTab("timeline")}
          >
            Timeline &amp; Journey ({activities.length + journey.length})
          </button>
        </div>

        <div className="adm-drawer-body">
          {drawerTab === "details" ? (
            <form id="lead-drawer-form" className="adm-stack" onSubmit={handleSave}>
              <div className="adm-grid-2">
                <label className="adm-field">
                  <span>Applicant name</span>
                  <input
                    type="text"
                    value={draft.leadName}
                    onChange={(e) => setDraft({ ...draft, leadName: e.target.value })}
                  />
                </label>
                <label className="adm-field">
                  <span>Origin country / city</span>
                  <input
                    type="text"
                    value={draft.countryOfOrigin}
                    onChange={(e) => setDraft({ ...draft, countryOfOrigin: e.target.value })}
                  />
                </label>
                <label className="adm-field">
                  <span>Pipeline stage</span>
                  <select
                    value={draft.status}
                    onChange={(e) => setDraft({ ...draft, status: e.target.value as LeadStatus })}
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
                    value={draft.priority}
                    onChange={(e) =>
                      setDraft({ ...draft, priority: e.target.value as LeadPriority })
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
                    value={draft.destination}
                    onChange={(e) => setDraft({ ...draft, destination: e.target.value })}
                  >
                    <option value="Serbia">Serbia</option>
                    <option value="Georgia">Georgia</option>
                    <option value="Both">Both</option>
                  </select>
                </label>
                <label className="adm-field">
                  <span>Assigned advisor</span>
                  <div className="adm-inline-field">
                    <select
                      value={draft.assignedAdvisor}
                      onChange={(e) => setDraft({ ...draft, assignedAdvisor: e.target.value })}
                    >
                      <option value="">Unassigned</option>
                      {advisorOptions.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                    {draft.assignedAdvisor !== actor.advisorName ? (
                      <button
                        type="button"
                        className="btn btn-line adm-btn-sm"
                        onClick={() => setDraft({ ...draft, assignedAdvisor: actor.advisorName })}
                      >
                        Me
                      </button>
                    ) : null}
                  </div>
                </label>
              </div>

              <label className="adm-field">
                <span>Target program (synced with live catalog)</span>
                <select
                  value={draft.programTitle}
                  onChange={(e) => setDraft({ ...draft, programTitle: e.target.value })}
                >
                  <option value="">General guidance inquiry</option>
                  {programOptions.map((title) => (
                    <option key={title} value={title}>
                      {title}
                    </option>
                  ))}
                </select>
              </label>

              <div className="adm-grid-2">
                <label className="adm-field">
                  <span>Preferred reply channel</span>
                  <select
                    value={draft.preferredChannel}
                    onChange={(e) => setDraft({ ...draft, preferredChannel: e.target.value })}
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
                    value={draft.contactHandle}
                    onChange={(e) => setDraft({ ...draft, contactHandle: e.target.value })}
                    placeholder="Email or +phone"
                  />
                </label>
              </div>

              <div className="adm-subpanel">
                <div className="adm-inline-head">
                  <span className="adm-label-strong">
                    <CalendarClock aria-hidden="true" style={{ width: "0.95rem", height: "0.95rem" }} />
                    Next follow-up reminder
                  </span>
                  <div className="adm-quick-chips">
                    <button
                      type="button"
                      className="adm-chip-btn"
                      onClick={() => setFollowupDaysOffset(1)}
                    >
                      Tomorrow
                    </button>
                    <button
                      type="button"
                      className="adm-chip-btn"
                      onClick={() => setFollowupDaysOffset(3)}
                    >
                      +3 days
                    </button>
                    <button
                      type="button"
                      className="adm-chip-btn"
                      onClick={() => setFollowupDaysOffset(7)}
                    >
                      +1 week
                    </button>
                    {draft.nextFollowupAt ? (
                      <button
                        type="button"
                        className="adm-chip-btn"
                        onClick={() => setFollowupDaysOffset(null)}
                      >
                        Clear
                      </button>
                    ) : null}
                  </div>
                </div>
                <input
                  type="date"
                  className="adm-date-input"
                  value={formatDateInputValue(draft.nextFollowupAt)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft({
                      ...draft,
                      nextFollowupAt: val ? new Date(`${val}T10:00:00`).toISOString() : null,
                    });
                  }}
                />
              </div>

              <div className="adm-field">
                <span>Applicant questions</span>
                <div className="adm-readonly-box">{draft.questions}</div>
              </div>

              <label className="adm-field">
                <span>Advisor summary notes</span>
                <textarea
                  rows={3}
                  value={draft.internalNotes}
                  onChange={(e) => setDraft({ ...draft, internalNotes: e.target.value })}
                  placeholder="Key background notes, tuition quote confirmed, passport nationality..."
                />
              </label>
            </form>
          ) : null}

          {drawerTab === "checklist" ? (
            <div className="adm-stack">
              <div className="adm-subpanel">
                <div className="adm-inline-head">
                  <strong>
                    <CheckSquare aria-hidden="true" style={{ width: "1rem", height: "1rem" }} />{" "}
                    Admissions readiness ({draft.destination})
                  </strong>
                  <span className="adm-mono">
                    {completedCount} of {checklistItems.length} verified
                  </span>
                </div>
                <div className="adm-progress-track">
                  <div
                    className="adm-progress-fill"
                    style={{
                      width: `${Math.round((completedCount / Math.max(1, checklistItems.length)) * 100)}%`,
                    }}
                  />
                </div>
                <div className="adm-checklist-items">
                  {checklistItems.map((item) => {
                    const checked = Boolean(draft.checklist[item.id]);
                    return (
                      <label
                        key={item.id}
                        className={checked ? "adm-check-row is-checked" : "adm-check-row"}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleChecklist(item.id)}
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
                <p className="adm-sub">
                  Remember to click &ldquo;Save lead changes&rdquo; below to persist checklist updates.
                </p>
              </div>
            </div>
          ) : null}

          {drawerTab === "timeline" ? (
            <div className="adm-stack">
              <form className="adm-subpanel" onSubmit={handleAddActivity}>
                <strong className="adm-label-strong">
                  <MessageSquarePlus aria-hidden="true" style={{ width: "0.95rem", height: "0.95rem" }} />
                  Log call, outreach, or advisor note
                </strong>
                <div className="adm-inline-field">
                  <select
                    className="adm-select"
                    value={noteType}
                    onChange={(e) => setNoteType(e.target.value as "note" | "outreach" | "followup")}
                  >
                    <option value="note">Advisor note</option>
                    <option value="outreach">Call / Email / WhatsApp</option>
                    <option value="followup">Follow-up update</option>
                  </select>
                  <input
                    type="text"
                    className="adm-cell-input"
                    style={{ flex: 1 }}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="e.g., Called student, waiting for Apostilled high-school transcript..."
                  />
                  <button
                    type="submit"
                    className="btn btn-primary adm-btn-sm"
                    disabled={addingNote || noteText.trim().length < 2}
                  >
                    Add
                  </button>
                </div>
              </form>

              <div className="adm-subpanel">
                <strong>Advisor activity timeline</strong>
                {timelineLoading ? (
                  <p className="adm-sub">Loading activity history...</p>
                ) : activities.length === 0 ? (
                  <p className="adm-sub">No activity entries recorded yet.</p>
                ) : (
                  <ul className="adm-timeline">
                    {activities.map((act) => (
                      <li key={act.id} className="adm-timeline-item">
                        <div className="adm-timeline-meta">
                          <strong>{act.actorName}</strong>
                          <span aria-hidden="true">·</span>
                          <span>{act.activityType.replace("_", " ")}</span>
                          <span aria-hidden="true">·</span>
                          <span className="adm-mono">
                            {new Date(act.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p>{act.summary}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="adm-subpanel">
                <div className="adm-inline-head">
                  <strong>
                    <Eye aria-hidden="true" style={{ width: "0.95rem", height: "0.95rem" }} />{" "}
                    Applicant site journey attribution
                  </strong>
                  {draft.visitorSessionId ? (
                    <span className="adm-mono adm-sub">
                      Session {draft.visitorSessionId.slice(0, 10)}
                    </span>
                  ) : null}
                </div>
                {!draft.visitorSessionId ? (
                  <p className="adm-sub">
                    No visitor session linked (manual lead or submitted before session attribution).
                  </p>
                ) : journey.length === 0 ? (
                  <p className="adm-sub">No page interactions recorded for this session.</p>
                ) : (
                  <ul className="adm-timeline">
                    {journey.map((ev) => (
                      <li key={ev.id} className="adm-timeline-item">
                        <div className="adm-timeline-meta">
                          <strong>{ev.eventType.replace(/_/g, " ")}</strong>
                          {ev.countryFilter ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{ev.countryFilter}</span>
                            </>
                          ) : null}
                          <span aria-hidden="true">·</span>
                          <span className="adm-mono">
                            {new Date(ev.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <p>{ev.eventLabel || ev.path}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="adm-drawer-foot">
          {confirmDelete ? (
            <div className="adm-confirm-inline">
              <span>Permanently delete {draft.referenceCode}?</span>
              <button
                type="button"
                className="btn btn-line adm-btn-sm"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-line adm-btn-sm adm-danger-text"
                disabled={saving}
                onClick={handleDeleteConfirmed}
              >
                Confirm delete
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-line adm-btn-sm adm-danger-text"
              disabled={saving}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 aria-hidden="true" />
              Delete lead
            </button>
          )}

          <div className="adm-actions">
            <button type="button" className="btn btn-line adm-btn-sm" onClick={requestClose}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-primary adm-btn-sm"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              <Save aria-hidden="true" />
              {saving ? "Saving..." : isDirty ? "Save lead changes" : "Saved"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
