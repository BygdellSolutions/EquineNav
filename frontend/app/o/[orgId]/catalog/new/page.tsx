import { NotAllowed } from "@/components/ui/NotAllowed";
import { ItemForm } from "@/features/catalog/ItemForm";
import { readActiveRole } from "@/lib/active-role";
import { canWriteRecords } from "@/lib/roles";
import { orgLanguage } from "@/lib/i18n/server";
import { CATALOG } from "@/lib/i18n/catalog";

export default async function NewItemPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const t = CATALOG[await orgLanguage(orgId)];
  if (!canWriteRecords(await readActiveRole(orgId))) {
    return <NotAllowed what={t.what} back={`/o/${orgId}/catalog`} backLabel={t.back} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.new}</h1>
      <ItemForm />
    </div>
  );
}
