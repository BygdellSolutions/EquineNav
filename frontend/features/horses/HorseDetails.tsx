"use client";

import Link from "next/link";

import { DetailList } from "@/components/ui/DetailList";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { CustomerRef, Horse } from "@/lib/api/types";
import { useLanguage } from "@/lib/i18n/language";
import { HORSES } from "@/lib/i18n/horses";
import { COMMON } from "@/lib/i18n/common";

function CustomerLink({ orgId, customer }: { orgId: string; customer: CustomerRef }) {
  const inactive = COMMON[useLanguage()].inactiveSuffix;
  return (
    <>
      <Link href={`/o/${orgId}/customers/${customer.id}`} className="underline">
        {customer.name}
      </Link>
      {!customer.active && <span className="ml-1 text-xs text-zinc-500">{inactive}</span>}
    </>
  );
}

/** A horse for someone who may read it but not change it: no form, no pickers. */
export function HorseDetails({ orgId, horse }: { orgId: string; horse: Horse }) {
  const t = HORSES[useLanguage()];
  return (
    <DetailList
      testId="record-details"
      details={[
        { label: t.columns.name, value: horse.name },
        { label: t.columns.owner, value: <CustomerLink orgId={orgId} customer={horse.owner} /> },
        { label: t.columns.stable, value: horse.stable === null ? null : <CustomerLink orgId={orgId} customer={horse.stable} /> },
        { label: t.columns.birthYear, value: horse.birth_year === null ? null : String(horse.birth_year) },
        { label: t.columns.sex, value: horse.sex === null ? null : t.sexNames[horse.sex] },
        { label: t.columns.breed, value: horse.breed },
        { label: t.columns.status, value: <StatusBadge active={horse.active} /> },
      ]}
    />
  );
}
