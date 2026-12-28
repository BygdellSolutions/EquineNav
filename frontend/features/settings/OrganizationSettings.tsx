"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { CurrencyField } from "@/components/profile/CodeFields";
import { PROFILE_CONTROLS, ProfileFields } from "@/components/profile/ProfileFields";
import { useOrgId } from "@/components/shell/org-context";
import { Button } from "@/components/ui/Button";
import { ErrorSummary } from "@/components/ui/ErrorSummary";
import { SelectField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { apiFetch } from "@/lib/api/client";
import type { DocumentLanguage, Organization, OrganizationUpdate, ProfileField } from "@/lib/api/types";
import { useLanguage } from "@/lib/i18n/language";
import { SETTINGS } from "@/lib/i18n/settings";
import { COMMON } from "@/lib/i18n/common";
import { blankToNull, problemsFrom, useMutation } from "@/lib/forms";
import { PROFILE_FIELDS, profileChanges, profileState, type ProfileState } from "@/lib/profile";

import { YesNo } from "@/components/ui/YesNo";
import { SELLER_CONTROLS, SellerFields, SettingsGroup, sellerChanges, sellerRows, sellerState, type SellerState } from "./SellerFields";

const CONTROLS = ["name", "legal_name", "default_currency", "timezone", "default_language", "document_language", ...PROFILE_CONTROLS, ...SELLER_CONTROLS] as const;

// Zone names the browser knows, offered as suggestions (the backend decides what is valid). Read only in the
// browser: the server renders none, so the lists can never differ between the server's and the browser's render.
const NO_ZONES: readonly string[] = [];
let browserZones: readonly string[] | undefined;
const zoneSuggestions = () => (browserZones ??= typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : NO_ZONES);
const noSubscription = () => () => {};

/**
 * The organization's settings. An owner or admin gets the form; everyone else sees the same
 * values read-only. (Hiding the form is a convenience: FastAPI refuses the change for any other
 * role, and the form's own errors show that answer.)
 */
export function OrganizationSettings({ organization, canEdit }: { organization: Organization; canEdit: boolean }) {
  return canEdit ? <SettingsForm organization={organization} /> : <ReadOnlySettings organization={organization} />;
}

function ReadOnlySettings({ organization }: { organization: Organization }) {
  const language = useLanguage();
  const t = SETTINGS[language];
  const common = COMMON[language];
  const rows: [string, string, string | null][] = [
    ["name", t.name, organization.name],
    ["legal_name", t.legalName, organization.legal_name],
    ["default_currency", t.currency, organization.default_currency],
    ["timezone", t.timezone, organization.timezone],
    ["default_language", t.defaultLanguage, organization.default_language === "sv" ? t.swedish : t.english],
    ["document_language", t.documentLanguage, organization.document_language === "sv" ? t.swedish : organization.document_language === "en" ? t.english : t.documentLanguageDefault],
    ...PROFILE_FIELDS.map((field): [string, string, string | null] => [field, common.profile[field], organization[field]]),
    ...sellerRows(organization, t),
  ];
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Notice testId="read-only">{t.readOnly}</Notice>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm" aria-label={t.formLabel}>
        {rows.map(([name, label, value]) => (
          <div key={name} className="contents">
            <dt className="font-medium">{label}</dt>
            <dd data-testid={`setting-${name}`}>{value === null ? <span className="text-zinc-500">{common.notSet}</span> : name === "approved_for_f_tax" ? <YesNo yes={value === "Yes"} /> : value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

interface FormState {
  name: string;
  legal_name: string;
  default_currency: string;
  timezone: string;
  default_language: DocumentLanguage;
  document_language: "" | DocumentLanguage;
  profile: ProfileState;
  seller: SellerState;
}

function toState(organization: Organization): FormState {
  return {
    name: organization.name,
    legal_name: organization.legal_name ?? "",
    default_currency: organization.default_currency ?? "",
    timezone: organization.timezone ?? "",
    default_language: organization.default_language,
    document_language: organization.document_language ?? "",
    profile: profileState(organization),
    seller: sellerState(organization),
  };
}

function currencyHint(organization: Organization, t: (typeof SETTINGS)["en"]): string {
  if (organization.default_currency === null) {
    return t.currencyNotSet;
  }
  if (organization.default_currency_locked) {
    return `${t.currencyFixed} ${organization.default_currency_lock_reason ?? ""}`.trim();
  }
  return t.currencyChangeable;
}

function timezoneHint(organization: Organization, t: (typeof SETTINGS)["en"]): string {
  if (organization.timezone === null) return t.timezoneNotSet(organization.today);
  return t.timezoneSet(organization.today);
}

function SettingsForm({ organization }: { organization: Organization }) {
  const t = SETTINGS[useLanguage()];
  const orgId = useOrgId();
  const router = useRouter();
  const { pending, error, run } = useMutation();
  const [record, setRecord] = useState(organization);
  const [state, setState] = useState<FormState>(() => toState(organization));
  const [notice, setNotice] = useState<"saved" | "unchanged" | null>(null);

  const zones = useSyncExternalStore(noSubscription, zoneSuggestions, () => NO_ZONES);
  const problems = problemsFrom(error, CONTROLS);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setState((current) => ({ ...current, [key]: value }));
  const setProfile = (field: ProfileField, value: string) => setState((current) => ({ ...current, profile: { ...current.profile, [field]: value } }));

  async function save() {
    // Only what changed is sent, so a save never overwrites a field it did not touch.
    const body: OrganizationUpdate = {};
    if (state.name !== record.name) body.name = state.name;
    if (blankToNull(state.legal_name) !== record.legal_name) body.legal_name = blankToNull(state.legal_name);
    if (state.default_currency !== (record.default_currency ?? "")) body.default_currency = state.default_currency;
    if (blankToNull(state.timezone.trim()) !== record.timezone) body.timezone = blankToNull(state.timezone.trim());
    if (state.default_language !== record.default_language) body.default_language = state.default_language;
    if ((state.document_language || null) !== record.document_language) body.document_language = state.document_language || null;
    Object.assign(body, profileChanges(state.profile, record), sellerChanges(state.seller, record));
    if (Object.keys(body).length === 0) {
      setNotice("unchanged");
      return;
    }
    const saved = await run(() => apiFetch<Organization>(orgId, "/organization", { method: "PATCH", body }));
    if (saved === null) return;
    setRecord(saved);
    setState(toState(saved)); // show what the backend stored (trimmed, upper-cased codes)
    setNotice("saved");
    router.refresh(); // the lock state, the shell's organization name and other pages follow the new settings
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    void save();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-xl flex-col gap-4" aria-label={t.formLabel}>
      <SettingsGroup title={t.groups.organization[0]} description={t.groups.organization[1]}>
      <TextField label={t.name} name="name" value={state.name} onChange={(value) => set("name", value)} error={problems.byField.name} autoComplete="off" hint={t.nameHint} />
      <TextField label={t.legalName} name="legal_name" value={state.legal_name} onChange={(value) => set("legal_name", value)} error={problems.byField.legal_name} autoComplete="off" hint={t.legalNameHint} />
      <CurrencyField
        label={t.currency}
        name="default_currency"
        value={state.default_currency}
        onChange={(value) => set("default_currency", value)}
        error={problems.byField.default_currency}
        disabled={record.default_currency_locked}
        hint={currencyHint(record, t)}
      />
      <TextField
        label={t.timezone}
        name="timezone"
        value={state.timezone}
        onChange={(value) => set("timezone", value)}
        error={problems.byField.timezone}
        autoComplete="off"
        list="timezone-suggestions"
        hint={timezoneHint(record, t)}
      />
      <datalist id="timezone-suggestions">
        {zones.map((zone) => (
          <option key={zone} value={zone} />
        ))}
      </datalist>
      <SelectField
        label={t.defaultLanguage}
        name="default_language"
        value={state.default_language}
        onChange={(value) => set("default_language", value as DocumentLanguage)}
        options={[
          { value: "sv", label: t.swedish },
          { value: "en", label: t.english },
        ]}
        error={problems.byField.default_language}
        hint={t.defaultLanguageHint}
      />
      <SelectField
        label={t.documentLanguage}
        name="document_language"
        value={state.document_language}
        onChange={(value) => set("document_language", value as FormState["document_language"])}
        options={[
          { value: "", label: t.documentLanguageDefault },
          { value: "sv", label: t.swedish },
          { value: "en", label: t.english },
        ]}
        error={problems.byField.document_language}
        hint={t.documentLanguageHint}
      />
      </SettingsGroup>
      <SettingsGroup title={t.groups.profile[0]} description={t.groups.profile[1]}>
        <ProfileFields state={state.profile} onChange={setProfile} errors={problems.byField} />
      </SettingsGroup>
      <SellerFields state={state.seller} onChange={(seller) => set("seller", seller)} errors={problems.byField} />
      <ErrorSummary messages={problems.general} />
      {notice === "saved" && <Notice testId="saved">{t.saved}</Notice>}
      {notice === "unchanged" && <Notice testId="unchanged">{t.noChanges}</Notice>}
      <div>
        <Button type="submit" disabled={pending} data-testid="submit">
          {pending ? t.saving : t.save}
        </Button>
      </div>
    </form>
  );
}
