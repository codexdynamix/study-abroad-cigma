import { z } from "zod";
import { apiRequest } from "@/lib/api-client";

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

export type VisitorEventInput = z.infer<typeof visitorEventSchema>;

export async function trackVisitorEvent(input: { data: VisitorEventInput }): Promise<{ ok: true }> {
  const parsed = visitorEventSchema.parse(input.data);
  return apiRequest<{ ok: true }>("/visitor-logs", {
    method: "POST",
    body: parsed,
  });
}
