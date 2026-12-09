import type { VisitorEventType } from "@/lib/cms-types";
import { trackVisitorEvent } from "@/lib/visitor-logs";

const SESSION_KEY = "cigma_visitor_sid_v1";
let memorySessionId = "";

export function getVisitorSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  if (memorySessionId) return memorySessionId;
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) {
      memorySessionId = existing;
      return existing;
    }
    const created =
      typeof window.crypto?.randomUUID === "function"
        ? window.crypto.randomUUID()
        : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(SESSION_KEY, created);
    memorySessionId = created;
    return created;
  } catch {
    memorySessionId = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    return memorySessionId;
  }
}

export function logVisitorEvent(
  eventType: VisitorEventType,
  eventLabel = "",
  countryFilter = "",
) {
  if (typeof window === "undefined") return;
  try {
    const sessionId = getVisitorSessionId();
    const path = `${window.location.pathname}${window.location.hash || ""}`.slice(0, 180);
    const referrer = (document.referrer || "").slice(0, 240);
    const viewportWidth = Math.round(window.innerWidth || 0);
    void trackVisitorEvent({
      data: {
        sessionId,
        path,
        eventType,
        eventLabel: eventLabel.slice(0, 240),
        countryFilter: countryFilter.slice(0, 40),
        referrer,
        viewportWidth,
      },
    }).catch(() => {
      // Never disrupt visitor experience if analytics fails
    });
  } catch {
    // Ignore tracking failures
  }
}
