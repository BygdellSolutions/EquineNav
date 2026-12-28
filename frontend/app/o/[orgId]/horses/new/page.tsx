import { NotAllowed } from "@/components/ui/NotAllowed";
import { HorseForm } from "@/features/horses/HorseForm";
import { readActiveRole } from "@/lib/active-role";
import type { Customer } from "@/lib/api/types";
import { canWriteRecords } from "@/lib/roles";
import { serverReadOrNull } from "@/lib/server-api";
import { isUuid } from "@/lib/uuid";
import { orgLanguage } from "@/lib/i18n/server";
import { HORSES } from "@/lib/i18n/horses";

export default async function NewHorsePage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { orgId } = await params;
  const t = HORSES[await orgLanguage(orgId)];
  if (!canWriteRecords(await readActiveRole(orgId))) {
    return <NotAllowed what={t.what} back={`/o/${orgId}/horses`} backLabel={t.back} />;
  }
  // From a customer's page ("New horse") the owner is already chosen. A made-up or foreign id simply gives an empty owner (it is looked up in this organization only).
  const requested = (await searchParams).owner_customer_id;
  const ownerId = typeof requested === "string" && isUuid(requested) ? requested : null;
  const owner = ownerId === null ? null : await serverReadOrNull<Customer>(orgId, `/api/customers/${ownerId}`);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.new}</h1>
      <HorseForm initialOwner={owner !== null && owner.active ? { id: owner.id, label: owner.name } : undefined} />
    </div>
  );
}
