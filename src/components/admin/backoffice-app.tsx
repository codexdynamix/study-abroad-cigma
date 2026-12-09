import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowLeft,
  Building2,
  Compass,
  DollarSign,
  ExternalLink,
  GraduationCap,
  Image as ImageIcon,
  Inbox,
  KeyRound,
  LogOut,
  Mail,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  claimAdminPasscode,
  createAdvisorAccount,
  deleteAdvisorAccount,
  getAdminAuthState,
  getBackofficeSnapshot,
  resetCmsSection,
  saveCmsSection,
  signInAdmin,
  signOutAdmin,
  toggleAdvisorActive,
  updateAdminPasscode,
  type AdminAuthState,
  type BackofficeSnapshot,
} from "@/lib/backoffice";
import type { AdvisorRole, CmsSectionKey } from "@/lib/cms-types";
import {
  ExpensesEditor,
  InstitutionsEditor,
  ProgramsEditor,
} from "@/components/admin/catalog-editors";
import {
  ContactsDisclosuresEditor,
  LivingConditionsEditor,
  MediaAndSiteInfoEditor,
} from "@/components/admin/content-media-editors";
import { LeadsManager } from "@/components/admin/leads-manager";
import { VisitorLogsPanel } from "@/components/admin/visitor-logs-panel";

type AdminTab =
  | "leads"
  | "visitors"
  | "contacts"
  | "programs"
  | "institutions"
  | "expenses"
  | "living"
  | "media"
  | "security";

const TOKEN_STORAGE_KEY = "cigma_admin_token_v1";

const TABS: { id: AdminTab; label: string; icon: typeof Inbox }[] = [
  { id: "leads", label: "Leads & Inquiries", icon: Inbox },
  { id: "visitors", label: "Visitor Logs", icon: Activity },
  { id: "contacts", label: "Contacts & Disclosures", icon: Mail },
  { id: "programs", label: "Programs & Prices", icon: GraduationCap },
  { id: "institutions", label: "Institutions", icon: Building2 },
  { id: "expenses", label: "Expenses & Tables", icon: DollarSign },
  { id: "living", label: "Living & Visa Guides", icon: Compass },
  { id: "media", label: "Pictures & Basic Info", icon: ImageIcon },
  { id: "security", label: "Security & Access", icon: ShieldCheck },
];

