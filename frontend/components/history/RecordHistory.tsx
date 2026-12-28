"use client";

import type { ReactNode } from "react";

import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { YesNo } from "@/components/ui/YesNo";
import type { HistoryChange, HistoryEvent } from "@/lib/api/types";
import { HISTORY_LABELS, REFERENCE_FIELDS } from "@/lib/history-labels";
import type { RecordHistoryData } from "@/lib/history-server";
import { formatTimestamp } from "@/lib/timestamps";
import { useLanguage } from "@/lib/i18n/language";
import { HISTORY } from "@/lib/i18n/history";
import type { Language } from "@/lib/i18n/types";

function shown(field: string, value: HistoryChange["from"], names: Record<string, string>, language: Language): ReactNode {
  if (value === null) return "—";
  if (typeof value === "boolean") return <YesNo yes={value} />;
  if (REFERENCE_FIELDS[field] && typeof value === "string") return names[value] ?? HISTORY[language].gone;
  return HISTORY_LABELS[language].values[field]?.[String(value)] ?? String(value);
}

function Change({ entityType, field, change, names }: { entityType: string; field: string; change: HistoryChange; names: Record<string, string> }) {
  const language = useLanguage();
  const label = change.label ?? HISTORY_LABELS[language].fields[entityType]?.[field] ?? field;
  return (
    <li data-testid="history-change">
      <span className="font-medium">{label}</span>: <span className="text-zinc-500">{shown(field, change.from, names, language)}</span> → {shown(field, change.to, names, language)}
    </li>
  );
}

function Entry({ event, ownType, timeZone, names }: { event: HistoryEvent; ownType: string; timeZone: string | null; names: Record<string, string> }) {
  const language = useLanguage();
  const labels = HISTORY_LABELS[language];
  const about = event.entity_type === ownType ? "" : `${labels.entities[event.entity_type] ?? event.entity_type} · `;
  // A creation or deletion lists every value; a change lists only what differs.
  const changes = Object.entries(event.changes);
  return (
    <li data-testid="history-event" data-action={event.action} className="border-b border-zinc-200 py-2 dark:border-zinc-800">
      <div className="text-sm">
        <span className="font-medium">
          {about}
          {labels.actions[event.action] ?? event.action}
        </span>{" "}
        <span className="text-zinc-500">
          {formatTimestamp(event.occurred_at, timeZone)} · {event.actor?.name ?? HISTORY[language].unknownUser}
        </span>
      </div>
      {changes.length > 0 && event.action !== "deleted" && (
        <ul className="mt-1 list-disc pl-5 text-sm">
          {changes.map(([field, change]) => (
            <Change key={field} entityType={event.entity_type} field={field} change={change} names={names} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** The history of one record, newest first: who did what, when, and what each value was before. Collapsed until
 * opened, so a long history never pushes the record itself out of view. */
export function RecordHistory({ data, entityType, timeZone }: { data: RecordHistoryData; entityType: string; timeZone: string | null }) {
  const t = HISTORY[useLanguage()];
  return (
    <CollapsibleSection title={t.title} count={data.history.events.length} testId="history" toggleTestId="history-toggle" className="w-full">
      {data.history.events.length === 0 ? (
        <p className="text-sm text-zinc-500" data-testid="history-empty">
          {t.empty}
        </p>
      ) : (
        <ul>
          {data.history.events.map((event) => (
            <Entry key={event.id} event={event} ownType={entityType} timeZone={timeZone} names={data.names} />
          ))}
        </ul>
      )}
    </CollapsibleSection>
  );
}
