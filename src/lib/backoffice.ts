import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  getDefaultCmsContent,
  sanitizeImageSrc,
  sanitizeSafeUrl,
  type AdvisorAccountRecord,
  type AdvisorRole,
  type AuditLogRecord,
  type CmsSectionKey,
  type LeadActivityRecord,
  type LeadActivityType,
  type LeadChecklistState,
  type LeadPriority,
  type LeadRecord,
  type LeadStatus,
  type SiteContentPayload,
  type VisitorEventType,
  type VisitorLogRecord,
} from "@/lib/cms-types";

export type AdminAuthState = {
  mode: "env" | "claimed" | "unclaimed";
};

export type SessionActor = {
  advisorId: number | null;
  advisorName: string;
  advisorEmail: string;
  advisorRole: AdvisorRole;
};

export type AdminSessionResult = {
  token: string;
  expiresAt: string;
  mode: "env" | "claimed";
  actor: SessionActor;
};

export type AnalyticsSummary = {
  dailySeries: {
    date: string;
    label: string;
    visits: number;
    inspects: number;
    inquiries: number;
  }[];
  funnel: {
    stage: string;
    count: number;
  }[];
  destinationBreakdown: {
    destination: string;
    count: number;
  }[];
};

export type BackofficeSnapshot = {
  content: SiteContentPayload;
  leads: LeadRecord[];
  visitorLogs: VisitorLogRecord[];
  advisors: AdvisorAccountRecord[];
  auditLogs: AuditLogRecord[];
  analytics: AnalyticsSummary;
  stats: {
    totalLeads: number;
    newLeads: number;
    qualifiedLeads: number;
    dueFollowups: number;
    totalEvents: number;
    uniqueVisitors: number;
    programInspections: number;
    calculatorRuns: number;
  };
  authMode: "env" | "claimed";
  actor: SessionActor;
  overriddenSections: CmsSectionKey[];
};

const SESSION_TTL_HOURS = 12;

function getEnvAdminPasscode(): string {
  if (typeof process === "undefined") return "";
  return (process.env.ADMIN_PASSCODE ?? "").trim();
}

async function hashSessionToken(token: string): Promise<string> {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(token).digest("hex");
}

async function resolveBearerToken(explicitToken?: string): Promise<string> {
  const cleaned = (explicitToken ?? "").trim();
  if (cleaned) return cleaned;
  try {
    const serverMod = await import("@tanstack/react-start/server");
    const authHeader = serverMod.getRequestHeader("authorization") ?? "";
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      return authHeader.slice(7).trim();
    }
  } catch {
    // Ignore when called outside HTTP request context
  }
  return "";
}

type VerifiedSession = {
  authMode: "env" | "claimed";
  actor: SessionActor;
};

async function verifyAdminSession(explicitToken?: string): Promise<VerifiedSession> {
  const token = await resolveBearerToken(explicitToken);
  if (!token) {
    throw new Error("Unauthorized: please sign in to the backoffice.");
  }
  const tokenHash = await hashSessionToken(token);
  const { getSql } = await import("./db");
  const sql = await getSql();
  const rows = await sql<{
    token_hash: string;
    advisor_id: number | null;
    advisor_name: string | null;
    advisor_role: string | null;
  }>`
    select token_hash, advisor_id, advisor_name, advisor_role
    from admin_sessions
    where token_hash = ${tokenHash}
      and expires_at > now()
    limit 1
  `;
  if (rows.length === 0) {
    throw new Error("Session expired or invalid. Please sign in again.");
  }

  const row = rows[0];
  let advisorEmail = "";
  if (row.advisor_id) {
    const advRows = await sql<{ email: string; active: boolean }>`
      select email, active from admin_advisors where id = ${row.advisor_id} limit 1
    `;
    if (advRows.length === 0 || !advRows[0].active) {
      throw new Error("Advisor account is inactive or removed.");
    }
    advisorEmail = advRows[0].email;
  }

  return {
    authMode: getEnvAdminPasscode() ? "env" : "claimed",
    actor: {
      advisorId: row.advisor_id ? Number(row.advisor_id) : null,
      advisorName: row.advisor_name || "Master Admin",
      advisorEmail,
      advisorRole: row.advisor_role === "advisor" ? "advisor" : "admin",
    },
  };
}

async function issueAdminSession(
  mode: "env" | "claimed",
  actor: SessionActor,
): Promise<AdminSessionResult> {
  const { randomBytes } = await import("node:crypto");
  const { getSql } = await import("./db");
  const sql = await getSql();

  const token = randomBytes(32).toString("hex");
  const tokenHash = await hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);

  await sql`delete from admin_sessions where expires_at <= now()`;
  await sql`
    insert into admin_sessions (token_hash, expires_at, advisor_id, advisor_name, advisor_role)
    values (${tokenHash}, ${expiresAt.toISOString()}, ${actor.advisorId}, ${actor.advisorName}, ${actor.advisorRole})
  `;

  return {
    token,
    expiresAt: expiresAt.toISOString(),
    mode,
    actor,
  };
}

async function recordAuditLog(
  actorName: string,
  action: string,
  target = "",
  detail = "",
): Promise<void> {
  try {
    const { getSql } = await import("./db");
    const sql = await getSql();
    await sql`
      insert into audit_logs (actor_name, action, target, detail)
      values (${actorName}, ${action}, ${target}, ${detail})
    `;
  } catch {
    // Non-blocking audit logging
  }
}

function parseChecklist(raw: unknown): LeadChecklistState {
  if (!raw) return {};
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const out: LeadChecklistState = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof v === "boolean") out[k] = v;
  }
  return out;
}

