import { NotAllowed } from "@/components/ui/NotAllowed";
import { TransactionCreateForm } from "@/features/transactions/TransactionCreateForm";
import { readActiveRole } from "@/lib/active-role";
import type { Organization } from "@/lib/api/types";
import { canWriteRecords } from "@/lib/roles";
import { serverRead } from "@/lib/server-api";
import { orgLanguage } from "@/lib/i18n/server";
import { ORDERS } from "@/lib/i18n/orders";

export default async function NewTransactionPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const t = ORDERS[await orgLanguage(orgId)];
  if (!canWriteRecords(await readActiveRole(orgId))) {
    return <NotAllowed what={t.what} back={`/o/${orgId}/transactions`} backLabel={t.back} />;
  }
  // The organization's own date (its time zone) prefills the form: the browser's date may be another day.
  const organization = await serverRead<Organization>(orgId, "/api/organization");
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.new}</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.chooseFirst}</p>
      <TransactionCreateForm today={organization.today} />
    </div>
  );
}
