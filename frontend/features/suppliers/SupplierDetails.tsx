"use client";

import { DetailList } from "@/components/ui/DetailList";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Supplier } from "@/lib/api/types";
import { PROFILE_FIELDS } from "@/lib/profile";
import { useLanguage } from "@/lib/i18n/language";
import { CATALOG } from "@/lib/i18n/catalog";
import { COMMON } from "@/lib/i18n/common";

/** A supplier for someone who may read it but not change it: no form, no buttons. */
export function SupplierDetails({ supplier }: { supplier: Supplier }) {
  const language = useLanguage();
  const all = CATALOG[language].suppliers;
  const t = all.columns;
  const profile = COMMON[language].profile;
  return (
    <DetailList
      testId="record-details"
      details={[
        { label: t.name, value: supplier.name },
        { label: t.contact, value: supplier.contact_person },
        { label: t.email, value: supplier.email },
        { label: t.phone, value: supplier.phone },
        { label: all.ourNumber, value: supplier.our_customer_number },
        ...PROFILE_FIELDS.map((field) => ({ label: profile[field], value: supplier[field] })),
        { label: t.status, value: <StatusBadge active={supplier.active} /> },
      ]}
    />
  );
}
