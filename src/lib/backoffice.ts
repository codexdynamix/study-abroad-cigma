import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  getDefaultCmsContent,
  sanitizeImageSrc,
  sanitizeSafeUrl,
  type CmsSectionKey,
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

export type AdminSessionResult = {
  token: string;
  expiresAt: string;
  mode: "env" | "claimed";
};

export type BackofficeSnapshot = {
  content: SiteContentPayload;
  leads: LeadRecord[];
  visitorLogs: VisitorLogRecord[];
  stats: {
    totalLeads: number;
    newLeads: number;
    qualifiedLeads: number;
    totalEvents: number;
    uniqueVisitors: number;
    programInspections: number;
    calculatorRuns: number;
  };
  authMode: "env" | "claimed";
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

async function verifyAdminSession(explicitToken?: string): Promise<"env" | "claimed"> {
  const token = await resolveBearerToken(explicitToken);
  if (!token) {
    throw new Error("Unauthorized: please sign in to the backoffice.");
  }
  const tokenHash = await hashSessionToken(token);
  const { getSql } = await import("./db");
  const sql = await getSql();
  const rows = await sql<{ token_hash: string }>`
    select token_hash
    from admin_sessions
    where token_hash = ${tokenHash}
      and expires_at > now()
    limit 1
  `;
  if (rows.length === 0) {
    throw new Error("Session expired or invalid. Please sign in again.");
  }
  return getEnvAdminPasscode() ? "env" : "claimed";
}

async function issueAdminSession(mode: "env" | "claimed"): Promise<AdminSessionResult> {
  const { randomBytes } = await import("node:crypto");
  const { getSql } = await import("./db");
  const sql = await getSql();

  const token = randomBytes(32).toString("hex");
  const tokenHash = await hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);

  await sql`delete from admin_sessions where expires_at <= now()`;
  await sql`
    insert into admin_sessions (token_hash, expires_at)
    values (${tokenHash}, ${expiresAt.toISOString()})
  `;

  return {
    token,
    expiresAt: expiresAt.toISOString(),
    mode,
  };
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

    return issueAdminSession("claimed");
  });

export const signInAdmin = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        passcode: z.string().min(1, "Enter the backoffice passcode.").max(128),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<AdminSessionResult> => {
    const { createHash, scryptSync, timingSafeEqual } = await import("node:crypto");
    const envPasscode = getEnvAdminPasscode();

    if (envPasscode) {
      const a = createHash("sha256").update(data.passcode).digest();
      const b = createHash("sha256").update(envPasscode).digest();
      if (!timingSafeEqual(a, b)) {
        throw new Error("Invalid backoffice passcode.");
      }
      return issueAdminSession("env");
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

    return issueAdminSession("claimed");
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
    const authMode = await verifyAdminSession(data.token);
    if (authMode === "env") {
      throw new Error("Passcode is overridden by server environment ADMIN_PASSCODE.");
    }

    const { randomBytes, scryptSync, timingSafeEqual } = await import("node:crypto");
    const { getSql } = await import("./db");
    const sql = await getSql();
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
    return { ok: true };
  });

export const getBackofficeSnapshot = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z.object({ token: z.string().optional().default("") }).parse(data),
  )
  .handler(async ({ data }): Promise<BackofficeSnapshot> => {
    const authMode = await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();

    const [{ content, overriddenSections }, leadRows, logRows, statRows] = await Promise.all([
      loadMergedSiteContent(),
      sql<{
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
        created_at: string | Date;
        updated_at: string | Date;
      }>`
        select
          id, reference_code, lead_name, country_of_origin, destination,
          program_id, program_title, intake_plan, preferred_channel,
          contact_handle, questions, status, priority, assigned_advisor,
          internal_notes, created_at, updated_at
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
        limit 500
      `,
      sql<{
        total_events: number;
        unique_visitors: number;
        program_inspections: number;
        calculator_runs: number;
      }>`
        select
          count(*)::int as total_events,
          count(distinct session_id)::int as unique_visitors,
          count(*) filter (where event_type = 'program_inspect')::int as program_inspections,
          count(*) filter (where event_type = 'calculator_use')::int as calculator_runs
        from visitor_logs
      `,
    ]);

    const leads: LeadRecord[] = leadRows.map((r) => ({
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
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
    }));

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

    const s = statRows[0];

    return {
      content,
      leads,
      visitorLogs,
      stats: {
        totalLeads: leads.length,
        newLeads: leads.filter((l) => l.status === "new").length,
        qualifiedLeads: leads.filter((l) => l.status === "qualified" || l.status === "applied").length,
        totalEvents: s?.total_events ?? 0,
        uniqueVisitors: s?.unique_visitors ?? 0,
        programInspections: s?.program_inspections ?? 0,
        calculatorRuns: s?.calculator_runs ?? 0,
      },
      authMode,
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
    await verifyAdminSession(data.token);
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
    await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();
    await sql`delete from site_config where section_key = ${data.sectionKey}`;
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
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();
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
        updated_at = now()
      where id = ${data.id}
    `;
    return { ok: true };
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
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true; referenceCode: string }> => {
    await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();
    const stamp = Date.now().toString(36).toUpperCase().slice(-5);
    const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
    const referenceCode = `CIG-${stamp}${rand}`;
    await sql`
      insert into inquiries (
        reference_code, lead_name, country_of_origin, destination, program_id,
        program_title, intake_plan, preferred_channel, contact_handle, questions,
        status, priority, assigned_advisor, internal_notes
      ) values (
        ${referenceCode}, ${data.leadName}, ${data.countryOfOrigin}, ${data.destination}, '',
        ${data.programTitle || "General guidance inquiry"}, ${data.intakePlan},
        ${data.preferredChannel}, ${data.contactHandle}, ${data.questions},
        ${data.status}, ${data.priority}, ${data.assignedAdvisor}, ${data.internalNotes}
      )
    `;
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
    await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();
    await sql`delete from inquiries where id = ${data.id}`;
    return { ok: true };
  });

export const clearVisitorLogs = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        token: z.string().optional().default(""),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    await verifyAdminSession(data.token);
    const { getSql } = await import("./db");
    const sql = await getSql();
    await sql`delete from visitor_logs`;
    return { ok: true };
  });