function sanitizeCmsSectionPayload(sectionKey: CmsSectionKey, rawPayload: unknown): unknown {
  const defaults = getDefaultCmsContent();

  if (sectionKey === "places" && Array.isArray(rawPayload)) {
    return rawPayload.map((item) => {
      const place = item as Record<string, unknown>;
      return {
        ...place,
        image: sanitizeImageSrc(String(place.image ?? "")) || defaults.places[0]?.image || "",
        creditHref: sanitizeSafeUrl(String(place.creditHref ?? "")),
        licenseHref: sanitizeSafeUrl(String(place.licenseHref ?? "")),
      };
    });
  }

  if (sectionKey === "mediaSlots" && rawPayload && typeof rawPayload === "object") {
    const slots = rawPayload as Record<string, unknown>;
    return {
      lifeSectionImage:
        sanitizeImageSrc(String(slots.lifeSectionImage ?? "")) || defaults.mediaSlots.lifeSectionImage,
      lifeSectionAlt: String(slots.lifeSectionAlt ?? defaults.mediaSlots.lifeSectionAlt),
      lifeSectionCaption: String(slots.lifeSectionCaption ?? defaults.mediaSlots.lifeSectionCaption),
      closerImage: sanitizeImageSrc(String(slots.closerImage ?? "")) || defaults.mediaSlots.closerImage,
      closerAlt: String(slots.closerAlt ?? defaults.mediaSlots.closerAlt),
    };
  }

  if (sectionKey === "programs" && Array.isArray(rawPayload)) {
    return rawPayload.map((item) => {
      const prog = item as Record<string, unknown>;
      return {
        ...prog,
        officialUrl: sanitizeSafeUrl(String(prog.officialUrl ?? "")),
      };
    });
  }

  if (sectionKey === "institutions" && Array.isArray(rawPayload)) {
    return rawPayload.map((item) => {
      const inst = item as Record<string, unknown>;
      return {
        ...inst,
        officialUrl: sanitizeSafeUrl(String(inst.officialUrl ?? "")),
      };
    });
  }

  return rawPayload;
}

async function loadMergedSiteContent(): Promise<{
  content: SiteContentPayload;
  overriddenSections: CmsSectionKey[];
}> {
  const defaults = getDefaultCmsContent();
  const { getSql } = await import("./db");
  const sql = await getSql();
  const rows = await sql<{ section_key: string; payload: unknown }>`
    select section_key, payload from site_config
  `;

  const overriddenSections: CmsSectionKey[] = [];
  const merged: SiteContentPayload = { ...defaults };

  for (const row of rows) {
    const key = row.section_key as CmsSectionKey;
    const rawVal = typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload;
    if (key === "siteInfo" && rawVal && typeof rawVal === "object") {
      merged.siteInfo = { ...defaults.siteInfo, ...(rawVal as Record<string, string>) };
      overriddenSections.push(key);
    } else if (key === "contactChannels" && rawVal && typeof rawVal === "object") {
      merged.contactChannels = {
        ...defaults.contactChannels,
        ...(rawVal as SiteContentPayload["contactChannels"]),
      };
      overriddenSections.push(key);
    } else if (key === "institutions" && Array.isArray(rawVal)) {
      merged.institutions = sanitizeCmsSectionPayload(
        "institutions",
        rawVal,
      ) as SiteContentPayload["institutions"];
      overriddenSections.push(key);
    } else if (key === "programs" && Array.isArray(rawVal)) {
      merged.programs = sanitizeCmsSectionPayload(
        "programs",
        rawVal,
      ) as SiteContentPayload["programs"];
      overriddenSections.push(key);
    } else if (key === "cityBudgets" && Array.isArray(rawVal)) {
      merged.cityBudgets = rawVal as SiteContentPayload["cityBudgets"];
      overriddenSections.push(key);
    } else if (key === "places" && Array.isArray(rawVal)) {
      merged.places = sanitizeCmsSectionPayload("places", rawVal) as SiteContentPayload["places"];
      overriddenSections.push(key);
    } else if (key === "mediaSlots" && rawVal && typeof rawVal === "object") {
      merged.mediaSlots = sanitizeCmsSectionPayload(
        "mediaSlots",
        rawVal,
      ) as SiteContentPayload["mediaSlots"];
      overriddenSections.push(key);
    } else if (key === "livingConditions" && rawVal && typeof rawVal === "object") {
      merged.livingConditions = {
        ...defaults.livingConditions,
        ...(rawVal as SiteContentPayload["livingConditions"]),
      };
      overriddenSections.push(key);
    }
  }

  return { content: merged, overriddenSections };
}

type InquiryDbRow = {
  id: number;
  reference_code: string;
  lead_name: string;
  country_of_origin: string;
  destination: string;
  program_id: string;
  program_title: string;
  intake_plan: string;
  preferred_channel: string;
  contact_handle: string;
  questions: string;
  status: string;
  priority: string;
  assigned_advisor: string;
  internal_notes: string;
  visitor_session_id: string | null;
  next_followup_at: string | Date | null;
  checklist: unknown;
  created_at: string | Date;
  updated_at: string | Date;
};