export function BackofficeApp() {
  const [authState, setAuthState] = useState<AdminAuthState | null>(null);
  const [token, setToken] = useState<string>("");
  const [snapshot, setSnapshot] = useState<BackofficeSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("leads");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "info" | "error" } | null>(null);

  // Auth form states
  const [loginMode, setLoginMode] = useState<"master" | "advisor">("master");
  const [advisorEmailInput, setAdvisorEmailInput] = useState("");
  const [passcodeInput, setPasscodeInput] = useState("");
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState("");
  const [currentPw, setCurrentPw] = useState("");
  const [nextPw, setNextPw] = useState("");

  // New advisor form
  const [newAdvName, setNewAdvName] = useState("");
  const [newAdvEmail, setNewAdvEmail] = useState("");
  const [newAdvRole, setNewAdvRole] = useState<AdvisorRole>("advisor");
  const [newAdvPasscode, setNewAdvPasscode] = useState("");

  // Roster & Audit filters
  const [rosterSearch, setRosterSearch] = useState("");
  const [rosterRoleFilter, setRosterRoleFilter] = useState<"all" | AdvisorRole>("all");
  const [rosterStatusFilter, setRosterStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [auditSearch, setAuditSearch] = useState("");
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<
    "all" | "auth" | "lead" | "cms" | "team_logs"
  >("all");

  const filteredAdvisors = useMemo(() => {
    const list = snapshot?.advisors ?? [];
    const q = rosterSearch.trim().toLowerCase();
    return list.filter((adv) => {
      if (rosterRoleFilter !== "all" && adv.role !== rosterRoleFilter) return false;
      if (rosterStatusFilter === "active" && !adv.active) return false;
      if (rosterStatusFilter === "inactive" && adv.active) return false;
      if (!q) return true;
      return `${adv.name} ${adv.email} ${adv.role}`.toLowerCase().includes(q);
    });
  }, [snapshot?.advisors, rosterSearch, rosterRoleFilter, rosterStatusFilter]);

  const filteredAuditLogs = useMemo(() => {
    const list = snapshot?.auditLogs ?? [];
    const q = auditSearch.trim().toLowerCase();
    return list.filter((log) => {
      if (auditCategoryFilter === "auth" && !log.action.startsWith("auth_")) return false;
      if (auditCategoryFilter === "lead" && !log.action.startsWith("lead_")) return false;
      if (auditCategoryFilter === "cms" && !log.action.startsWith("cms_")) return false;
      if (
        auditCategoryFilter === "team_logs" &&
        !log.action.startsWith("advisor_") &&
        !log.action.startsWith("logs_") &&
        !log.action.startsWith("passcode_")
      ) {
        return false;
      }
      if (!q) return true;
      return `${log.actorName} ${log.action} ${log.target} ${log.detail}`
        .toLowerCase()
        .includes(q);
    });
  }, [snapshot?.auditLogs, auditSearch, auditCategoryFilter]);

  const notify = useCallback((text: string, tone: "info" | "error" = "info") => {
    setNotice({ text, tone });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const loadSnapshot = useCallback(async (sessionToken: string) => {
    const data = await getBackofficeSnapshot({
      headers: { Authorization: `Bearer ${sessionToken}` },
      data: { token: sessionToken },
    });
    setSnapshot(data);
  }, []);

  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        const state = await getAdminAuthState();
        if (!active) return;
        setAuthState(state);

        let savedToken = "";
        try {
          savedToken = window.sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? "";
        } catch {
          savedToken = "";
        }
        if (savedToken) {
          try {
            const data = await getBackofficeSnapshot({
              headers: { Authorization: `Bearer ${savedToken}` },
              data: { token: savedToken },
            });
            if (!active) return;
            setToken(savedToken);
            setSnapshot(data);
          } catch {
            try {
              window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
            } catch {
              // Ignore
            }
          }
        }
      } catch (err) {
        if (active) setAuthError(err instanceof Error ? err.message : "Unable to check access.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void boot();
    return () => {
      active = false;
    };
  }, []);

  function storeToken(nextToken: string) {
    setToken(nextToken);
    try {
      if (nextToken) window.sessionStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      else window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }

  async function handleClaim(event: React.FormEvent) {
    event.preventDefault();
    setAuthError(null);
    setSaving(true);
    try {
      const res = await claimAdminPasscode({
        data: { passcode: passcodeInput, confirmPasscode: confirmPasscodeInput },
      });
      storeToken(res.token);
      setAuthState({ mode: res.mode });
      setPasscodeInput("");
      setConfirmPasscodeInput("");
      await loadSnapshot(res.token);
      notify("Backoffice passcode claimed and signed in.");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Unable to claim backoffice passcode.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSignIn(event: React.FormEvent) {
    event.preventDefault();
    setAuthError(null);
    setSaving(true);
    try {
      const res = await signInAdmin({
        data: {
          email: loginMode === "advisor" ? advisorEmailInput : "",
          passcode: passcodeInput,
        },
      });
      storeToken(res.token);
      setPasscodeInput("");
      await loadSnapshot(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Invalid passcode.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    if (token) {
      await signOutAdmin({
        headers: { Authorization: `Bearer ${token}` },
        data: { token },
      }).catch(() => {});
    }
    storeToken("");
    setSnapshot(null);
    const state = await getAdminAuthState().catch(() => null);
    if (state) setAuthState(state);
  }

  async function handleSaveSection(sectionKey: CmsSectionKey, payload: unknown) {
    if (!token) return;
    setSaving(true);
    try {
      await saveCmsSection({
        headers: { Authorization: `Bearer ${token}` },
        data: { token, sectionKey, payload },
      });
      await loadSnapshot(token);
      notify(`Saved & published ${sectionKey} updates to the live site.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save changes.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleResetSection(sectionKey: CmsSectionKey) {
    if (!token) return;
    setSaving(true);
    try {
      await resetCmsSection({
        headers: { Authorization: `Bearer ${token}` },
        data: { token, sectionKey },
      });
      await loadSnapshot(token);
      notify(`Restored ${sectionKey} back to factory defaults.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to reset section.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdatePasscode(event: React.FormEvent) {
    event.preventDefault();
    if (!token) return;
    setSaving(true);
    try {
      await updateAdminPasscode({
        headers: { Authorization: `Bearer ${token}` },
        data: { token, currentPasscode: currentPw, newPasscode: nextPw },
      });
      setCurrentPw("");
      setNextPw("");
      await loadSnapshot(token);
      notify("Updated passcode.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to update passcode.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateAdvisor(event: React.FormEvent) {
    event.preventDefault();
    if (!token) return;
    setSaving(true);
    try {
      const created = await createAdvisorAccount({
        headers: { Authorization: `Bearer ${token}` },
        data: {
          token,
          name: newAdvName,
          email: newAdvEmail,
          role: newAdvRole,
          passcode: newAdvPasscode,
        },
      });
      setNewAdvName("");
      setNewAdvEmail("");
      setNewAdvRole("advisor");
      setNewAdvPasscode("");
      await loadSnapshot(token);
      notify(`Added advisor account for ${created.name}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to create advisor account.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleAdvisor(id: number, nextActive: boolean) {
    if (!token) return;
    setSaving(true);
    try {
      await toggleAdvisorActive({
        headers: { Authorization: `Bearer ${token}` },
        data: { token, id, active: nextActive },
      });
      await loadSnapshot(token);
      notify(nextActive ? "Advisor account activated." : "Advisor account deactivated.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to update advisor.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAdvisor(id: number) {
    if (!token) return;
    setSaving(true);
    try {
      await deleteAdvisorAccount({
        headers: { Authorization: `Bearer ${token}` },
        data: { token, id },
      });
      await loadSnapshot(token);
      notify("Removed advisor account.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to remove advisor.", "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="adm-auth-shell">
        <div className="adm-auth-card">
          <p className="eyebrow">Cigma Backoffice</p>
          <h1>Loading workspace...</h1>
        </div>
      </main>
    );
  }

  if (!token || !snapshot) {
    const isUnclaimed = authState?.mode === "unclaimed";
    return (
      <main className="adm-auth-shell">
        <div className="adm-auth-card">
          <div className="adm-auth-head">
            <Link to="/" className="adm-back-link">
              <ArrowLeft aria-hidden="true" />
              Return to Study Abroad
            </Link>
            <p className="eyebrow">Cigma Educational Consultants · Backoffice</p>
            <h1>{isUnclaimed ? "Claim admin access" : "Sign in to Backoffice"}</h1>
            <p className="aside">
              {isUnclaimed
                ? "Create the first administrator passcode to unlock content management, leads, and visitor logs. You can override this anytime via ADMIN_PASSCODE in server environment secrets."
                : "Sign in with the master passcode or an individual advisor account to manage leads, content, and analytics."}
            </p>
          </div>

          {!isUnclaimed ? (
            <div className="adm-seg-group" role="tablist" aria-label="Sign in method">
              <button
                type="button"
                role="tab"
                aria-selected={loginMode === "master"}
                className={loginMode === "master" ? "adm-seg-btn is-on" : "adm-seg-btn"}
                onClick={() => {
                  setLoginMode("master");
                  setAuthError(null);
                }}
              >
                Master passcode
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={loginMode === "advisor"}
                className={loginMode === "advisor" ? "adm-seg-btn is-on" : "adm-seg-btn"}
                onClick={() => {
                  setLoginMode("advisor");
                  setAuthError(null);
                }}
              >
                Advisor login
              </button>
            </div>
          ) : null}

          {isUnclaimed ? (
            <form className="adm-stack" onSubmit={handleClaim}>
              <label className="adm-field">
                <span>Create backoffice passcode (min 8 characters)</span>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Enter strong passcode"
                />
              </label>
              <label className="adm-field">
                <span>Confirm passcode</span>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={confirmPasscodeInput}
                  onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                  placeholder="Re-enter passcode"
                />
              </label>
              {authError ? (
                <p className="form-error" role="alert">
                  {authError}
                </p>
              ) : null}
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <KeyRound aria-hidden="true" />
                {saving ? "Setting up..." : "Claim backoffice & sign in"}
              </button>
            </form>
          ) : (
            <form className="adm-stack" onSubmit={handleSignIn}>
              {loginMode === "advisor" ? (
                <label className="adm-field">
                  <span>Advisor email</span>
                  <input
                    required
                    type="email"
                    value={advisorEmailInput}
                    onChange={(e) => setAdvisorEmailInput(e.target.value)}
                    placeholder="advisor@cigma.edu"
                  />
                </label>
              ) : null}
              <label className="adm-field">
                <span>{loginMode === "advisor" ? "Advisor passcode" : "Administrator passcode"}</span>
                <input
                  required
                  type="password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Enter passcode"
                />
              </label>
              {authError ? (
                <p className="form-error" role="alert">
                  {authError}
                </p>
              ) : null}
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <KeyRound aria-hidden="true" />
                {saving ? "Verifying..." : "Unlock backoffice"}
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  const currentTabMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  return (
    <div className="adm-shell">
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <span className="mark" aria-hidden="true">
            C
          </span>
          <div>
            <strong>Cigma Backoffice</strong>
            <span>Site CMS &amp; Lead CRM</span>
          </div>
        </div>

        <nav className="adm-nav" aria-label="Backoffice sections">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const badge =
              tab.id === "leads" && snapshot.stats.newLeads > 0
                ? `${snapshot.stats.newLeads} new`
                : tab.id === "visitors"
                  ? String(snapshot.stats.totalEvents)
                  : null;
            return (
              <button
                key={tab.id}
                type="button"
                className={activeTab === tab.id ? "adm-nav-btn is-on" : "adm-nav-btn"}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon aria-hidden="true" />
                <span>{tab.label}</span>
                {badge ? <small className="adm-nav-count">{badge}</small> : null}
              </button>
            );
          })}
        </nav>

        <div className="adm-sidebar-foot">
          <p className="fine" style={{ color: "#ffffff", marginBottom: "0.25rem" }}>
            Signed in: {snapshot.actor.advisorName} ({snapshot.actor.advisorRole})
          </p>
          <p className="fine">
            Customized sections: {snapshot.overriddenSections.length} of 8 live overrides
          </p>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-topbar">
          <div className="adm-breadcrumb">
            <span>Cigma Backoffice</span>
            <span aria-hidden="true">/</span>
            <strong>{currentTabMeta.label}</strong>
          </div>
          <div className="adm-topbar-actions">
            <span className="adm-actor-label">
              {snapshot.actor.advisorName}
              {snapshot.actor.advisorEmail ? ` · ${snapshot.actor.advisorEmail}` : ""}
            </span>
            <Link to="/" className="btn btn-line adm-btn-sm">
              View live site
              <ExternalLink aria-hidden="true" />
            </Link>
            <button type="button" className="btn btn-line adm-btn-sm" onClick={handleSignOut}>
              <LogOut aria-hidden="true" />
              Sign out
            </button>
          </div>
        </header>

        {notice ? (
          <div
            className={notice.tone === "error" ? "adm-toast is-error" : "adm-toast"}
            role="status"
            aria-live="polite"
          >
            <span>{notice.text}</span>
            <button
              type="button"
              className="adm-icon-btn"
              aria-label="Dismiss notification"
              onClick={() => setNotice(null)}
            >
              <X aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <main className="adm-content">
          {activeTab === "leads" ? (
            <LeadsManager
              token={token}
              leads={snapshot.leads}
              programs={snapshot.content.programs}
              advisors={snapshot.advisors}
              analytics={snapshot.analytics}
              actor={snapshot.actor}
              onReload={() => loadSnapshot(token)}
              onNotify={notify}
            />
          ) : null}

          {activeTab === "visitors" ? (
            <VisitorLogsPanel
              token={token}
              logs={snapshot.visitorLogs}
              stats={snapshot.stats}
              analytics={snapshot.analytics}
              onReload={() => loadSnapshot(token)}
              onNotify={notify}
            />
          ) : null}

          {activeTab === "contacts" ? (
            <ContactsDisclosuresEditor
              key={`contacts-${snapshot.overriddenSections.join(",")}`}
              contactChannels={snapshot.content.contactChannels}
              siteInfo={snapshot.content.siteInfo}
              saving={saving}
              onSave={handleSaveSection}
              onReset={handleResetSection}
            />
          ) : null}

          {activeTab === "programs" ? (
            <ProgramsEditor
              key={`programs-${snapshot.content.programs.length}`}
              programs={snapshot.content.programs}
              institutions={snapshot.content.institutions}
              saving={saving}
              onSave={handleSaveSection}
              onReset={handleResetSection}
            />
          ) : null}

          {activeTab === "institutions" ? (
            <InstitutionsEditor
              key={`inst-${snapshot.content.institutions.length}`}
              institutions={snapshot.content.institutions}
              saving={saving}
              onSave={handleSaveSection}
              onReset={handleResetSection}
            />
          ) : null}

          {activeTab === "expenses" ? (
            <ExpensesEditor
              key={`exp-${snapshot.content.cityBudgets.length}`}
              cityBudgets={snapshot.content.cityBudgets}
              saving={saving}
              onSave={handleSaveSection}
              onReset={handleResetSection}
            />
          ) : null}

          {activeTab === "living" ? (
            <LivingConditionsEditor
              key={`living-${snapshot.overriddenSections.join(",")}`}
              livingConditions={snapshot.content.livingConditions}
              saving={saving}
              onSave={handleSaveSection}
              onReset={handleResetSection}
            />
          ) : null}

          {activeTab === "media" ? (
            <MediaAndSiteInfoEditor
              key={`media-${snapshot.content.places.length}`}
              siteInfo={snapshot.content.siteInfo}
              places={snapshot.content.places}
              mediaSlots={snapshot.content.mediaSlots}
              saving={saving}
              onSave={handleSaveSection}
              onReset={handleResetSection}
            />
          ) : null}

          {activeTab === "security" ? (
            <div className="adm-stack">
              <div className="adm-grid-2">
                <div className="adm-card adm-stack">
                  <h3>Your Access &amp; Passcode</h3>
                  {!snapshot.actor.advisorId && snapshot.authMode === "env" ? (
                    <p className="aside">
                      Master access is controlled via the server environment variable{" "}
                      <code>ADMIN_PASSCODE</code>. Update it in your deployment environment
                      settings to rotate the master passcode.
                    </p>
                  ) : (
                    <form className="adm-stack" onSubmit={handleUpdatePasscode}>
                      <p className="aside">
                        {snapshot.actor.advisorId
                          ? `Rotating passcode for advisor ${snapshot.actor.advisorEmail}.`
                          : "Update the claimed master administrator passcode."}
                      </p>
                      <label className="adm-field">
                        <span>Current passcode</span>
                        <input
                          required
                          type="password"
                          value={currentPw}
                          onChange={(e) => setCurrentPw(e.target.value)}
                        />
                      </label>
                      <label className="adm-field">
                        <span>New passcode (min 8 characters)</span>
                        <input
                          required
                          minLength={8}
                          type="password"
                          value={nextPw}
                          onChange={(e) => setNextPw(e.target.value)}
                        />
                      </label>
                      <div className="adm-actions">
                        <button type="submit" className="btn btn-primary adm-btn-sm" disabled={saving}>
                          Update passcode
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {snapshot.actor.advisorRole === "admin" ? (
                  <form className="adm-card adm-stack" onSubmit={handleCreateAdvisor}>
                    <h3>
                      <UserPlus aria-hidden="true" style={{ width: "1rem", height: "1rem", display: "inline", marginRight: "0.4rem" }} />
                      Add Advisor Account
                    </h3>
                    <p className="aside">
                      Create individual advisor logins so team members appear in assignment menus
                      and leave named audit entries.
                    </p>
                    <div className="adm-grid-2">
                      <label className="adm-field">
                        <span>Full name</span>
                        <input
                          required
                          type="text"
                          value={newAdvName}
                          onChange={(e) => setNewAdvName(e.target.value)}
                          placeholder="e.g., Elena Petrović"
                        />
                      </label>
                      <label className="adm-field">
                        <span>Email</span>
                        <input
                          required
                          type="email"
                          value={newAdvEmail}
                          onChange={(e) => setNewAdvEmail(e.target.value)}
                          placeholder="elena@cigma.edu"
                        />
                      </label>
                      <label className="adm-field">
                        <span>Role</span>
                        <select
                          value={newAdvRole}
                          onChange={(e) => setNewAdvRole(e.target.value as AdvisorRole)}
                        >
                          <option value="advisor">Advisor</option>
                          <option value="admin">Admin</option>
                        </select>
                      </label>
                      <label className="adm-field">
                        <span>Initial passcode (8+ chars)</span>
                        <input
                          required
                          minLength={8}
                          type="password"
                          value={newAdvPasscode}
                          onChange={(e) => setNewAdvPasscode(e.target.value)}
                          placeholder="Strong passcode"
                        />
                      </label>
                    </div>
                    <div className="adm-actions">
                      <button type="submit" className="btn btn-primary adm-btn-sm" disabled={saving}>
                        Create advisor account
                      </button>
                    </div>
                  </form>
                ) : null}
              </div>

              {snapshot.actor.advisorRole === "admin" ? (
                <div className="adm-table-card">
                  <div
                    className="adm-card-head"
                    style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--color-line)" }}
                  >
                    <h3>
                      Advisor Team Roster ({filteredAdvisors.length}
                      {filteredAdvisors.length !== snapshot.advisors.length
                        ? ` of ${snapshot.advisors.length}`
                        : ""}
                      )
                    </h3>
                  </div>
                  {snapshot.advisors.length > 0 ? (
                    <div
                      className="adm-toolbar"
                      style={{
                        padding: "0.85rem 1.25rem",
                        borderBottom: "1px solid var(--color-line)",
                        background: "var(--color-canvas)",
                      }}
                    >
                      <label className="adm-search">
                        <Search aria-hidden="true" />
                        <input
                          type="search"
                          value={rosterSearch}
                          onChange={(e) => setRosterSearch(e.target.value)}
                          placeholder="Filter advisors by name or email..."
                        />
                      </label>
                      <div className="adm-toolbar-controls">
                        <select
                          className="adm-select"
                          aria-label="Filter roster by role"
                          value={rosterRoleFilter}
                          onChange={(e) =>
                            setRosterRoleFilter(e.target.value as "all" | AdvisorRole)
                          }
                        >
                          <option value="all">All roles</option>
                          <option value="admin">Admin</option>
                          <option value="advisor">Advisor</option>
                        </select>
                        <select
                          className="adm-select"
                          aria-label="Filter roster by status"
                          value={rosterStatusFilter}
                          onChange={(e) =>
                            setRosterStatusFilter(
                              e.target.value as "all" | "active" | "inactive",
                            )
                          }
                        >
                          <option value="all">All statuses</option>
                          <option value="active">Active only</option>
                          <option value="inactive">Inactive only</option>
                        </select>
                      </div>
                    </div>
                  ) : null}
                  {snapshot.advisors.length === 0 ? (
                    <div className="adm-empty">
                      <p>No individual advisor accounts created yet. Add one above to enable team sign-ins.</p>
                    </div>
                  ) : filteredAdvisors.length === 0 ? (
                    <div className="adm-empty">
                      <p>No advisors match the current filters.</p>
                      <button
                        type="button"
                        className="btn btn-line adm-btn-sm"
                        onClick={() => {
                          setRosterSearch("");
                          setRosterRoleFilter("all");
                          setRosterStatusFilter("all");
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
                            <th>Advisor</th>
                            <th>Email</th>
                            <th>Role</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredAdvisors.map((adv) => (
                            <tr key={adv.id}>
                              <td>
                                <strong>{adv.name}</strong>
                              </td>
                              <td>{adv.email}</td>
                              <td>{adv.role}</td>
                              <td>{adv.active ? "Active" : "Inactive"}</td>
                              <td>
                                <div className="adm-row-actions">
                                  <button
                                    type="button"
                                    className="table-link-btn"
                                    disabled={saving}
                                    onClick={() => void handleToggleAdvisor(adv.id, !adv.active)}
                                  >
                                    {adv.active ? "Deactivate" : "Activate"}
                                  </button>
                                  <button
                                    type="button"
                                    className="adm-icon-btn adm-danger-text"
                                    aria-label={`Remove ${adv.name}`}
                                    disabled={saving}
                                    onClick={() => void handleDeleteAdvisor(adv.id)}
                                  >
                                    <Trash2 aria-hidden="true" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : null}

              <div className="adm-table-card">
                <div
                  className="adm-card-head"
                  style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--color-line)" }}
                >
                  <h3>Security &amp; Activity Audit Trail</h3>
                  <span className="adm-sub">
                    Showing {filteredAuditLogs.length} of {snapshot.auditLogs.length} backoffice events
                  </span>
                </div>
                {snapshot.auditLogs.length > 0 ? (
                  <div
                    className="adm-toolbar"
                    style={{
                      padding: "0.85rem 1.25rem",
                      borderBottom: "1px solid var(--color-line)",
                      background: "var(--color-canvas)",
                    }}
                  >
                    <label className="adm-search">
                      <Search aria-hidden="true" />
                      <input
                        type="search"
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="Search actor, action, target, or details..."
                      />
                    </label>
                    <div className="adm-toolbar-controls">
                      <select
                        className="adm-select"
                        aria-label="Filter audit events by category"
                        value={auditCategoryFilter}
                        onChange={(e) =>
                          setAuditCategoryFilter(
                            e.target.value as "all" | "auth" | "lead" | "cms" | "team_logs",
                          )
                        }
                      >
                        <option value="all">All event types</option>
                        <option value="auth">Sign-in &amp; auth</option>
                        <option value="lead">Lead CRM updates</option>
                        <option value="cms">CMS &amp; catalog edits</option>
                        <option value="team_logs">Team, passcode &amp; logs</option>
                      </select>
                    </div>
                  </div>
                ) : null}
                {snapshot.auditLogs.length === 0 ? (
                  <div className="adm-empty">
                    <p>Audit events will appear as advisors sign in, edit leads, or publish CMS updates.</p>
                  </div>
                ) : filteredAuditLogs.length === 0 ? (
                  <div className="adm-empty">
                    <p>No audit events match the current filters.</p>
                    <button
                      type="button"
                      className="btn btn-line adm-btn-sm"
                      onClick={() => {
                        setAuditSearch("");
                        setAuditCategoryFilter("all");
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
                          <th>Timestamp</th>
                          <th>Actor</th>
                          <th>Action</th>
                          <th>Target</th>
                          <th>Detail</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAuditLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="adm-mono">
                              {new Date(log.createdAt).toLocaleString()}
                            </td>
                            <td>
                              <strong>{log.actorName}</strong>
                            </td>
                            <td className="adm-mono">{log.action}</td>
                            <td>{log.target || "—"}</td>
                            <td>{log.detail || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
