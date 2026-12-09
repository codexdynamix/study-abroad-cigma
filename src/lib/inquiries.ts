import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const inquiryInputSchema = z.object({
  destination: z.enum(["Serbia", "Georgia", "Both"]),
  programId: z.string().max(120).optional().default(""),
  programTitle: z.string().max(240).optional().default(""),
  intakePlan: z.string().min(2).max(80),
  preferredChannel: z.enum(["email", "whatsapp", "phone"]),
  contactHandle: z.string().max(160).optional().default(""),
  questions: z.string().trim().min(10, "Please share a short question or study goal (at least 10 characters).").max(2000),
});

export type InquiryInput = z.infer<typeof inquiryInputSchema>;

export type InquiryReceipt = {
  referenceCode: string;
  destination: string;
  programTitle: string;
  intakePlan: string;
  preferredChannel: string;
  submittedAt: string;
};

function generateReferenceCode(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `CIG-${stamp}${rand}`;
}

export const submitInquiry = createServerFn({ method: "POST" })
  .validator((data: unknown) => inquiryInputSchema.parse(data))
  .handler(async ({ data }): Promise<InquiryReceipt> => {
    const { getSql } = await import("./db");
    const sql = await getSql();
    const referenceCode = generateReferenceCode();
    const rows = await sql<{ created_at: string | Date }>`
      insert into inquiries (
        reference_code,
        destination,
        program_id,
        program_title,
        intake_plan,
        preferred_channel,
        contact_handle,
        questions
      ) values (
        ${referenceCode},
        ${data.destination},
        ${data.programId},
        ${data.programTitle},
        ${data.intakePlan},
        ${data.preferredChannel},
        ${data.contactHandle.trim()},
        ${data.questions.trim()}
      )
      returning created_at
    `;

    const createdAt = rows[0]?.created_at
      ? new Date(rows[0].created_at).toISOString()
      : new Date().toISOString();

    return {
      referenceCode,
      destination: data.destination,
      programTitle: data.programTitle || "General guidance inquiry",
      intakePlan: data.intakePlan,
      preferredChannel: data.preferredChannel,
      submittedAt: createdAt,
    };
  });