function mapInquiryRow(r: InquiryDbRow): LeadRecord {
  return {
    id: Number(r.id),
    referenceCode: r.reference_code,
    leadName: r.lead_name ?? "",
    countryOfOrigin: r.country_of_origin ?? "",
    destination: r.destination,
    programId: r.program_id ?? "",
    programTitle: r.program_title ?? "",
    intakePlan: r.intake_plan,
    preferredChannel: r.preferred_channel,
    contactHandle: r.contact_handle ?? "",
    questions: r.questions,
    status: (r.status || "new") as LeadStatus,
    priority: (r.priority || "normal") as LeadPriority,
    assignedAdvisor: r.assigned_advisor ?? "",
    internalNotes: r.internal_notes ?? "",
    visitorSessionId: r.visitor_session_id ?? "",
    nextFollowupAt: r.next_followup_at ? new Date(r.next_followup_at).toISOString() : null,
    checklist: parseChecklist(r.checklist),
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

function buildAnalyticsSummary(
  leads: LeadRecord[],
  logs: VisitorLogRecord[],
  statCounts: {
    pageViews: number;
    programInspections: number;
    calculatorRuns: number;
  },
): AnalyticsSummary {
  const days: { date: string; label: string; visits: number; inspects: number; inquiries: number }[] = [];
  const today = new Date();
  const byDate = new Map<string, { visits: number; inspects: number; inquiries: number }>();

  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const entry = { visits: 0, inspects: 0, inquiries: 0 };
    byDate.set(key, entry);
    days.push({ date: key, label, ...entry });
  }

  for (const log of logs) {
    const key = log.createdAt.slice(0, 10);
    const bucket = byDate.get(key);
    if (!bucket) continue;
    if (log.eventType === "page_view") bucket.visits += 1;
    if (log.eventType === "program_inspect") bucket.inspects += 1;
  }

  for (const lead of leads) {
    const key = lead.createdAt.slice(0, 10);
    const bucket = byDate.get(key);
    if (bucket) bucket.inquiries += 1;
  }

  for (const day of days) {
    const bucket = byDate.get(day.date);
    if (bucket) {
      day.visits = bucket.visits;
      day.inspects = bucket.inspects;
      day.inquiries = bucket.inquiries;
    }
  }

  const destMap = new Map<string, number>([
    ["Serbia", 0],
    ["Georgia", 0],
    ["Both", 0],
  ]);
  for (const lead of leads) {
    const dest = lead.destination === "Serbia" || lead.destination === "Georgia" ? lead.destination : "Both";
    destMap.set(dest, (destMap.get(dest) ?? 0) + 1);
  }

  return {
    dailySeries: days,
    funnel: [
      { stage: "Page visits", count: statCounts.pageViews },
      { stage: "Program views", count: statCounts.programInspections },
      { stage: "Cost runs", count: statCounts.calculatorRuns },
      { stage: "Leads", count: leads.length },
    ],
    destinationBreakdown: [...destMap.entries()].map(([destination, count]) => ({
      destination,
      count,
    })),
  };
}

export const getPublicSiteContent = createServerFn({ method: "GET" }).handler(
  async (): Promise<SiteContentPayload> => {
    const { content } = await loadMergedSiteContent();
    return content;
  },
);

export const getAdminAuthState = createServerFn({ method: "GET" }).handler(
  async (): Promise<AdminAuthState> => {
    if (getEnvAdminPasscode()) {
      return { mode: "env" };
    }
    const { getSql } = await import("./db");
    const sql = await getSql();
    const rows = await sql<{ count: number }>`
      select count(*)::int as count from admin_credentials where id = 1
    `;
    return {
      mode: (rows[0]?.count ?? 0) > 0 ? "claimed" : "unclaimed",
    };
  },
);

export const claimAdminPasscode = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        passcode: z.string().min(8, "Use at least 8 characters for the backoffice passcode.").max(128),
        confirmPasscode: z.string().min(8).max(128),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<AdminSessionResult> => {
    if (getEnvAdminPasscode()) {
      throw new Error("Backoffice passcode is managed via server environment settings.");
    }
    if (data.passcode !== data.confirmPasscode) {
      throw new Error("Passcodes do not match.");
    }

    const { randomBytes, scryptSync } = await import("node:crypto");
    const { getSql } = await import("./db");
    const sql = await getSql();

    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync(data.passcode, salt, 64).toString("hex");

    const inserted = await sql<{ id: number }>`
      insert into admin_credentials (id, password_hash, salt)
      values (1, ${hash}, ${salt})
      on conflict (id) do nothing
      returning id
    `;

    if (inserted.length === 0) {
      throw new Error("Backoffice access has already been claimed. Please sign in.");
    }

    await recordAuditLog("Master Admin", "auth_claim", "Backoffice", "Initial passcode claimed");
    return issueAdminSession("claimed", {
      advisorId: null,
      advisorName: "Master Admin",
      advisorEmail: "",
      advisorRole: "admin",
    });
  });

