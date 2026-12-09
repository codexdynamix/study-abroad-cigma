import { z } from "zod";
import { apiRequest } from "@/lib/api-client";

export const inquiryInputSchema = z.object({
  leadName: z.string().trim().max(120).optional().default(""),
  countryOfOrigin: z.string().trim().max(120).optional().default(""),
  destination: z.enum(["Serbia", "Georgia", "Both"]),
  programId: z.string().max(120).optional().default(""),
  programTitle: z.string().max(240).optional().default(""),
  intakePlan: z.string().min(2).max(80),
  preferredChannel: z.enum(["email", "whatsapp", "phone"]),
  contactHandle: z.string().max(160).optional().default(""),
  visitorSessionId: z.string().trim().max(80).optional().default(""),
  questions: z
    .string()
    .trim()
    .min(10, "Please share a short question or study goal (at least 10 characters).")
    .max(2000),
});

export type InquiryInput = z.infer<typeof inquiryInputSchema>;

export type InquiryReceipt = {
  referenceCode: string;
  leadName: string;
  destination: string;
  programTitle: string;
  intakePlan: string;
  preferredChannel: string;
  submittedAt: string;
};

export async function submitInquiry(input: { data: InquiryInput }): Promise<InquiryReceipt> {
  const parsed = inquiryInputSchema.parse(input.data);
  return apiRequest<InquiryReceipt>("/inquiries", {
    method: "POST",
    body: parsed,
  });
}
