import Link from "next/link";
import type { ReactNode } from "react";

import { RecordHistory } from "@/components/history/RecordHistory";
import { RecordMeta } from "@/components/history/RecordMeta";
import { SECONDARY_LINK } from "@/components/ui/Button";
import { AppointmentForm } from "@/features/calendar/AppointmentForm";
import { TransactionStatusBadge } from "@/features/transactions/TransactionStatusBadge";
import { readActiveRole } from "@/lib/active-role";
import type { Appointment, Colleague, Organization } from "@/lib/api/types";
import { localParts } from "@/lib/calendar";
import { readRecordHistory } from "@/lib/history-server";
import { canWriteRecords } from "@/lib/roles";
import { requireUuid, serverRead } from "@/lib/server-api";
import { formatDay } from "@/lib/timestamps";
import { orgLanguage } from "@/lib/i18n/server";
import { CALENDAR } from "@/lib/i18n/calendar";
import type { Language } from "@/lib/i18n/types";

/** Another organization's appointment, a random id and a malformed id all end in the same generic not-found page. */
export default async function AppointmentPage({ params }: { params: Promise<{ orgId: string; id: string }> }) {
  const { orgId, id } = await params;
  const recordId = requireUuid(id);
  const language = await orgLanguage(orgId);
  const t = CALENDAR[language];
  const [appointment, role, organization, people, history] = await Promise.all([
    serverRead<Appointment>(orgId, `/api/appointments/${recordId}`),
    readActiveRole(orgId),
    serverRead<Organization>(orgId, "/api/organization"),
    serverRead<Colleague[]>(orgId, "/api/members/people", "?journal=true"),
    readRecordHistory(orgId, "appointment", recordId),
  ]);
  const zone = organization.timezone;
  const day = localParts(appointment.starts_at, zone).day;
  const back = `/o/${orgId}/calendar?${new URLSearchParams({ view: "week", date: day })}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight" data-testid="record-name">
          {appointment.title}
        </h1>
        <Link href={back} className={SECONDARY_LINK}>
          {t.back}
        </Link>
      </div>
      <p className="text-sm text-zinc-500" data-testid="record-number">
        {t.number(appointment.number)}
      </p>
      <RecordMeta record={appointment} people={history.history.people} timeZone={zone} />
      {canWriteRecords(role) ? (
        <AppointmentForm key={`${appointment.id}-${appointment.version}`} appointment={appointment} zone={zone} people={people} today={formatDay(new Date().toISOString(), zone)} prefill={{ day, start: null, who: null }} />
      ) : (
        <AppointmentSummary appointment={appointment} zone={zone} language={language} />
      )}
      <RecordHistory data={history} entityType="appointment" timeZone={zone} />
    </div>
  );
}

function AppointmentSummary({ appointment, zone, language }: { appointment: Appointment; zone: string | null; language: Language }) {
  const t = CALENDAR[language];
  const start = localParts(appointment.starts_at, zone);
  const end = localParts(appointment.ends_at, zone);
  const time = (parts: { day: string; minutes: number }) => `${parts.day} ${String(Math.floor(parts.minutes / 60)).padStart(2, "0")}:${String(parts.minutes % 60).padStart(2, "0")}`;
  const rows: [string, ReactNode | null][] = [
    [t.summary.when, `${time(start)} – ${end.day === start.day ? time(end).slice(11) : time(end)}`],
    [t.summary.status, <span key="status" data-testid="appointment-status" className={`badge ${appointment.status === "cancelled" ? "tone-neutral" : "tone-info"}`}>{appointment.status === "cancelled" ? t.cancelled : t.scheduled}</span>],
    [t.summary.practitioner, appointment.practitioner_name],
    [t.summary.customer, appointment.customer_name],
    [t.summary.horses, appointment.subjects.map((subject) => subject.label ?? t.aHorse).join(", ") || null],
    [t.summary.services, appointment.items.map((item) => item.name ?? t.aService).join(", ") || null],
    [t.summary.order, appointment.order_number !== null ? <span key="order" className="inline-flex items-center gap-2">{t.order(appointment.order_number)}{appointment.order_status && <TransactionStatusBadge status={appointment.order_status} />}</span> : null],
    [t.summary.location, appointment.location],
    [t.summary.notes, appointment.notes],
  ];
  return (
    <dl className="panel grid max-w-xl grid-cols-[8rem_1fr] gap-2 text-sm" data-testid="appointment-summary">
      {rows.filter(([, value]) => value).map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-secondary">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
