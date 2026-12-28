import { NotAllowed } from "@/components/ui/NotAllowed";
import { CustomerForm } from "@/features/customers/CustomerForm";
import { readActiveRole } from "@/lib/active-role";
import { canWriteRecords } from "@/lib/roles";
import { orgLanguage } from "@/lib/i18n/server";
import { CUSTOMERS } from "@/lib/i18n/customers";

export default async function NewCustomerPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const role = await readActiveRole(orgId);
  const t = CUSTOMERS[await orgLanguage(orgId)];
  if (!canWriteRecords(role)) {
    return <NotAllowed what={t.what} back={`/o/${orgId}/customers`} backLabel={t.back} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.new}</h1>
      <CustomerForm canSetDiscount={role === "owner" || role === "admin"} />
    </div>
  );
}