export const signInAdmin = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        email: z.string().trim().max(160).optional().default(""),
        passcode: z.string().min(1, "Enter the backoffice passcode.").max(128),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<AdminSessionResult> => {
    const { createHash, scryptSync, timingSafeEqual } = await import("node:crypto");
    const email = data.email.trim().toLowerCase();
    const envPasscode = getEnvAdminPasscode();

    if (email) {
      const { getSql } = await import("./db");
      const sql = await getSql();
      const rows = await sql<{
        id: number;
        name: string;
        email: string;
        role: string;
        password_hash: string;
        salt: string;
        active: boolean;
      }>`
        select id, name, email, role, password_hash, salt, active
        from admin_advisors
        where lower(email) = ${email}
        limit 1
      `;
      if (rows.length === 0) {
        throw new Error("Invalid advisor email or passcode.");
      }
      const advisor = rows[0];
      if (!advisor.active) {
        throw new Error("This advisor account is currently deactivated.");
      }
      const expected = Buffer.from(advisor.password_hash, "hex");
      const actual = scryptSync(data.passcode, advisor.salt, 64);
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        throw new Error("Invalid advisor email or passcode.");
      }
      const mode: "env" | "claimed" = envPasscode ? "env" : "claimed";
      await recordAuditLog(advisor.name, "auth_signin", advisor.email, "Advisor signed in");
      return issueAdminSession(mode, {
        advisorId: Number(advisor.id),
        advisorName: advisor.name,
        advisorEmail: advisor.email,
        advisorRole: advisor.role === "admin" ? "admin" : "advisor",
      });
    }

    if (envPasscode) {
      const a = createHash("sha256").update(data.passcode).digest();
      const b = createHash("sha256").update(envPasscode).digest();
      if (!timingSafeEqual(a, b)) {
        throw new Error("Invalid backoffice passcode.");
      }
      await recordAuditLog("Master Admin", "auth_signin", "Master", "Signed in via environment secret");
      return issueAdminSession("env", {
        advisorId: null,
        advisorName: "Master Admin",
        advisorEmail: "",
        advisorRole: "admin",
      });
    }

    const { getSql } = await import("./db");
    const sql = await getSql();
    const creds = await sql<{ password_hash: string; salt: string }>`
      select password_hash, salt from admin_credentials where id = 1 limit 1
    `;
    if (creds.length === 0) {
      throw new Error("Backoffice access has not been configured yet.");
    }

    const expected = Buffer.from(creds[0].password_hash, "hex");
    const actual = scryptSync(data.passcode, creds[0].salt, 64);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw new Error("Invalid backoffice passcode.");
    }

    await recordAuditLog("Master Admin", "auth_signin", "Master", "Master passcode sign-in");
    return issueAdminSession("claimed", {
      advisorId: null,
      advisorName: "Master Admin",
      advisorEmail: "",
      advisorRole: "admin",
    });
  });

export const signOutAdmin = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z.object({ token: z.string().optional().default("") }).parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const token = await resolveBearerToken(data.token);
    if (token) {
      const tokenHash = await hashSessionToken(token);
      const { getSql } = await import("./db");
      const sql = await getSql();
      await sql`delete from admin_sessions where token_hash = ${tokenHash}`;
    }
    return { ok: true };
  });

export const updateAdminPasscode = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        currentPasscode: z.string().min(1).max(128),
        newPasscode: z.string().min(8, "New passcode must be at least 8 characters.").max(128),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { authMode, actor } = await verifyAdminSession(data.token);
    const { randomBytes, scryptSync, timingSafeEqual } = await import("node:crypto");
    const { getSql } = await import("./db");
    const sql = await getSql();

    if (actor.advisorId) {
      const rows = await sql<{ password_hash: string; salt: string }>`
        select password_hash, salt from admin_advisors where id = ${actor.advisorId} limit 1
      `;
      if (rows.length === 0) throw new Error("Advisor account not found.");
      const expected = Buffer.from(rows[0].password_hash, "hex");
      const actual = scryptSync(data.currentPasscode, rows[0].salt, 64);
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        throw new Error("Current passcode is incorrect.");
      }
      const nextSalt = randomBytes(16).toString("hex");
      const nextHash = scryptSync(data.newPasscode, nextSalt, 64).toString("hex");
      await sql`
        update admin_advisors
        set password_hash = ${nextHash}, salt = ${nextSalt}
        where id = ${actor.advisorId}
      `;
      await recordAuditLog(actor.advisorName, "passcode_update", actor.advisorEmail, "Advisor rotated own passcode");
      return { ok: true };
    }

    if (authMode === "env") {
      throw new Error("Master passcode is overridden by server environment ADMIN_PASSCODE.");
    }

    const creds = await sql<{ password_hash: string; salt: string }>`
      select password_hash, salt from admin_credentials where id = 1 limit 1
    `;
    if (creds.length === 0) {
      throw new Error("Admin credential record not found.");
    }
    const expected = Buffer.from(creds[0].password_hash, "hex");
    const actual = scryptSync(data.currentPasscode, creds[0].salt, 64);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw new Error("Current passcode is incorrect.");
    }

    const nextSalt = randomBytes(16).toString("hex");
    const nextHash = scryptSync(data.newPasscode, nextSalt, 64).toString("hex");
    await sql`
      update admin_credentials
      set password_hash = ${nextHash}, salt = ${nextSalt}, updated_at = now()
      where id = 1
    `;
    await recordAuditLog(actor.advisorName, "passcode_update", "Master", "Master passcode rotated");
    return { ok: true };
  });

