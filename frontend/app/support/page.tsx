import type { Metadata } from "next";
import Link from "next/link";

import { SECONDARY_LINK } from "@/components/ui/Button";
import { CopyableValue } from "@/components/ui/CopyableValue";
import { SupportForm } from "@/features/support/SupportForm";
import { getCredential, loginPath } from "@/lib/auth/credential";
import { getCurrentUser } from "@/lib/orgs";
import { SUPPORT_EMAIL, supportMailto } from "@/lib/support";
import { PUBLIC } from "@/lib/i18n/public";
import { browserLanguage } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Support" };

// Depends on whether the visitor is signed in, so never decided at build time.
export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const t = PUBLIC[await browserLanguage()].support;
  const credential = await getCredential();
  const current = credential === null ? null : await getCurrentUser(credential);
  const who = current?.status === "ok" ? { name: current.user.name, email: current.user.email } : null;

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-8">
      <div>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.title}</h1>
        <p className="mt-1 text-secondary">{t.intro}</p>
      </div>

      <section className="panel flex flex-col gap-3" aria-label={t.writeSection}>
        <SupportForm signedInAs={who} />
      </section>

      <section className="panel flex flex-col gap-3" aria-label={t.emailSection}>
        <h2 className="text-lg font-semibold">{t.ownEmail}</h2>
        <p className="text-sm text-secondary">{t.ownEmailText}</p>
        <div className="flex flex-wrap gap-3">
          <a href={supportMailto(who)} className={SECONDARY_LINK} data-testid="email-support">
            {t.openEmail}
          </a>
        </div>
        <CopyableValue label={t.address} value={SUPPORT_EMAIL} testId="support-address" />
      </section>

      <section className="panel flex flex-col gap-2" aria-label={t.includeSection}>
        <h2 className="text-lg font-semibold">{t.includeTitle}</h2>
        <ul className="list-disc pl-5 text-sm" data-testid="support-include">
          {t.include.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <div>
        <Link href={who !== null ? "/organizations" : loginPath()} className={SECONDARY_LINK}>
          {who !== null ? t.backToApp : t.goToSignIn}
        </Link>
      </div>
    </main>
  );
}
