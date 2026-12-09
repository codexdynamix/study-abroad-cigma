import { apiRequest } from "@/lib/api-client";
import {
  getDefaultCmsContent,
  type AdvisorAccountRecord,
  type AdvisorRole,
  type AuditLogRecord,
  type CmsSectionKey,
  type LeadActivityRecord,
  type LeadActivityType,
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

function resolveToken(input: { headers?: { Authorization?: string }; data?: { token?: string } }): string {
  const fromData = input.data?.token?.trim() ?? "";
  if (fromData) return fromData;
  const auth = input.headers?.Authorization ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return "";
}

export async function getPublicSiteContent(): Promise<SiteContentPayload> {
  try {
    return await apiRequest<SiteContentPayload>("/site-content", { method: "GET" });
  } catch {
    return getDefaultCmsContent();
  }
}

export function getAdminAuthState(): Promise<AdminAuthState> {
  return apiRequest<AdminAuthState>("/admin/auth-state", { method: "GET" });
}

export function claimAdminPasscode(input: {
  data: { passcode: string; confirmPasscode: string };
}): Promise<AdminSessionResult> {
  return apiRequest<AdminSessionResult>("/admin/claim", {
    method: "POST",
    body: input.data,
  });
}

export function signInAdmin(input: {
  data: { email?: string; passcode: string };
}): Promise<AdminSessionResult> {
  return apiRequest<AdminSessionResult>("/admin/signin", {
    method: "POST",
    body: input.data,
  });
}

export function signOutAdmin(input: {
  headers?: { Authorization?: string };
  data: { token?: string };
}): Promise<{ ok: true }> {
  const token = resolveToken(input);
  return apiRequest<{ ok: true }>("/admin/signout", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function updateAdminPasscode(input: {
  headers?: { Authorization?: string };
  data: { token?: string; currentPasscode: string; newPasscode: string };
}): Promise<{ ok: true }> {
  const token = resolveToken(input);
  return apiRequest<{ ok: true }>("/admin/passcode", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function getBackofficeSnapshot(input: {
  headers?: { Authorization?: string };
  data: { token?: string };
}): Promise<BackofficeSnapshot> {
  const token = resolveToken(input);
  return apiRequest<BackofficeSnapshot>("/admin/snapshot", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function saveCmsSection(input: {
  headers?: { Authorization?: string };
  data: { token?: string; sectionKey: CmsSectionKey; payload: unknown };
}): Promise<{ ok: true; savedAt: string }> {
  const token = resolveToken(input);
  return apiRequest<{ ok: true; savedAt: string }>("/admin/cms/save", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function resetCmsSection(input: {
  headers?: { Authorization?: string };
  data: { token?: string; sectionKey: CmsSectionKey };
}): Promise<SiteContentPayload> {
  const token = resolveToken(input);
  return apiRequest<SiteContentPayload>("/admin/cms/reset", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function updateLeadRecord(input: {
  headers?: { Authorization?: string };
  data: {
    token?: string;
    id: number;
    leadName: string;
    countryOfOrigin: string;
    destination: "Serbia" | "Georgia" | "Both";
    programTitle: string;
    intakePlan: string;
    preferredChannel: "email" | "whatsapp" | "phone";
    contactHandle: string;
    status: LeadStatus;
    priority: LeadPriority;
    assignedAdvisor: string;
    internalNotes: string;
    nextFollowupAt?: string | null;
    checklist?: Record<string, boolean>;
  };
}): Promise<{ ok: true }> {
  const token = resolveToken(input);
  return apiRequest<{ ok: true }>("/admin/leads/update", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function bulkUpdateLeads(input: {
  headers?: { Authorization?: string };
  data: {
    token?: string;
    ids: number[];
    status?: LeadStatus;
    priority?: LeadPriority;
    assignedAdvisor?: string;
  };
}): Promise<{ ok: true; updated: number }> {
  const token = resolveToken(input);
  return apiRequest<{ ok: true; updated: number }>("/admin/leads/bulk-update", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function createManualLead(input: {
  headers?: { Authorization?: string };
  data: {
    token?: string;
    leadName: string;
    countryOfOrigin?: string;
    destination: "Serbia" | "Georgia" | "Both";
    programTitle?: string;
    intakePlan: string;
    preferredChannel: "email" | "whatsapp" | "phone";
    contactHandle?: string;
    questions: string;
    status?: LeadStatus;
    priority?: LeadPriority;
    assignedAdvisor?: string;
    internalNotes?: string;
    nextFollowupAt?: string | null;
  };
}): Promise<{ ok: true; referenceCode: string }> {
  const token = resolveToken(input);
  return apiRequest<{ ok: true; referenceCode: string }>("/admin/leads/create", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function deleteLeadRecord(input: {
  headers?: { Authorization?: string };
  data: { token?: string; id: number };
}): Promise<{ ok: true }> {
  const token = resolveToken(input);
  return apiRequest<{ ok: true }>("/admin/leads/delete", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function getLeadTimeline(input: {
  headers?: { Authorization?: string };
  data: { token?: string; inquiryId: number; visitorSessionId?: string };
}): Promise<{
  activities: LeadActivityRecord[];
  visitorJourney: VisitorLogRecord[];
}> {
  const token = resolveToken(input);
  return apiRequest<{
    activities: LeadActivityRecord[];
    visitorJourney: VisitorLogRecord[];
  }>("/admin/leads/timeline", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function addLeadActivity(input: {
  headers?: { Authorization?: string };
  data: {
    token?: string;
    inquiryId: number;
    activityType?: Exclude<LeadActivityType, "created" | "status_change">;
    summary: string;
  };
}): Promise<LeadActivityRecord> {
  const token = resolveToken(input);
  return apiRequest<LeadActivityRecord>("/admin/leads/activity", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function createAdvisorAccount(input: {
  headers?: { Authorization?: string };
  data: {
    token?: string;
    name: string;
    email: string;
    role: AdvisorRole;
    passcode: string;
  };
}): Promise<AdvisorAccountRecord> {
  const token = resolveToken(input);
  return apiRequest<AdvisorAccountRecord>("/admin/advisors/create", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function toggleAdvisorActive(input: {
  headers?: { Authorization?: string };
  data: { token?: string; id: number; active: boolean };
}): Promise<{ ok: true }> {
  const token = resolveToken(input);
  return apiRequest<{ ok: true }>("/admin/advisors/toggle", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function deleteAdvisorAccount(input: {
  headers?: { Authorization?: string };
  data: { token?: string; id: number };
}): Promise<{ ok: true }> {
  const token = resolveToken(input);
  return apiRequest<{ ok: true }>("/admin/advisors/delete", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function queryVisitorLogsPage(input: {
  headers?: { Authorization?: string };
  data: {
    token?: string;
    search?: string;
    eventType?: "all" | VisitorEventType;
    countryFilter?: "all" | "Serbia" | "Georgia";
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    pageSize?: number;
  };
}): Promise<{
  logs: VisitorLogRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
}> {
  const token = resolveToken(input);
  return apiRequest<{
    logs: VisitorLogRecord[];
    totalCount: number;
    page: number;
    pageSize: number;
  }>("/admin/visitor-logs/query", {
    method: "POST",
    token,
    body: input.data,
  });
}

export function clearVisitorLogs(input: {
  headers?: { Authorization?: string };
  data: { token?: string };
}): Promise<{ ok: true }> {
  const token = resolveToken(input);
  return apiRequest<{ ok: true }>("/admin/visitor-logs/clear", {
    method: "POST",
    token,
    body: input.data,
  });
}
