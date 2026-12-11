import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "./connection";
import { consents, cottages, leads } from "@db/schema";
import { sendTelegramLead } from "../lib/telegram";
import { PRIVACY_POLICY_VERSION } from "@contracts/site";

export interface CreateLeadInput {
  name: string;
  phone: string;
  cottageId?: number;
  checkIn?: Date;
  checkOut?: Date;
  guests?: number;
  message?: string;
  source?: string;
}

export function hashPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.length === 11 && digits.startsWith("8") ? `7${digits.slice(1)}` : digits;
  return createHash("sha256").update(normalized).digest("hex");
}

export async function createLeadWithConsent(input: CreateLeadInput, ip: string) {
  const db = getDb();
  let propertyTitle: string | null = null;
  if (input.cottageId != null) {
    const [c] = await db
      .select({ title: cottages.title })
      .from(cottages)
      .where(eq(cottages.id, input.cottageId));
    propertyTitle = c?.title ?? null;
  }

  const leadId = await db.transaction(async (tx) => {
    const [result] = await tx.insert(leads).values({
      name: input.name,
      phone: input.phone,
      cottageId: input.cottageId ?? null,
      checkIn: input.checkIn ?? null,
      checkOut: input.checkOut ?? null,
      guests: input.guests ?? null,
      message: input.message ?? null,
    });
    const id = Number(result.insertId);
    await tx.insert(consents).values({
      leadId: id,
      subjectHash: hashPhone(input.phone),
      policyVersion: PRIVACY_POLICY_VERSION,
      ip: ip || null,
      source: input.source ?? "site_form",
    });
    return id;
  });

  await sendTelegramLead({
    propertyTitle,
    propertyId: input.cottageId ?? null,
    name: input.name,
    phone: input.phone,
    checkIn: input.checkIn ?? null,
    checkOut: input.checkOut ?? null,
    guests: input.guests ?? null,
    message: input.message ?? null,
  });

  return { ok: true as const, id: leadId };
}
