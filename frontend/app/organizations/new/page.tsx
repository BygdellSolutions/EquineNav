import { redirect } from "next/navigation";

import { Notice } from "@/components/ui/Notice";
import { CreateOrganizationForm } from "@/features/organizations/CreateOrganizationForm";
import { loginPath, requireCredential } from "@/lib/auth/credential";
import { getCurrentUser } from "@/lib/orgs";
import { SECONDARY_LINK } from "@/components/ui/Button";
import { AUTH } from "@/lib/i18n/auth";
import { browserLanguage } from "@/lib/i18n/server";

/**
 * Create an organization. Not under `/o/{id}`: there is no organization yet. Authentication identifies the user; the
 * account's creation limit ("Created 1 / 1") decides whether the form is shown. Hiding the form is a
 * convenience: FastAPI refuses the request when the limit is reached.
 */
export default async function NewOrganizationPage() {
  const t = AUTH[await browserLanguage()].organizations;
  const credential = await requireCredential();
  const current = await getCurrentUser(credential);
  if (current.status === "unauthorized") redirect(loginPath());
  if (current.status === "unavailable") throw new Error("The backend is unavailable");

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-8">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.newTitle}</h1>
      {current.user.can_create_organizations ? (
        <>
          <p className="text-sm text-zinc-500">{t.newIntro}</p>
          <CreateOrganizationForm />
        </>
      ) : (
        <Notice testId="creation-not-allowed">
          {t.limit(current.user.created_organizations, current.user.max_owned_organizations)}
        </Notice>
      )}
      {/* A plain anchor: leaving this page is a full navigation, like every organization switch. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className={`${SECONDARY_LINK} self-start`}>{t.back}</a>
    </main>
  );
}