export const getBackofficeSnapshot = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z.object({ token: z.string().optional().default("") }).parse(data),
  )
  .handler(async ({ data }): Promise<BackofficeSnapshot> => {
    const { authMode, actor } = await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();

    const [{ content, overriddenSections }, leadRows, logRows, statRows, advisorRows, auditRows] =
      await Promise.all([
        loadMergedSiteContent(),
        sql<InquiryDbRow>`
          select
            id, reference_code, lead_name, country_of_origin, destination,
            program_id, program_title, intake_plan, preferred_channel,
            contact_handle, questions, status, priority, assigned_advisor,
            internal_notes, visitor_session_id, next_followup_at, checklist,
            created_at, updated_at
          from inquiries
          order by created_at desc
          limit 500
        `,
        sql<{
          id: number;
          session_id: string;
          path: string;
          event_type: string;
          event_label: string;
          country_filter: string;
          referrer: string;
          viewport_width: number;
          user_agent: string;
          created_at: string | Date;
        }>`
          select
            id, session_id, path, event_type, event_label, country_filter,
            referrer, viewport_width, user_agent, created_at
          from visitor_logs
          order by created_at desc
          limit 1000
        `,
        sql<{
          total_events: number;
          unique_visitors: number;
          page_views: number;
          program_inspections: number;
          calculator_runs: number;
        }>`
          select
            count(*)::int as total_events,
            count(distinct session_id)::int as unique_visitors,
            count(*) filter (where event_type = 'page_view')::int as page_views,
            count(*) filter (where event_type = 'program_inspect')::int as program_inspections,
            count(*) filter (where event_type = 'calculator_use')::int as calculator_runs
          from visitor_logs
        `,
        sql<{
          id: number;
          name: string;
          email: string;
          role: string;
          active: boolean;
          created_at: string | Date;
        }>`
          select id, name, email, role, active, created_at
          from admin_advisors
          order by name asc
        `,
        sql<{
          id: number;
          actor_name: string;
          action: string;
          target: string;
          detail: string;
          created_at: string | Date;
        }>`
          select id, actor_name, action, target, detail, created_at
          from audit_logs
          order by created_at desc
          limit 100
        `,
      ]);

    const leads = leadRows.map(mapInquiryRow);
    const visitorLogs: VisitorLogRecord[] = logRows.map((r) => ({
      id: Number(r.id),
      sessionId: r.session_id,
      path: r.path,
      eventType: (r.event_type || "page_view") as VisitorEventType,
      eventLabel: r.event_label ?? "",
      countryFilter: r.country_filter ?? "",
      referrer: r.referrer ?? "",
      viewportWidth: Number(r.viewport_width ?? 0),
      userAgent: r.user_agent ?? "",
      createdAt: new Date(r.created_at).toISOString(),
    }));

    const advisors: AdvisorAccountRecord[] = advisorRows.map((a) => ({
      id: Number(a.id),
      name: a.name,
      email: a.email,
      role: a.role === "admin" ? "admin" : "advisor",
      active: Boolean(a.active),
      createdAt: new Date(a.created_at).toISOString(),
    }));

    const auditLogs: AuditLogRecord[] = auditRows.map((a) => ({
      id: Number(a.id),
      actorName: a.actor_name,
      action: a.action,
      target: a.target ?? "",
      detail: a.detail ?? "",
      createdAt: new Date(a.created_at).toISOString(),
    }));

    const s = statRows[0];
    const nowEndOfDay = new Date();
    nowEndOfDay.setHours(23, 59, 59, 999);
    const dueFollowups = leads.filter(
      (l) =>
        l.status !== "archived" &&
        l.nextFollowupAt &&
        new Date(l.nextFollowupAt).getTime() <= nowEndOfDay.getTime(),
    ).length;

    const analytics = buildAnalyticsSummary(leads, visitorLogs, {
      pageViews: s?.page_views ?? 0,
      programInspections: s?.program_inspections ?? 0,
      calculatorRuns: s?.calculator_runs ?? 0,
    });

    return {
      content,
      leads,
      visitorLogs,
      advisors,
      auditLogs,
      analytics,
      stats: {
        totalLeads: leads.length,
        newLeads: leads.filter((l) => l.status === "new").length,
        qualifiedLeads: leads.filter((l) => l.status === "qualified" || l.status === "applied").length,
        dueFollowups,
        totalEvents: s?.total_events ?? 0,
        uniqueVisitors: s?.unique_visitors ?? 0,
        programInspections: s?.program_inspections ?? 0,
        calculatorRuns: s?.calculator_runs ?? 0,
      },
      authMode,
      actor,
      overriddenSections,
    };
  });

const sectionKeySchema = z.enum([
  "siteInfo",
  "contactChannels",
  "institutions",
  "programs",
  "cityBudgets",
  "places",
  "mediaSlots",
  "livingConditions",
]);

export const saveCmsSection = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        sectionKey: sectionKeySchema,
        payload: z.unknown(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true; savedAt: string }> => {
    const { actor } = await verifyAdminSession(data.token);
    const sanitized = sanitizeCmsSectionPayload(data.sectionKey, data.payload);
    const serialized = JSON.stringify(sanitized);
    if (serialized.length > 4_000_000) {
      throw new Error("Section payload exceeds safe storage size limit.");
    }

    const { getSql } = await import("./db");
    const sql = await getSql();
    await sql`
      insert into site_config (section_key, payload, updated_at)
      values (${data.sectionKey}, ${serialized}::jsonb, now())
      on conflict (section_key) do update
      set payload = excluded.payload, updated_at = now()
    `;
    await recordAuditLog(actor.advisorName, "cms_save", data.sectionKey, "Published live CMS section");
    return { ok: true, savedAt: new Date().toISOString() };
  });

export const resetCmsSection = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        sectionKey: sectionKeySchema,
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<SiteContentPayload> => {
    const { actor } = await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();
    await sql`delete from site_config where section_key = ${data.sectionKey}`;
    await recordAuditLog(actor.advisorName, "cms_reset", data.sectionKey, "Restored factory defaults");
    const { content } = await loadMergedSiteContent();
    return content;
  });

