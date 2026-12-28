"use client";

import { DetailList } from "@/components/ui/DetailList";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Customer } from "@/lib/api/types";
import { PROFILE_FIELDS } from "@/lib/profile";
import { useLanguage } from "@/lib/i18n/language";
import { CUSTOMERS } from "@/lib/i18n/customers";
import { COMMON } from "@/lib/i18n/common";

/** A customer for someone who may read it but not change it: no form, no buttons. */
export function CustomerDetails({ customer }: { customer: Customer }) {
  const language = useLanguage();
  const t = CUSTOMERS[language];
  const profile = COMMON[language].profile;
  return (
    <DetailList
      testId="record-details"
      details={[
        { label: t.columns.type, value: t.types[customer.customer_type] },
        { label: t.columns.name, value: customer.name },
        { label: t.columns.email, value: customer.email },
        { label: t.columns.phone, value: customer.phone },
        { label: t.form.discount, value: customer.default_discount_percent },
        ...PROFILE_FIELDS.map((field) => ({ label: profile[field], value: customer[field] })),
        { label: t.columns.status, value: <StatusBadge active={customer.active} /> },
      ]}
    />
  );
}
