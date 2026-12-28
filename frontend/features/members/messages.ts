import type { ApiError } from "@/lib/api/errors";
import { MEMBERS } from "@/lib/i18n/members";
import type { MemberWords } from "@/lib/i18n/members";

/**
 * What a refused membership change tells the person. The screen may have been stale (a role changed, a member left,
 * the person's own authority was reduced), so every refusal is worded as "this is no longer possible" and is
 * followed by a refresh from the server; nothing is shown as done that the server did not do.
 */
export function failureMessage(error: ApiError, words: MemberWords["failures"] = MEMBERS.en.failures): string {
  switch (error.kind) {
    case "conflict":
      if (error.code === "last_owner") return words.lastOwner;
      return words.conflict;
    case "forbidden":
      // The server's own sentence, in either language.
      if (/^(Confirm with your password|Bekräfta med ditt lösenord)/.test(error.message)) return error.message;
      return words.forbidden;
    case "not_found":
      return words.notFound;
    case "validation":
      return words.validation;
    case "network":
      return words.network;
    default:
      return words.other;
  }
}
