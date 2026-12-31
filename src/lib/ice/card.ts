import type { Medical } from "@/lib/vault/types";

export const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

/** Commas, semicolons and line breaks have a meaning in a vCard. */
const escape = (text: string): string => text.trim().replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
const phone = (text: string): string => text.replace(/[^\d+]/g, "");
const people = (medical: Medical) => medical.contacts.filter((contact) => contact.phone.trim());

/**
 * What stands in the QR code. A vCard, because the camera of every phone opens one without a connection and offers to call. Labels of
 * numbers get lost on Android, so the note repeats who is who.
 */
export function medicalCard(medical: Medical): string {
  const contacts = people(medical);
  const note = [
    medical.bloodType && `Blood type: ${medical.bloodType}`,
    medical.allergies.trim() && `Allergies: ${medical.allergies.trim()}`,
    medical.conditions.trim() && `Conditions: ${medical.conditions.trim()}`,
    medical.medications.trim() && `Medicines: ${medical.medications.trim()}`,
    medical.insuranceId.trim() && `Insurance: ${medical.insuranceId.trim()}`,
    ...contacts.map((contact) => `Call ${contact.name.trim()}${contact.relationship.trim() ? ` (${contact.relationship.trim()})` : ""}: ${contact.phone.trim()}`),
  ].filter(Boolean).join("\n");
  return [
    "BEGIN:VCARD", "VERSION:3.0", `N:${escape(medical.fullName)};;;ICE;`, `FN:ICE ${escape(medical.fullName)}`,
    ...contacts.flatMap((contact, at) => [`item${at + 1}.TEL:${phone(contact.phone)}`, `item${at + 1}.X-ABLabel:${escape([contact.name, contact.relationship].filter(Boolean).join(", "))}`]),
    `NOTE:${escape(note)}`, "END:VCARD",
  ].join("\r\n");
}
/** For the few scanners that show text only. */
export function medicalText(medical: Medical): string {
  return [
    "MEDICAL EMERGENCY (ICE)", medical.fullName.trim(), medical.bloodType && `Blood type: ${medical.bloodType}`, medical.allergies.trim() && `Allergies: ${medical.allergies.trim()}`,
    medical.conditions.trim() && `Conditions: ${medical.conditions.trim()}`, medical.medications.trim() && `Medicines: ${medical.medications.trim()}`, medical.insuranceId.trim() && `Insurance: ${medical.insuranceId.trim()}`,
    ...people(medical).map((contact) => `Call ${contact.name.trim()}${contact.relationship.trim() ? ` (${contact.relationship.trim()})` : ""}: ${contact.phone.trim()}`),
  ].filter(Boolean).join("\n");
}
/** Beyond this, the squares get too small to be read from a phone at arm's length. */
export const MAX_BYTES = 620;
export const cardBytes = (text: string): number => new TextEncoder().encode(text).length;
/** What a rescuer can't do without. */
export function missing(medical: Medical): string[] {
  return [!medical.fullName.trim() && "your name", people(medical).length === 0 && "one emergency contact with a number"].filter((one): one is string => Boolean(one));
}
