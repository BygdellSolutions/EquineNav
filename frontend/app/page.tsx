import type { Metadata } from "next";

import { PRIMARY_LINK, SECONDARY_LINK } from "@/components/ui/Button";
import { getCredential, loginPath } from "@/lib/auth/credential";
import { PUBLIC } from "@/lib/i18n/public";
import { browserLanguage } from "@/lib/i18n/server";

// Evaluated per request: the sign-in target depends on the runtime auth mode (see the login page).
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = PUBLIC[await browserLanguage()];
  return { title: t.metaTitle, description: t.metaDescription };
}

export default async function Home() {
  // Signed-in visitors get here only through a "Go to homepage" link (proxy.ts skips its redirect for /?home).
  const signedIn = (await getCredential()) !== null;
  const signIn = signedIn ? "/organizations" : loginPath();
  const t = PUBLIC[await browserLanguage()];
  const action = signedIn ? t.openApp : t.signIn;
  return (
    <div className="website flex min-h-screen flex-col">
      <header className="border-b border-border bg-topbar">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <span className="text-base font-semibold tracking-tight">{t.brand}</span>
          <nav aria-label={t.sections} className="hidden items-center gap-6 text-sm text-secondary sm:flex">
            <a href="#how" className="hover:text-foreground">{t.howItWorks}</a>
            <a href="#features" className="hover:text-foreground">{t.whatItDoes}</a>
            <a href="#safe" className="hover:text-foreground">{t.yourData}</a>
          </nav>
          <a href={signIn} className={SECONDARY_LINK}>
            {action}
          </a>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
          <div className="flex flex-col gap-6">
            <h1 className="max-w-xl text-4xl leading-[1.1] font-semibold tracking-tight sm:text-5xl">
              <span className="inline-block">{t.heroTitle[0]}</span> <span className="inline-block">{t.heroTitle[1]}</span>
            </h1>
            <p className="max-w-lg text-lg leading-relaxed text-secondary">
              {t.heroText}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <a href={signIn} className={`${PRIMARY_LINK} h-11 px-5 text-base`}>
                {action}
              </a>
              <a href="#how" className={`${SECONDARY_LINK} h-11 px-5 text-base`}>
                {t.seeHow}
              </a>
            </div>
            {!signedIn && <p className="text-sm text-secondary">{t.byInvitation}</p>}
          </div>

          {/* A drawn example of one job moving through the system; decorative, so hidden from screen readers. */}
          <div aria-hidden="true" data-testid="workflow-example" className="flex flex-col gap-3">
            <div className="rounded-xl border border-border bg-panel p-4 shadow-sm">
              <p className="text-xs text-secondary">{t.example.booking}</p>
              <p className="mt-1 font-medium">{t.example.service}</p>
              <p className="text-sm text-secondary">{t.example.who}</p>
            </div>
            <div className="ml-6 h-5 w-px bg-border-strong" />
            <div className="rounded-xl border border-border bg-panel p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs text-secondary">{t.example.draftOrder}</p>
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium">{t.example.draft}</span>
              </div>
              <div className="mt-2 flex justify-between text-sm">
                <span>1 × {t.example.service}</span>
                <span className="whitespace-nowrap">{t.example.price}</span>
              </div>
            </div>
            <div className="ml-6 h-5 w-px bg-border-strong" />
            <div className="rounded-xl border border-accent bg-panel p-4 shadow-md">
              <div className="flex items-center justify-between">
                <p className="text-xs text-secondary">{t.example.invoice}</p>
                <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-white">{t.example.issued}</span>
              </div>
              <div className="mt-2 flex justify-between text-sm text-secondary">
                <span>{t.example.amount}</span>
                <span className="whitespace-nowrap">{t.example.price}</span>
              </div>
              <div className="flex justify-between text-sm text-secondary">
                <span>{t.example.vat}</span>
                <span className="whitespace-nowrap">{t.example.vatAmount}</span>
              </div>
              <div className="mt-2 flex justify-between border-t border-border pt-2 font-semibold">
                <span>{t.example.toPay}</span>
                <span className="whitespace-nowrap">{t.example.total}</span>
              </div>
            </div>
            <p className="text-center text-xs text-secondary">{t.example.label}</p>
          </div>
        </section>

        <section id="how" className="scroll-mt-4 border-y border-border bg-panel">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="max-w-xl text-3xl font-semibold tracking-tight">{t.stepsTitle}</h2>
            <ol className="mt-10 grid gap-10 md:grid-cols-3">
              {t.steps.map((step, index) => (
                <li key={step.title} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">{index + 1}</span>
                  <div>
                    <h3 className="text-lg font-semibold">{step.title}</h3>
                    <p className="mt-2 leading-relaxed text-secondary">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl scroll-mt-4 px-4 py-16 sm:px-6">
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight">{t.areasTitle}</h2>
          <dl className="mt-10 grid gap-x-12 md:grid-cols-2">
            {t.areas.map((area) => (
              <div key={area.title} className="border-t border-border py-6">
                <dt className="text-lg font-semibold">{area.title}</dt>
                <dd className="mt-2 max-w-md leading-relaxed text-secondary">{area.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="safe" className="scroll-mt-4 bg-foreground text-background">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="max-w-xl text-3xl font-semibold tracking-tight">{t.safeTitle}</h2>
            <div className="mt-10 grid gap-10 md:grid-cols-3">
              {t.safeguards.map((item) => (
                <div key={item.title}>
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <p className="mt-2 leading-relaxed opacity-80">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 py-16 sm:px-6">
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight">{t.closingTitle}</h2>
          <p className="max-w-xl leading-relaxed text-secondary">
            {t.closingText}
          </p>
          <a href={signIn} className={`${PRIMARY_LINK} h-11 px-5 text-base`}>
            {action}
          </a>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-secondary sm:px-6">
          <span>{t.brand}</span>
          <a href="/support" className="hover:text-foreground" data-testid="footer-support">
            {t.supportFooter}
          </a>
        </div>
      </footer>
    </div>
  );
}
