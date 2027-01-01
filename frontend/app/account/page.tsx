import { redirect } from "next/navigation";

import { Notice } from "@/components/ui/Notice";
import { ChangePasswordForm } from "@/features/account/ChangePasswordForm";
import { AccountDataPanel } from "@/features/account/AccountDataPanel";
import { MfaPanel } from "@/features/account/MfaPanel";
import { SessionsPanel } from "@/features/account/SessionsPanel";
import { authMode } from "@/lib/auth/config";
import { loginPath, requireCredential } from "@/lib/auth/credential";
import { getCurrentUser, getMfaStatus, getOwnSessions } from "@/lib/orgs";
import { SECONDARY_LINK } from "@/components/ui/Button";
import { ACCOUNT } from "@/lib/i18n/account";
import { browserLanguage } from "@/lib/i18n/server";

export const dynamic = "force-dynamic"; // depends on AUTH_MODE at run time, never on the build's environment

/**
 * The signed-in person's own account and security settings. Not under `/o/{id}`: a password belongs to the
 * person, not to any organization they work in.
 */
export default async function AccountPage() {
  const t = ACCOUNT[await browserLanguage()];
  const credential = await requireCredential("/account");
  const current = await getCurrentUser(credential);
  if (current.status === "unauthorized") redirect(loginPath("/account"));
  if (current.status === "unavailable") throw new Error("The backend is unavailable");

  const own = authMode() === "session" ? await getOwnSessions(credential) : null;
  if (own?.status === "unauthorized") redirect(loginPath("/account"));
  const mfa = authMode() === "session" ? await getMfaStatus(credential) : null;
  if (mfa?.status === "unauthorized") redirect(loginPath("/account"));

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-8">
      <div>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.title}</h1>
        <p className="text-sm text-zinc-500" data-testid="account-email">
          {t.signedInAs(current.user.email)}
        </p>
      </div>
      <section className="panel flex max-w-xl flex-col gap-3" aria-label={t.password.change}>
        <h2 className="text-lg font-semibold">{t.password.change}</h2>
        {authMode() === "session" ? (
          <ChangePasswordForm />
        ) : (
          <Notice testId="no-passwords">{t.noPasswords}</Notice>
        )}
      </section>
      {mfa !== null && (
        <section className="panel flex max-w-xl flex-col gap-3" aria-label={t.secondFactor}>
          <h2 className="text-lg font-semibold">{t.secondFactor}</h2>
          {mfa.status === "ok" ? (
            <MfaPanel initial={mfa.mfa} mustSetUp={current.user.mfa_required === true} remindUntil={current.user.mfa_postponed ? null : current.user.mfa_postpone_until} />
          ) : (
            <Notice tone="error" testId="mfa-unavailable">{t.secondFactorFailed}</Notice>
          )}
        </section>
      )}
      {authMode() === "session" && (
        <section className="panel flex max-w-xl flex-col gap-3" aria-label={t.sessions}>
          <h2 className="text-lg font-semibold">{t.sessions}</h2>
          {own?.status === "ok" ? <SessionsPanel initial={own.sessions} /> : <Notice tone="error" testId="sessions-unavailable">{t.session.loadFailed}</Notice>}
        </section>
      )}
      {authMode() === "session" && (
        <section className="panel flex max-w-xl flex-col gap-3" aria-label={t.yourData}>
          <h2 className="text-lg font-semibold">{t.yourData}</h2>
          <AccountDataPanel />
        </section>
      )}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className={`${SECONDARY_LINK} self-start`}>{t.back}</a>
    </main>
  );
}
