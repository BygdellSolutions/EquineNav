"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { PasswordConfirm } from "@/features/members/PasswordConfirm";
import { useOrgId } from "@/components/shell/org-context";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Notice } from "@/components/ui/Notice";
import { apiFetch } from "@/lib/api/client";
import type { ApiError, ApiResult } from "@/lib/api/errors";
import type { Invitation, InvitationCreated, Role } from "@/lib/api/types";
import { inviteLink } from "@/lib/invite";
import { ADMIN_MANAGEABLE, ALL_ROLES } from "@/lib/members";
import { SortHeader } from "@/components/ui/SortHeader";
import type { SortValue } from "@/lib/table-sort";
import { useSortedRows } from "@/lib/use-sorted-rows";
import { useLanguage } from "@/lib/i18n/language";
import { MEMBERS } from "@/lib/i18n/members";
import type { MemberWords } from "@/lib/i18n/members";

/** What each sortable column sorts by (display only). */
const SORT_COLUMNS: Record<string, (r: Invitation) => SortValue> = {
  email: (r) => ({ text: r.email }),
  role: (r) => ({ text: r.role }),
  invited_by: (r) => ({ text: r.invited_by_name ?? null }),
  expires: (r) => ({ text: r.expires_at }),
};

/** The roles an inviter is OFFERED (presentation only: FastAPI re-decides from fresh rows). */
export function invitableRoles(actorRole: Role): readonly Role[] {
  return actorRole === "owner" ? ALL_ROLES : actorRole === "admin" ? ADMIN_MANAGEABLE : [];
}

export function canManageInvitation(actorRole: Role, invitationRole: Role): boolean {
  return invitableRoles(actorRole).includes(invitationRole);
}

function failure(error: ApiError, t: MemberWords["invitations"]): string {
  switch (error.kind) {
    case "conflict":
      // The server's own sentences, in either language.
      if (/already belongs|tillhör redan/.test(error.message)) return t.belongs;
      if (/pending invitation|väntande inbjudan/.test(error.message)) return t.pending;
      if (/already accepted|redan accepterad/.test(error.message)) return t.accepted;
      return t.conflict;
    case "forbidden":
      if (/^(Confirm with your password|Bekräfta med ditt lösenord)/.test(error.message)) return error.message;
      return t.forbidden;
    case "not_found":
      return t.notFound;
    case "validation":
      return t.validation;
    case "network":
      return t.network;
    default:
      return t.other;
  }
}

/**
 * Pending invitations of the organization, for owners and admins. The link is shown ONCE, right after it is made
 * (or regenerated): it exists only in this component's memory, cannot be fetched again (the list never carries
 * a token) and disappears on reload or navigation. There is no email delivery: the administrator copies the link.
 * Everything here is presentation; every request is decided by FastAPI.
 */
