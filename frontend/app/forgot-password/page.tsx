import Link from "next/link";
import { notFound } from "next/navigation";

import { SECONDARY_LINK } from "@/components/ui/Button";
import { ForgotPasswordForm } from "@/features/auth/ForgotPasswordForm";
import { authMode } from "@/lib/auth/config";
import { AUTH } from "@/lib/i18n/auth";
import { browserLanguage } from "@/lib/i18n/server";

// Read the authentication mode when a request arrives, never at build time (see app/setup/page.tsx).
export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  if (authMode() !== "session") notFound();
  const t = AUTH[await browserLanguage()].forgot;
  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 p-8">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.title}</h1>
      <ForgotPasswordForm />
      <Link href="/login" className={SECONDARY_LINK}>
        {t.back}
      </Link>
    </main>
  );
}