export const updateLeadRecord = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        id: z.number().int().positive(),
        leadName: z.string().trim().max(120),
        countryOfOrigin: z.string().trim().max(120),
        destination: z.enum(["Serbia", "Georgia", "Both"]),
        programTitle: z.string().trim().max(240),
        intakePlan: z.string().trim().max(80),
        preferredChannel: z.enum(["email", "whatsapp", "phone"]),
        contactHandle: z.string().trim().max(160),
        status: z.enum(["new", "contacted", "qualified", "applied", "archived"]),
        priority: z.enum(["low", "normal", "high", "urgent"]),
        assignedAdvisor: z.string().trim().max(120),
        internalNotes: z.string().trim().max(3000),
        nextFollowupAt: z.string().nullable().optional(),
        checklist: z.record(z.string(), z.boolean()).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { actor } = await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();

    const prevRows = await sql<{
      reference_code: string;
      status: string;
      priority: string;
      assigned_advisor: string;
      next_followup_at: string | Date | null;
      checklist: unknown;
    }>`
      select reference_code, status, priority, assigned_advisor, next_followup_at, checklist
      from inquiries
      where id = ${data.id}
      limit 1
    `;
    const prev = prevRows[0];
    const nextChecklist = data.checklist ?? (prev ? parseChecklist(prev.checklist) : {});
    const nextFollowupIso =
      data.nextFollowupAt === undefined
        ? prev?.next_followup_at
          ? new Date(prev.next_followup_at).toISOString()
          : null
        : data.nextFollowupAt;

    await sql`
      update inquiries
      set
        lead_name = ${data.leadName},
        country_of_origin = ${data.countryOfOrigin},
        destination = ${data.destination},
        program_title = ${data.programTitle},
        intake_plan = ${data.intakePlan},
        preferred_channel = ${data.preferredChannel},
        contact_handle = ${data.contactHandle},
        status = ${data.status},
        priority = ${data.priority},
        assigned_advisor = ${data.assignedAdvisor},
        internal_notes = ${data.internalNotes},
        next_followup_at = ${nextFollowupIso},
        checklist = ${JSON.stringify(nextChecklist)}::jsonb,
        updated_at = now()
      where id = ${data.id}
    `;

    if (prev) {
      const changes: string[] = [];
      if (prev.status !== data.status) {
        changes.push(`status ${prev.status} -> ${data.status}`);
        await sql`
          insert into lead_activities (inquiry_id, actor_name, activity_type, summary)
          values (${data.id}, ${actor.advisorName}, 'status_change', ${`Moved stage from ${prev.status} to ${data.status}`})
        `;
      }
      if (prev.assigned_advisor !== data.assignedAdvisor && data.assignedAdvisor) {
        changes.push(`advisor -> ${data.assignedAdvisor}`);
      }
      const prevFollowup = prev.next_followup_at
        ? new Date(prev.next_followup_at).toISOString().slice(0, 10)
        : "";
      const nextFollowup = nextFollowupIso ? nextFollowupIso.slice(0, 10) : "";
      if (prevFollowup !== nextFollowup) {
        changes.push(nextFollowup ? `follow-up ${nextFollowup}` : "cleared follow-up");
        await sql`
          insert into lead_activities (inquiry_id, actor_name, activity_type, summary)
          values (${data.id}, ${actor.advisorName}, 'followup', ${
            nextFollowup
              ? `Scheduled follow-up for ${new Date(nextFollowupIso!).toLocaleDateString()}`
              : "Cleared follow-up reminder"
          })
        `;
      }
      await recordAuditLog(
        actor.advisorName,
        "lead_update",
        prev.reference_code,
        changes.join(", ") || "Updated lead record",
      );
    }

    return { ok: true };
  });

export const bulkUpdateLeads = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        ids: z.array(z.number().int().positive()).min(1).max(200),
        status: z.enum(["new", "contacted", "qualified", "applied", "archived"]).optional(),
        priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
        assignedAdvisor: z.string().trim().max(120).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true; updated: number }> => {
    const { actor } = await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();

    let updated = 0;
    for (const id of data.ids) {
      await sql`
        update inquiries
        set
          status = coalesce(${data.status ?? null}, status),
          priority = coalesce(${data.priority ?? null}, priority),
          assigned_advisor = coalesce(${data.assignedAdvisor !== undefined ? data.assignedAdvisor : null}, assigned_advisor),
          updated_at = now()
        where id = ${id}
      `;
      if (data.status) {
        await sql`
          insert into lead_activities (inquiry_id, actor_name, activity_type, summary)
          values (${id}, ${actor.advisorName}, 'status_change', ${`Bulk status update -> ${data.status}`})
        `;
      }
      updated += 1;
    }

    const summaryParts = [
      data.status ? `status=${data.status}` : "",
      data.priority ? `priority=${data.priority}` : "",
      data.assignedAdvisor !== undefined ? `advisor=${data.assignedAdvisor || "unassigned"}` : "",
    ]
      .filter(Boolean)
      .join(", ");

    await recordAuditLog(
      actor.advisorName,
      "lead_bulk_update",
      `${updated} leads`,
      summaryParts || "Bulk update",
    );
    return { ok: true, updated };
  });

