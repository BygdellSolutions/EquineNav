"use client";

import { useEffect, useMemo, useState } from "react";

import { useOrgId } from "@/components/shell/org-context";
import { Button } from "@/components/ui/Button";
import { EntityPicker, type PickerEntity } from "@/components/ui/EntityPicker";
import { ErrorSummary } from "@/components/ui/ErrorSummary";
import { DecimalField, TextField } from "@/components/ui/Field";
import { itemSearch } from "@/features/catalog/item-picker";
import { useEditor, useRegisterEditor } from "@/features/transactions/editor-context";
import { classify } from "@/features/transactions/failures";
import { apiFetch } from "@/lib/api/client";
import { words, type FieldErrors } from "@/lib/api/errors";
import { SUBJECT_KINDS } from "@/features/transactions/service-subjects";
import type { Colleague, ItemAvailability, LineCreate, TransactionLine } from "@/lib/api/types";
import { parseMoney, parsePercent, parseQuantity, trimQuantity } from "@/lib/decimal";
import { NO_PROBLEMS, problemsFrom, type Problems } from "@/lib/forms";
import { useLanguage } from "@/lib/i18n/language";
import { ORDERS } from "@/lib/i18n/orders";

const CONTROLS = ["item_id", "description", "unit", "quantity", "unit_price_ex_vat", "vat_rate", "subject_id", "performed_by_user_id", "performed_at", "notes", "line_discount_percent"] as const;

type Mode = "item" | "service" | "adhoc";

/**
 * Add a line, in one of three ways (in this order).
 *
 *  - From the catalog: the user picks an item and a quantity, and ONLY `{item_id, quantity}` is
 *    sent. FastAPI copies the item's name, unit, price and VAT (the snapshot) and the line then
 *    appears in the table as stored, where it can be edited. The frontend never reads those
 *    values from the item, so it cannot copy a price that has since changed.
 *  - Service: work performed for someone or something (a horse, a person): a service from the catalog, for whom,
 *    by whom (a member), when (empty: now) and notes. Priced like a catalog item, discounts included.
 *  - Ad-hoc: no item; description, unit, quantity, price and VAT are typed (as strings).
 */
export function AddLineForm() {
  const all = ORDERS[useLanguage()];
  const t = all.line;
  const { busy } = useEditor();
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <div>
        <Button type="button" disabled={busy} onClick={() => setOpen(true)} data-testid="add-line">
          {t.add}
        </Button>
      </div>
    );
  }
  return <AddLinePanel onClose={() => setOpen(false)} />;
}

