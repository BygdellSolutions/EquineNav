"use client";

import { CountryField } from "@/components/profile/CodeFields";
import { TextField } from "@/components/ui/Field";
import type { FieldErrors } from "@/lib/api/errors";
import { useLanguage } from "@/lib/i18n/language";
import { COMMON } from "@/lib/i18n/common";
import type { ProfileField } from "@/lib/api/types";
import { PROFILE_FIELDS, type ProfileState } from "@/lib/profile";

/** The names of the controls, for `problemsFrom` (a 422 on one of them is shown next to it). */
export const PROFILE_CONTROLS: readonly string[] = PROFILE_FIELDS;

/**
 * The seven optional address / identifier boxes. The country is chosen from a searchable list;
 * the others are plain text, and any judgement (too long?) belongs to the backend, whose answer
 * appears next to the box.
 */
export function ProfileFields({
  state,
  onChange,
  errors,
  disabled = false,
}: {
  state: ProfileState;
  onChange: (field: ProfileField, value: string) => void;
  errors: FieldErrors;
  disabled?: boolean;
}) {
  const t = COMMON[useLanguage()];
  return (
    <>
      {PROFILE_FIELDS.map((field) => field === "country_code" ? (
        <CountryField key={field} label={t.profile[field]} name={field} value={state[field]} onChange={(value) => onChange(field, value)} error={errors[field]} disabled={disabled} />
      ) : (
        <TextField
          key={field}
          label={t.profile[field]}
          name={field}
          value={state[field]}
          onChange={(value) => onChange(field, value)}
          error={errors[field]}
          disabled={disabled}
          autoComplete="off"
        />
      ))}
    </>
  );
}
