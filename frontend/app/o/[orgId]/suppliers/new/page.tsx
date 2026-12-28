import { NotAllowed } from "@/components/ui/NotAllowed";
import { SupplierForm } from "@/features/suppliers/SupplierForm";
import { readActiveRole } from "@/lib/active-role";
import { canWriteRecords } from "@/lib/roles";
import { orgLanguage } from "@/lib/i18n/server";
import { CATALOG } from "@/lib/i18n/catalog";

export default async function NewSupplierPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const t = CATALOG[await orgLanguage(orgId)].suppliers;
  if (!canWriteRecords(await readActiveRole(orgId))) {
    return <NotAllowed what={t.what} back={`/o/${orgId}/suppliers`} backLabel={t.back} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.new}</h1>
      <SupplierForm />
    </div>
  );
}
