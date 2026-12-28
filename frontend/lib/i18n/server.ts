import "server-only";

import { headers } from "next/headers";

import { requireCredential } from "@/lib/auth/credential";
import { preferredLanguage, type Language } from "@/lib/i18n/types";
import { getMemberships } from "@/lib/orgs";

/** The language of the organization in the address (one backend call per request, shared with the layout). */
export async function orgLanguage(orgId: string): Promise<Language> {
  const result = await getMemberships(await requireCredential(`/o/${orgId}`));
  const membership = result.status === "ok" ? result.memberships.find((m) => m.id === orgId) : undefined;
  return membership?.default_language ?? "en";
}

/** The language of pages that belong to no organization (sign-in, the website): the browser's. */
export async function browserLanguage(): Promise<Language> {
  return preferredLanguage((await headers()).get("accept-language"));
}