export const createManualLead = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        leadName: z.string().trim().min(1, "Name is required").max(120),
        countryOfOrigin: z.string().trim().max(120).optional().default(""),
        destination: z.enum(["Serbia", "Georgia", "Both"]),
        programTitle: z.string().trim().max(240).optional().default(""),
        intakePlan: z.string().trim().min(2).max(80),
        preferredChannel: z.enum(["email", "whatsapp", "phone"]),
        contactHandle: z.string().trim().max(160).optional().default(""),
        questions: z.string().trim().min(3).max(2000),
        status: z.enum(["new", "contacted", "qualified", "applied", "archived"]).default("new"),
        priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
        assignedAdvisor: z.string().trim().max(120).optional().default(""),
        internalNotes: z.string().trim().max(3000).optional().default(""),
        nextFollowupAt: z.string().nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true; referenceCode: string }> => {
    const { actor } = await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();
    const stamp = Date.now().toString(36).toUpperCase().slice(-5);
    const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
    const referenceCode = `CIG-${stamp}${rand}`;
    const rows = await sql<{ id: number }>`
      insert into inquiries (
        reference_code, lead_name, country_of_origin, destination, program_id,
        program_title, intake_plan, preferred_channel, contact_handle, questions,
        status, priority, assigned_advisor, internal_notes, next_followup_at
      ) values (
        ${referenceCode}, ${data.leadName}, ${data.countryOfOrigin}, ${data.destination}, '',
        ${data.programTitle || "General guidance inquiry"}, ${data.intakePlan},
        ${data.preferredChannel}, ${data.contactHandle}, ${data.questions},
        ${data.status}, ${data.priority}, ${data.assignedAdvisor}, ${data.internalNotes},
        ${data.nextFollowupAt ?? null}
      )
      returning id
    `;
    const newId = Number(rows[0]?.id ?? 0);
    if (newId > 0) {
      await sql`
        insert into lead_activities (inquiry_id, actor_name, activity_type, summary)
        values (${newId}, ${actor.advisorName}, 'created', ${`Logged manual lead (${data.destination})`})
      `;
    }
    await recordAuditLog(actor.advisorName, "lead_create", referenceCode, data.leadName);
    return { ok: true, referenceCode };
  });

export const deleteLeadRecord = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        id: z.number().int().positive(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { actor } = await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();
    const rows = await sql<{ reference_code: string }>`
      select reference_code from inquiries where id = ${data.id} limit 1
    `;
    await sql`delete from inquiries where id = ${data.id}`;
    await recordAuditLog(
      actor.advisorName,
      "lead_delete",
      rows[0]?.reference_code ?? String(data.id),
      "Deleted lead record",
    );
    return { ok: true };
  });

export const getLeadTimeline = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        inquiryId: z.number().int().positive(),
        visitorSessionId: z.string().optional().default(""),
      })
      .parse(data),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      activities: LeadActivityRecord[];
      visitorJourney: VisitorLogRecord[];
    }> => {
      await verifyAdminSession(data.token);
      const { getSql } = await import("./db");
      const sql = await getSql();

      const activityRows = await sql<{
        id: number;
        inquiry_id: number;
        actor_name: string;
        activity_type: string;
        summary: string;
        created_at: string | Date;
      }>`
        select id, inquiry_id, actor_name, activity_type, summary, created_at
        from lead_activities
        where inquiry_id = ${data.inquiryId}
        order by created_at desc
        limit 100
      `;

      const sid = data.visitorSessionId.trim();
      const journeyRows = sid
        ? await sql<{
            id: number;
            session_id: string;
            path: string;
            event_type: string;
            event_label: string;
            country_filter: string;
            referrer: string;
            viewport_width: number;
            user_agent: string;
            created_at: string | Date;
          }>`
            select id, session_id, path, event_type, event_label, country_filter,
                   referrer, viewport_width, user_agent, created_at
            from visitor_logs
            where session_id = ${sid}
            order by created_at asc
            limit 60
          `
        : [];

      return {
        activities: activityRows.map((a) => ({
          id: Number(a.id),
          inquiryId: Number(a.inquiry_id),
          actorName: a.actor_name,
          activityType: (a.activity_type || "note") as LeadActivityType,
          summary: a.summary,
          createdAt: new Date(a.created_at).toISOString(),
        })),
        visitorJourney: journeyRows.map((r) => ({
          id: Number(r.id),
          sessionId: r.session_id,
          path: r.path,
          eventType: (r.event_type || "page_view") as VisitorEventType,
          eventLabel: r.event_label ?? "",
          countryFilter: r.country_filter ?? "",
          referrer: r.referrer ?? "",
          viewportWidth: Number(r.viewport_width ?? 0),
          userAgent: r.user_agent ?? "",
          createdAt: new Date(r.created_at).toISOString(),
        })),
      };
    },
  );

export const addLeadActivity = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        inquiryId: z.number().int().positive(),
        activityType: z.enum(["note", "outreach", "followup", "checklist"]).default("note"),
        summary: z.string().trim().min(2).max(1000),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<LeadActivityRecord> => {
    const { actor } = await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      inquiry_id: number;
      actor_name: string;
      activity_type: string;
      summary: string;
      created_at: string | Date;
    }>`
      insert into lead_activities (inquiry_id, actor_name, activity_type, summary)
      values (${data.inquiryId}, ${actor.advisorName}, ${data.activityType}, ${data.summary})
      returning id, inquiry_id, actor_name, activity_type, summary, created_at
    `;
    const r = rows[0];
    return {
      id: Number(r.id),
      inquiryId: Number(r.inquiry_id),
      actorName: r.actor_name,
      activityType: r.activity_type as LeadActivityType,
      summary: r.summary,
      createdAt: new Date(r.created_at).toISOString(),
    };
  });