function AddLinePanel({ onClose }: { onClose: () => void }) {
  const language = useLanguage();
  const all = ORDERS[language];
  const t = all.line;
  useRegisterEditor();
  const orgId = useOrgId();
  const { transaction, busy, mutate, report } = useEditor();
  const [mode, setMode] = useState<Mode>("item");
  const [item, setItem] = useState<PickerEntity | null>(null);
  const [fields, setFields] = useState({ quantity: "1", description: "", unit: "", unit_price_ex_vat: "", vat_rate: "", line_discount_percent: "" });
  const [local, setLocal] = useState<FieldErrors>({});
  const [problems, setProblems] = useState<Problems>(NO_PROBLEMS);
  const [saving, setSaving] = useState(false);

  const search = useMemo(() => itemSearch(orgId), [orgId]);
  const serviceSearch = useMemo(() => itemSearch(orgId, { type: "service" }), [orgId]);
  const [subjectType, setSubjectType] = useState(SUBJECT_KINDS[0].type);
  const [subject, setSubject] = useState<PickerEntity | null>(null);
  const subjectKind = SUBJECT_KINDS.find((kind) => kind.type === subjectType) ?? SUBJECT_KINDS[0];
  const subjectSearch = useMemo(() => subjectKind.search(orgId, language), [subjectKind, orgId, language]);
  const [service, setService] = useState({ performed_by_user_id: "", performed_at: "", notes: "" });
  const [colleagues, setColleagues] = useState<Colleague[]>([]);
  const [availability, setAvailability] = useState<ItemAvailability | null>(null);
  useEffect(() => {
    if (mode !== "item" || item === null) return;
    const controller = new AbortController();
    void apiFetch<ItemAvailability[]>(orgId, `/inventory/availability?${new URLSearchParams({ item_id: item.id })}`, { signal: controller.signal }).then((result) => {
      // Only a product that tracks stock is answered; anything else shows nothing.
      if (result.ok && Array.isArray(result.data)) setAvailability(result.data[0] ?? null);
    });
    return () => controller.abort();
  }, [mode, item, orgId]);
  useEffect(() => {
    if (mode !== "service" || colleagues.length > 0) return;
    const controller = new AbortController();
    void Promise.all([
      apiFetch<Colleague[]>(orgId, "/members/people", { signal: controller.signal }),
      apiFetch<{ id: string }>(orgId, "/me/user", { signal: controller.signal }),
    ]).then(([people, me]) => {
      if (!people.ok) return;
      setColleagues(people.data);
      // The one signed in is the likely performer; the options and the default arrive together, so no choice is overwritten.
      if (me.ok && people.data.some((person) => person.user_id === me.data.id)) setService((current) => ({ ...current, performed_by_user_id: me.data.id }));
    });
    return () => controller.abort();
  }, [mode, orgId, colleagues.length]);
  const errorsFor = (name: string) => local[name] ?? problems.byField[name];
  const set = (key: keyof typeof fields) => (value: string) => setFields((current) => ({ ...current, [key]: value }));

  function build(): { body: LineCreate } | { errors: FieldErrors } {
    const errors: FieldErrors = {};
    const quantity = parseQuantity(fields.quantity.trim());
    if (quantity === null) errors.quantity = [words().notAQuantity];
    // The line's own discount, optional in every mode: empty means none.
    const discountText = fields.line_discount_percent.trim();
    const discount = discountText === "" ? null : parsePercent(discountText);
    if (discountText !== "" && discount === null) errors.line_discount_percent = [words().notAPercent];
    const withDiscount = discount === null ? {} : { line_discount_percent: discount };

    if (mode === "service") {
      if (item === null) errors.item_id = [t.chooseService];
      if (subject === null) errors.subject_id = [t.chooseSubject];
      if (Object.keys(errors).length > 0 || quantity === null || item === null || subject === null) return { errors };
      return {
        body: {
          kind: "service",
          item_id: item.id,
          quantity,
          subject_type: subjectType,
          subject_id: subject.id,
          ...(service.performed_at !== "" ? { performed_at: `${service.performed_at}T12:00:00` } : {}),
          performed_by_user_id: service.performed_by_user_id === "" ? null : service.performed_by_user_id,
          notes: service.notes.trim() === "" ? null : service.notes,
          ...withDiscount,
        },
      };
    }

    if (mode === "item") {
      if (item === null) errors.item_id = [t.chooseItem];
      if (Object.keys(errors).length > 0 || quantity === null || item === null) return { errors };
      return { body: { item_id: item.id, quantity, ...withDiscount } }; // nothing else: FastAPI takes the rest from the item
    }

    const price = parseMoney(fields.unit_price_ex_vat.trim());
    const vat = parsePercent(fields.vat_rate.trim());
    if (price === null) errors.unit_price_ex_vat = [words().notAnAmount];
    if (vat === null) errors.vat_rate = [words().notAPercent];
    if (Object.keys(errors).length > 0 || quantity === null || price === null || vat === null) return { errors };
    return { body: { description: fields.description, quantity, unit_price_ex_vat: price, vat_rate: vat, ...withDiscount } };
  }

  async function submit() {
    setLocal({});
    setProblems(NO_PROBLEMS);
    const built = build();
    if ("errors" in built) {
      setLocal(built.errors);
      return;
    }
    setSaving(true);
    const result = await mutate(() => apiFetch<TransactionLine>(orgId, `/transactions/${transaction.id}/lines`, { method: "POST", body: built.body }));
    setSaving(false);
    if (result === null) return;
    if (result.ok) return onClose();

    const failure = classify(result.error);
    if (failure.kind === "validation") setProblems(problemsFrom(result.error, CONTROLS));
    else report(failure, "save");
  }

  return (
    <form
      aria-label={t.add}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      data-testid="add-line-form"
      className="panel flex max-w-2xl flex-col gap-3"
    >
      <h3 className="text-sm font-medium">{t.add}</h3>
      <div role="group" aria-label={t.kind} className="flex gap-4 text-sm">
        <label className="flex items-center gap-1">
          <input type="radio" name="line-kind" checked={mode === "item"} onChange={() => setMode("item")} /> {t.catalogItem}
        </label>
        <label className="flex items-center gap-1">
          <input
            type="radio"
            name="line-kind"
            checked={mode === "service"}
            onChange={() => {
              setMode("service");
              setItem(null); // a product chosen as a catalog item is not a service
            }}
          />{" "}
          {t.service}
        </label>
        <label className="flex items-center gap-1">
          <input type="radio" name="line-kind" checked={mode === "adhoc"} onChange={() => setMode("adhoc")} /> {t.adhocLine}
        </label>
      </div>

      {mode === "service" ? (
        <div className="flex flex-col gap-3" data-testid="service-fields">
          <EntityPicker label={t.service} name="item_id" value={item} onChange={setItem} search={serviceSearch} error={errorsFor("item_id")} hint={t.serviceHint} />
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t.performedFor}
            <select
              name="subject_type"
              value={subjectType}
              onChange={(event) => {
                setSubjectType(event.target.value);
                setSubject(null);
              }}
              className="rounded border border-zinc-400 px-2 py-1 font-normal dark:bg-zinc-900"
            >
              {SUBJECT_KINDS.map((kind) => (
                <option key={kind.type} value={kind.type}>
                  {t.subjects[kind.type]}
                </option>
              ))}
            </select>
          </label>
          <EntityPicker key={subjectType} label={t.subjects[subjectKind.type]} name="subject_id" value={subject} onChange={setSubject} search={subjectSearch} error={errorsFor("subject_id")} />
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t.performedBy}
            <select
              name="performed_by_user_id"
              value={service.performed_by_user_id}
              onChange={(event) => setService((current) => ({ ...current, performed_by_user_id: event.target.value }))}
              className="rounded border border-zinc-400 px-2 py-1 font-normal dark:bg-zinc-900"
            >
              <option value="">{t.notRecorded}</option>
              {colleagues.map((colleague) => (
                <option key={colleague.user_id} value={colleague.user_id}>
                  {colleague.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t.performedOnEmpty}
            <input
              type="date"
              name="performed_at"
              value={service.performed_at}
              onChange={(event) => setService((current) => ({ ...current, performed_at: event.target.value }))}
              className="rounded border border-zinc-400 px-2 py-1 font-normal dark:bg-zinc-900"
            />
          </label>
          <DecimalField label={t.quantity} name="quantity" value={fields.quantity} onChange={set("quantity")} error={errorsFor("quantity")} />
          <DecimalField label={t.discount} name="line_discount_percent" value={fields.line_discount_percent} onChange={set("line_discount_percent")} error={errorsFor("line_discount_percent")} hint={t.discountHint} />
          <TextField label={t.notes} name="notes" value={service.notes} onChange={(value) => setService((current) => ({ ...current, notes: value }))} error={errorsFor("notes")} autoComplete="off" />
        </div>
      ) : mode === "item" ? (
        <>
          <EntityPicker label={t.item} name="item_id" value={item} onChange={setItem} search={search} error={errorsFor("item_id")} hint={t.itemHint} />
          {availability && availability.item_id === item?.id && (
            <p className="text-sm text-zinc-600 dark:text-zinc-400" data-testid="item-availability">
              {t.availability(trimQuantity(availability.on_hand), trimQuantity(availability.allocated), trimQuantity(availability.available))}
            </p>
          )}
          <DecimalField label={t.quantity} name="quantity" value={fields.quantity} onChange={set("quantity")} error={errorsFor("quantity")} />
          <DecimalField label={t.discount} name="line_discount_percent" value={fields.line_discount_percent} onChange={set("line_discount_percent")} error={errorsFor("line_discount_percent")} hint={t.discountHint} />
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label={t.description} name="description" value={fields.description} onChange={set("description")} error={errorsFor("description")} autoComplete="off" />
          <DecimalField label={t.quantity} name="quantity" value={fields.quantity} onChange={set("quantity")} error={errorsFor("quantity")} />
          <DecimalField label={t.unitPrice} name="unit_price_ex_vat" value={fields.unit_price_ex_vat} onChange={set("unit_price_ex_vat")} error={errorsFor("unit_price_ex_vat")} />
          <DecimalField label={t.vatRate} name="vat_rate" value={fields.vat_rate} onChange={set("vat_rate")} error={errorsFor("vat_rate")} />
          <DecimalField label={t.discount} name="line_discount_percent" value={fields.line_discount_percent} onChange={set("line_discount_percent")} error={errorsFor("line_discount_percent")} hint={t.discountHint} />
        </div>
      )}

      <ErrorSummary messages={problems.general} />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy} data-testid="submit-line">
          {saving ? t.adding : t.submit}
        </Button>
        <Button type="button" disabled={saving} onClick={onClose} data-testid="cancel-add-line">
          {all.cancel}
        </Button>
      </div>
    </form>
  );
}
