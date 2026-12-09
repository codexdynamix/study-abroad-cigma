import { useCallback, useEffect, useState } from "react";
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
  ShieldCheck,
} from "lucide-react";
import {
  claimAdminPasscode,
  getAdminAuthState,
  getBackofficeSnapshot,
  resetCmsSection,
  saveCmsSection,
  signInAdmin,
  signOutAdmin,
  updateAdminPasscode,
  type AdminAuthState,
  type BackofficeSnapshot,
} from "@/lib/backoffice";
import type { CmsSectionKey } from "@/lib/cms-types";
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
  const [notice, setNotice] = useState<string | null>(null);

  // Auth form states
  const [passcodeInput, setPasscodeInput] = useState("");
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState("");
  const [currentPw, setCurrentPw] = useState("");
  const [nextPw, setNextPw] = useState("");

  const notify = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((curr) => (curr === message ? null : curr));
    }, 4000);
  }, []);

  useEffect(() => {
    let active = true;
    getAdminAuthState()
      .then((state) => {
        if (active) setAuthState(state);
      })
      .catch((err) => {
        if (active) setAuthError(err instanceof Error ? err.message : "Unable to check access.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadSnapshot = useCallback(
    async (sessionToken: string) => {
      const data = await getBackofficeSnapshot({
        headers: { Authorization: `Bearer ${sessionToken}` },
        data: { token: sessionToken },
      });
      setSnapshot(data);
    },
    [],
  );

  async function handleClaim(event: React.FormEvent) {
    event.preventDefault();
    setAuthError(null);
    setSaving(true);
    try {
      const res = await claimAdminPasscode({
        data: { passcode: passcodeInput, confirmPasscode: confirmPasscodeInput },
      });
      setToken(res.token);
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
        data: { passcode: passcodeInput },
      });
      setToken(res.token);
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
    setToken("");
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
      notify(err instanceof Error ? err.message : "Failed to save changes.");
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
      notify(err instanceof Error ? err.message : "Failed to reset section.");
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
      notify("Updated backoffice passcode.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to update passcode.");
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
                : "Enter your administrator passcode to edit site content, arrange submitted leads, and inspect visitor logs."}
            </p>
          </div>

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
              <label className="adm-field">
                <span>Administrator passcode</span>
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
          <div className="adm-toast" role="status" aria-live="polite">
            {notice}
          </div>
        ) : null}

        <main className="adm-content">
          {activeTab === "leads" ? (
            <LeadsManager
              token={token}
              leads={snapshot.leads}
              onReload={() => loadSnapshot(token)}
              onNotify={notify}
            />
          ) : null}

          {activeTab === "visitors" ? (
            <VisitorLogsPanel
              token={token}
              logs={snapshot.visitorLogs}
              stats={snapshot.stats}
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
            <div className="adm-card adm-stack" style={{ maxWidth: "36rem" }}>
              <h3>Backoffice Access &amp; Passcode</h3>
              {snapshot.authMode === "env" ? (
                <p className="aside">
                  Access is controlled via the server environment variable <code>ADMIN_PASSCODE</code>. Update it in your deployment environment settings to rotate the passcode.
                </p>
              ) : (
                <form className="adm-stack" onSubmit={handleUpdatePasscode}>
                  <p className="aside">
                    Update the claimed administrator passcode. To override via environment variables in deployment, set <code>ADMIN_PASSCODE</code> in server secrets.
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
          ) : null}
        </main>
      </div>
    </div>
  );
}
