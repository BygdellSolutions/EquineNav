"use client";

import { useRef, useState, type FormEvent } from "react";

import { CurrencyField } from "@/components/profile/CodeFields";
import { Button } from "@/components/ui/Button";
import { ErrorSummary } from "@/components/ui/ErrorSummary";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { newRequestKey } from "@/features/organizations/request-key";
import { apiFetchAccount } from "@/lib/api/client";
import type { Organization, OrganizationCreate } from "@/lib/api/types";
import { problemsFrom, useMutation } from "@/lib/forms";
import { useLanguage } from "@/lib/i18n/language";
import { AUTH } from "@/lib/i18n/auth";

const CONTROLS = ["name", "default_currency"] as const;

/**
 * Create an organization and become its owner. Deliberately small: a name and a currency; the rest of the
 * business profile is completed later in Settings (and invoicing keeps its own checks).
 *
 * The currency starts as SEK (the owner's decision) and can be changed before creating, from the same searchable list
 * as in Settings.
 *
 * Retrying: each attempt carries a random request key. If the outcome is UNKNOWN (the network failed or the
 * server answered with an error after possibly committing) the same key and the same details are sent again, and
 * the backend returns the organization it already created instead of making another. A definite refusal (the
 * values were not valid, the account may not create organizations) discards the key.
 *
 * After success the page does a FULL navigation to `/o/{id}`: the organization is selected by the URL alone, and
 * nothing about it is stored (no cookie, no storage, no state that another tab could share).
 */
export function CreateOrganizationForm() {
  const t = AUTH[useLanguage()].organizations;
  const { pending, error, run } = useMutation();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("SEK");
  const [local, setLocal] = useState<Record<string, string[]>>({});
  const [unknownOutcome, setUnknownOutcome] = useState(false);
  const attempt = useRef<{ key: string; fingerprint: string } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body: OrganizationCreate = { name: name.trim(), default_currency: currency };
    const missing: Record<string, string[]> = {};
    if (body.name === "") missing.name = [t.enterName];
    setLocal(missing);
    if (Object.keys(missing).length > 0) return;

    // The same details after an unknown outcome reuse the key; changed details are a different request.
    const fingerprint = JSON.stringify(body);
    if (attempt.current === null || attempt.current.fingerprint !== fingerprint) attempt.current = { key: newRequestKey(), fingerprint };
    const key = attempt.current.key;

    let outcomeUnknown = false;
    const created = await run(async () => {
      const result = await apiFetchAccount<Organization>({ method: "POST", body, idempotencyKey: key });
      if (!result.ok && (result.error.kind === "network" || result.error.kind === "server")) outcomeUnknown = true;
      return result;
    });
    setUnknownOutcome(outcomeUnknown);
    if (created === null) {
      if (!outcomeUnknown) attempt.current = null;
      return;
    }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/o/${encodeURIComponent(created.id)}`);
  }

  const problems = problemsFrom(error, CONTROLS);
  const refused = error?.kind === "forbidden";

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="panel flex max-w-xl flex-col gap-4" data-testid="create-organization-form">
      <TextField label={t.name} name="name" value={name} onChange={setName} required error={local.name ?? problems.byField.name} autoComplete="organization" hint={t.nameHint} />
      <CurrencyField
        label={t.currency}
        name="default_currency"
        value={currency}
        onChange={setCurrency}
        required
        error={problems.byField.default_currency}
        hint={t.currencyHint}
      />
      {refused ? <Notice tone="error" testId="creation-refused">{t.refused}</Notice> : <ErrorSummary messages={problems.general} />}
      {unknownOutcome && (
        <Notice tone="error" testId="creation-unknown">
          {t.unknown}{" "}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="underline">{t.yourOrganizations}</a>.
        </Notice>
      )}
      <div>
        <Button type="submit" disabled={pending} data-testid="submit">
          {pending ? t.creating : t.create}
        </Button>
      </div>
    </form>
  );
}