export function InvitationsAdmin({ invitations, actorRole }: { invitations: Invitation[]; actorRole: Role }) {
  const all = MEMBERS[useLanguage()];
  const t = all.invitations;
  const orgId = useOrgId();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [shown, setShown] = useState<{ email: string; link: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const roles = invitableRoles(actorRole);
  const [inviteRole, setInviteRole] = useState<string>("employee");
  const [asking, setAsking] = useState<Invitation | null>(null); // regenerating an owner invitation asks for the password

  async function run(call: () => Promise<ApiResult<unknown>>, onSuccess: (data: unknown) => void) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const result = await call();
    if (result.ok) onSuccess(result.data);
    else setMessage({ tone: "error", text: failure(result.error, t) });
    router.refresh(); // the list is always re-read from the server
    setBusy(false);
  }

  function show(created: InvitationCreated) {
    setCopied(false);
    setShown({ email: created.email, link: inviteLink(window.location.origin, created.token) });
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const role = String(form.get("role") ?? "");
    // An owner invitation needs the password (FastAPI requires it); the field only exists while Owner is chosen.
    const body = { email: String(form.get("email") ?? "").trim(), role, ...(role === "owner" ? { password: String(form.get("password") ?? "") } : {}) };
    await run(
      () => apiFetch<InvitationCreated>(orgId, "/invitations", { method: "POST", body }),
      (data) => {
        show(data as InvitationCreated);
        element.reset();
      },
    );
  }

  const regenerate = (invitation: Invitation, password?: string) =>
    run(
      () => apiFetch<InvitationCreated>(orgId, `/invitations/${encodeURIComponent(invitation.id)}/regenerate`, { method: "POST", ...(password === undefined ? {} : { body: { password } }) }),
      (data) => show(data as InvitationCreated),
    );
  const askOrRegenerate = (invitation: Invitation) => (invitation.role === "owner" ? setAsking(invitation) : void regenerate(invitation));
  const revoke = (invitation: Invitation) =>
    run(
      () => apiFetch(orgId, `/invitations/${encodeURIComponent(invitation.id)}`, { method: "DELETE" }),
      () => {
        setShown((current) => (current?.email === invitation.email ? null : current));
        setMessage({ tone: "info", text: t.revoked(invitation.email) });
      },
    );

  async function copy() {
    if (shown === null) return;
    try {
      await navigator.clipboard.writeText(shown.link);
      setCopied(true);
    } catch {
      setCopied(false); // the link is selectable in the box; copying by hand works
    }
  }

  const sorted = useSortedRows(invitations, SORT_COLUMNS);
  return (
    <section className="panel flex flex-col gap-4" aria-labelledby="invitations-heading" data-testid="invitations">
      <h2 id="invitations-heading" className="text-xl font-semibold">
        {t.title}
      </h2>

      {shown && (
        <Notice testId="invitation-link-panel">
          <div className="flex flex-col gap-2">
            <p>
              {t.linkFor} <strong>{shown.email}</strong>. <strong>{t.onlyNow}</strong> {t.onlyNowRest}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input readOnly value={shown.link} aria-label={t.link} onFocus={(event) => event.currentTarget.select()} className="min-w-0 flex-1 rounded border border-zinc-400 px-2 py-1 font-mono text-xs dark:bg-zinc-900" data-testid="invitation-link" />
              <Button type="button" onClick={() => void copy()} data-testid="invitation-copy">
                {copied ? t.copied : t.copy}
              </Button>
              <Button type="button" onClick={() => setShown(null)} data-testid="invitation-dismiss">
                {t.done}
              </Button>
            </div>
          </div>
        </Notice>
      )}
      {message && (
        <Notice tone={message.tone} testId="invitations-message">
          {message.text}
        </Notice>
      )}

      {asking && (
        <PasswordConfirm
          question={t.confirmRegenerate(asking.email)}
          busy={busy}
          onConfirm={(password) => {
            const invitation = asking;
            setAsking(null);
            void regenerate(invitation, password);
          }}
          onCancel={() => setAsking(null)}
        />
      )}
      <form onSubmit={(event) => void create(event)} className="flex flex-wrap items-end gap-3" data-testid="invite-form">
        <label className="flex flex-col gap-1 text-sm">
          {all.email}
          <input name="email" type="email" required autoComplete="off" className="rounded border border-zinc-400 px-2 py-1 dark:bg-zinc-900" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {all.role}
          <select name="role" value={inviteRole} onChange={(event) => setInviteRole(event.target.value)} className="rounded border border-zinc-400 px-2 py-1 dark:bg-zinc-900" data-testid="invite-role-select">
            {roles.map((role) => (
              <option key={role} value={role}>
                {all.roles[role]}
              </option>
            ))}
          </select>
        </label>
        {inviteRole === "owner" && (
          <label className="flex flex-col gap-1 text-sm">
            {t.ownerPassword}
            <input name="password" type="password" autoComplete="current-password" className="rounded border border-zinc-400 px-2 py-1 dark:bg-zinc-900" data-testid="invite-password" />
          </label>
        )}
        <Button type="submit" disabled={busy} data-testid="invite-submit">
          {t.create}
        </Button>
      </form>

      {invitations.length === 0 ? (
        <p className="text-sm text-zinc-500" data-testid="no-invitations">
          {t.none}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full max-w-3xl text-left text-sm" data-testid="invitations-table">
            <thead>
              <tr className="border-b border-zinc-300 dark:border-zinc-700">
                <SortHeader label={all.email} {...sorted.header("email")} />
                <SortHeader label={all.role} {...sorted.header("role")} />
                <SortHeader label={t.invitedBy} {...sorted.header("invited_by")} />
                <SortHeader label={t.expires} {...sorted.header("expires")} />
                <th className="py-2 font-medium">
                  <span className="sr-only">{all.actions}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.rows.map((invitation) => (
                <tr key={invitation.id} data-testid="invitation-row" data-email={invitation.email} className="border-b border-zinc-200 dark:border-zinc-800">
                  <td className="py-2 pr-4">{invitation.email}</td>
                  <td className="py-2 pr-4">{all.roles[invitation.role]}</td>
                  <td className="py-2 pr-4" data-testid="invitation-invited">
                    {invitation.invited_by_name ?? <span className="text-zinc-500">{t.notRecorded}</span>}
                    <span className="block text-xs text-zinc-500">{new Date(invitation.created_at).toLocaleDateString("sv-SE")}</span>
                  </td>
                  <td className="py-2 pr-4" data-testid="invitation-state">
                    {invitation.state === "expired" ? <span className="badge tone-danger">{t.expired}</span> : new Date(invitation.expires_at).toLocaleDateString("sv-SE")}
                  </td>
                  <td className="flex flex-wrap gap-2 py-2">
                    {canManageInvitation(actorRole, invitation.role) && (
                      <>
                        <Button type="button" disabled={busy} onClick={() => askOrRegenerate(invitation)} data-testid="invitation-regenerate">
                          {t.regenerate}
                        </Button>
                        <ConfirmButton
                          label={t.revoke}
                          confirmLabel={t.revokeConfirm}
                          question={t.revokeQuestion(invitation.email)}
                          disabled={busy}
                          onConfirm={() => void revoke(invitation)}
                          testId="invitation-revoke"
                        />
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