export const createAdvisorAccount = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        name: z.string().trim().min(2, "Advisor name is required").max(80),
        email: z.string().trim().email("Enter a valid email address").max(160),
        role: z.enum(["admin", "advisor"]).default("advisor"),
        passcode: z.string().min(8, "Passcode must be at least 8 characters").max(128),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<AdvisorAccountRecord> => {
    const { actor } = await verifyAdminSession(data.token);
    if (actor.advisorRole !== "admin") {
      throw new Error("Only administrators can create team accounts.");
    }
    const { randomBytes, scryptSync } = await import("node:crypto");
    const { getSql } = await import("./db");
    const sql = await getSql();

    const email = data.email.toLowerCase();
    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync(data.passcode, salt, 64).toString("hex");

    const existing = await sql<{ id: number }>`
      select id from admin_advisors where lower(email) = ${email} limit 1
    `;
    if (existing.length > 0) {
      throw new Error("An advisor account with this email already exists.");
    }

    const rows = await sql<{
      id: number;
      name: string;
      email: string;
      role: string;
      active: boolean;
      created_at: string | Date;
    }>`
      insert into admin_advisors (name, email, role, password_hash, salt, active)
      values (${data.name}, ${email}, ${data.role}, ${hash}, ${salt}, true)
      returning id, name, email, role, active, created_at
    `;

    const r = rows[0];
    await recordAuditLog(actor.advisorName, "advisor_create", email, `Role: ${data.role}`);
    return {
      id: Number(r.id),
      name: r.name,
      email: r.email,
      role: r.role === "admin" ? "admin" : "advisor",
      active: Boolean(r.active),
      createdAt: new Date(r.created_at).toISOString(),
    };
  });

export const toggleAdvisorActive = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        id: z.number().int().positive(),
        active: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { actor } = await verifyAdminSession(data.token);
    if (actor.advisorRole !== "admin") {
      throw new Error("Only administrators can update team accounts.");
    }
    const { getSql } = await import("./db");
    const sql = await getSql();
    await sql`update admin_advisors set active = ${data.active} where id = ${data.id}`;
    await recordAuditLog(
      actor.advisorName,
      "advisor_status",
      `Advisor #${data.id}`,
      data.active ? "Activated" : "Deactivated",
    );
    return { ok: true };
  });

export const deleteAdvisorAccount = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        id: z.number().int().positive(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { actor } = await verifyAdminSession(data.token);
    if (actor.advisorRole !== "admin") {
      throw new Error("Only administrators can remove team accounts.");
    }
    const { getSql } = await import("./db");
    const sql = await getSql();
    await sql`delete from admin_advisors where id = ${data.id}`;
    await recordAuditLog(actor.advisorName, "advisor_delete", `Advisor #${data.id}`, "Removed account");
    return { ok: true };
  });

export const queryVisitorLogsPage = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
        search: z.string().trim().max(120).optional().default(""),
        eventType: z
          .enum([
            "all",
            "page_view",
            "program_inspect",
            "calculator_use",
            "compare_add",
            "inquiry_submit",
            "outbound_uni_click",
          ])
          .default("all"),
        countryFilter: z.enum(["all", "Serbia", "Georgia"]).default("all"),
        dateFrom: z.string().optional().default(""),
        dateTo: z.string().optional().default(""),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(10).max(100).default(25),
      })
      .parse(data),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      logs: VisitorLogRecord[];
      totalCount: number;
      page: number;
      pageSize: number;
    }> => {
      await verifyAdminSession(data.token);
      const { getSql } = await import("./db");
      const sql = await getSql();

      const conditions: string[] = [];
      const params: unknown[] = [];

      if (data.eventType !== "all") {
        params.push(data.eventType);
        conditions.push(`event_type = $${params.length}`);
      }
      if (data.countryFilter !== "all") {
        params.push(data.countryFilter);
        conditions.push(`country_filter = $${params.length}`);
      }
      if (data.dateFrom) {
        params.push(new Date(`${data.dateFrom}T00:00:00.000Z`).toISOString());
        conditions.push(`created_at >= $${params.length}`);
      }
      if (data.dateTo) {
        params.push(new Date(`${data.dateTo}T23:59:59.999Z`).toISOString());
        conditions.push(`created_at <= $${params.length}`);
      }
      if (data.search) {
        params.push(`%${data.search}%`);
        const p = `$${params.length}`;
        conditions.push(
          `(session_id ilike ${p} or event_label ilike ${p} or path ilike ${p} or country_filter ilike ${p} or referrer ilike ${p})`,
        );
      }

      const whereSql = conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";
      const offset = (data.page - 1) * data.pageSize;

      const countRows = await sql.query<{ count: number }>(
        `select count(*)::int as count from visitor_logs ${whereSql}`,
        params,
      );
      const totalCount = Number(countRows[0]?.count ?? 0);

      const pageParams = [...params, data.pageSize, offset];
      const rows = await sql.query<{
        id: number;
        session_id: string;
        path: string;
        event_type: string;
        event_label: string;
        country_filter: string;
        referrer: string;
        viewport_width: number;
        user_agent: string;
        created_at: string | Date;
      }>(
        `select id, session_id, path, event_type, event_label, country_filter,
                referrer, viewport_width, user_agent, created_at
         from visitor_logs
         ${whereSql}
         order by created_at desc
         limit $${pageParams.length - 1} offset $${pageParams.length}`,
        pageParams,
      );

      return {
        logs: rows.map((r) => ({
          id: Number(r.id),
          sessionId: r.session_id,
          path: r.path,
          eventType: (r.event_type || "page_view") as VisitorEventType,
          eventLabel: r.event_label ?? "",
          countryFilter: r.country_filter ?? "",
          referrer: r.referrer ?? "",
          viewportWidth: Number(r.viewport_width ?? 0),
          userAgent: r.user_agent ?? "",
          createdAt: new Date(r.created_at).toISOString(),
        })),
        totalCount,
        page: data.page,
        pageSize: data.pageSize,
      };
    },
  );

export const clearVisitorLogs = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { actor } = await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();
    await sql`delete from visitor_logs`;
    await recordAuditLog(actor.advisorName, "logs_clear", "Visitor logs", "Cleared all visitor logs");
    return { ok: true };
  });
