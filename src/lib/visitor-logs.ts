import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const visitorEventSchema = z.object({
  sessionId: z.string().trim().min(4).max(80),
  path: z.string().trim().max(180).default("/"),
  eventType: z.enum([
    "page_view",
    "program_inspect",
    "calculator_use",
    "compare_add",
    "inquiry_submit",
    "outbound_uni_click",
  ]),
  eventLabel: z.string().trim().max(240).optional().default(""),
  countryFilter: z.string().trim().max(40).optional().default(""),
  referrer: z.string().trim().max(240).optional().default(""),
  viewportWidth: z.number().int().min(0).max(10000).optional().default(0),
});

export const trackVisitorEvent = createServerFn({ method: "POST" })
  .validator((data: unknown) => visitorEventSchema.parse(data))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    let userAgent = "";
    try {
      const serverMod = await import("@tanstack/react-start/server");
      userAgent = (serverMod.getRequestHeader("user-agent") ?? "").slice(0, 260);
    } catch {
      userAgent = "";
    }

    const { getSql } = await import("./db");
    const sql = await getSql();
    await sql`
      insert into visitor_logs (
        session_id,
        path,
        event_type,
        event_label,
        country_filter,
        referrer,
        viewport_width,
        user_agent
      ) values (
        ${data.sessionId},
        ${data.path},
        ${data.eventType},
        ${data.eventLabel},
        ${data.countryFilter},
        ${data.referrer},
        ${data.viewportWidth},
        ${userAgent}
      )
    `;

    return { ok: true };
  });
