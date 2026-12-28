"use client";

import type { ReactNode } from "react";

import { DecimalField, SelectField, TextField } from "@/components/ui/Field";
import type { FieldErrors } from "@/lib/api/errors";
import type { DocumentLanguage, Organization, OrganizationUpdate, SellerTextField } from "@/lib/api/types";
import { blankToNull } from "@/lib/forms";
import { useLanguage } from "@/lib/i18n/language";
import { SETTINGS } from "@/lib/i18n/settings";
import { COMMON } from "@/lib/i18n/common";

export const SELLER_TEXT_FIELDS: readonly SellerTextField[] = ["phone", "email", "registered_office", "website", "bankgiro", "plusgiro", "iban", "bic"];
export const SELLER_CONTROLS = [...SELLER_TEXT_FIELDS, "payment_terms_days", "reminder_fee", "reminder_days", "approved_for_f_tax", "document_language"] as const;

type Text = (typeof SETTINGS)["en"];

const hints = (t: Text): Partial<Record<SellerTextField, string>> => ({ registered_office: t.registeredOfficeHint, iban: t.ibanHint, bic: t.bicHint });

export interface SellerState {
  text: Record<SellerTextField, string>;
  payment_terms_days: string;
  reminder_fee: string;
  reminder_days: string;
  approved_for_f_tax: "" | "yes" | "no";
  document_language: "" | DocumentLanguage;
}

export function sellerState(organization: Organization): SellerState {
  return {
    text: Object.fromEntries(SELLER_TEXT_FIELDS.map((field) => [field, organization[field] ?? ""])) as Record<SellerTextField, string>,
    payment_terms_days: organization.payment_terms_days === null ? "" : String(organization.payment_terms_days),
    reminder_fee: organization.reminder_fee,
    reminder_days: String(organization.reminder_days),
    approved_for_f_tax: organization.approved_for_f_tax === null ? "" : organization.approved_for_f_tax ? "yes" : "no",
    document_language: organization.document_language ?? "",
  };
}

/** Only what changed, so a save never overwrites a field it did not touch. Days that are not a whole number go to the
 * backend as typed text, and its validation error is shown next to the field. */
export function sellerChanges(state: SellerState, record: Organization): OrganizationUpdate {
  const body: OrganizationUpdate = {};
  for (const field of SELLER_TEXT_FIELDS) {
    const value = blankToNull(state.text[field].trim());
    if (value !== record[field]) body[field] = value;
  }
  const days = state.payment_terms_days.trim();
  const daysValue = days === "" ? null : /^\d+$/.test(days) ? Number.parseInt(days, 10) : (days as unknown as number);
  if (daysValue !== record.payment_terms_days) body.payment_terms_days = daysValue;
  if (state.reminder_fee.trim() !== record.reminder_fee) body.reminder_fee = state.reminder_fee.trim(); // a decimal string; the backend checks 0 to 60
  const reminderDays = state.reminder_days.trim();
  if (reminderDays !== String(record.reminder_days)) body.reminder_days = /^\d+$/.test(reminderDays) ? Number.parseInt(reminderDays, 10) : (reminderDays as unknown as number); // typed text goes as is: the backend says what is wrong
  const fTax = state.approved_for_f_tax === "" ? null : state.approved_for_f_tax === "yes";
  if (fTax !== record.approved_for_f_tax) body.approved_for_f_tax = fTax;
  const language = state.document_language === "" ? null : state.document_language;
  if (language !== record.document_language) body.document_language = language;
  return body;
}

/** One titled block of the settings form, in a box of its own: a clear heading and one line saying what it is for. */
export function SettingsGroup({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <fieldset className="panel flex flex-col gap-4">
      <legend className="float-left w-full pb-1 text-base font-semibold">{title}</legend>
      {description && <p className="text-sm text-secondary">{description}</p>}
      {children}
    </fieldset>
  );
}

/** The seller's details in the order a person thinks of them: how to reach and pay you, how invoices are made out, how they are chased. */
export function SellerFields({ state, onChange, errors }: { state: SellerState; onChange: (state: SellerState) => void; errors: FieldErrors }) {
  const t = SETTINGS[useLanguage()];
  const common = COMMON[useLanguage()];
  const setText = (field: SellerTextField) => (value: string) => onChange({ ...state, text: { ...state.text, [field]: value } });
  return (
    <>
      <SettingsGroup title={t.groups.contact[0]} description={t.groups.contact[1]}>
        {SELLER_TEXT_FIELDS.map((field) => (
          <TextField key={field} label={t.seller[field]} name={field} value={state.text[field]} onChange={setText(field)} error={errors[field]} hint={hints(t)[field]} autoComplete="off" />
        ))}
      </SettingsGroup>
      <SettingsGroup title={t.groups.invoices[0]} description={t.groups.invoices[1]}>
        <SelectField
          label={t.documentLanguage}
          name="document_language"
          value={state.document_language}
          onChange={(value) => onChange({ ...state, document_language: value as SellerState["document_language"] })}
          options={[
            { value: "", label: t.documentLanguageNotSet },
            { value: "sv", label: t.swedish },
            { value: "en", label: t.english },
          ]}
          error={errors.document_language}
        />
        <TextField
          label={t.paymentTerms}
          name="payment_terms_days"
          value={state.payment_terms_days}
          onChange={(value) => onChange({ ...state, payment_terms_days: value })}
          error={errors.payment_terms_days}
          hint={t.paymentTermsHint}
          autoComplete="off"
        />
        <SelectField
          label={t.fTax}
          name="approved_for_f_tax"
          value={state.approved_for_f_tax}
          onChange={(value) => onChange({ ...state, approved_for_f_tax: value as SellerState["approved_for_f_tax"] })}
          options={[
            { value: "", label: t.notStated },
            { value: "yes", label: common.yes },
            { value: "no", label: common.no },
          ]}
          error={errors.approved_for_f_tax}
        />
      </SettingsGroup>
      <SettingsGroup title={t.groups.reminders[0]} description={t.groups.reminders[1]}>
        <TextField
          label={t.reminderDays}
          name="reminder_days"
          value={state.reminder_days}
          onChange={(value) => onChange({ ...state, reminder_days: value })}
          error={errors.reminder_days}
          hint={t.reminderDaysHint}
          autoComplete="off"
        />
        <DecimalField
          label={t.reminderFee}
          name="reminder_fee"
          value={state.reminder_fee}
          onChange={(value) => onChange({ ...state, reminder_fee: value })}
          error={errors.reminder_fee}
          hint={t.reminderFeeHint}
        />
      </SettingsGroup>
    </>
  );
}

/** The same values for someone who may only read them. */
export function sellerRows(organization: Organization, t: Text): [string, string, string | null][] {
  return [
    ...SELLER_TEXT_FIELDS.map((field): [string, string, string | null] => [field, t.seller[field], organization[field]]),
    ["payment_terms_days", t.paymentTerms, organization.payment_terms_days === null ? null : String(organization.payment_terms_days)],
    ["approved_for_f_tax", t.fTaxShort, organization.approved_for_f_tax === null ? null : organization.approved_for_f_tax ? "Yes" : "No"],
    ["document_language", t.documentLanguage, organization.document_language === "sv" ? t.swedish : organization.document_language === "en" ? t.english : null],
  ];
}
