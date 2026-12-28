# App language Implementation Plan

**Goal:** an organization chooses Swedish or English for the whole app; documents follow it unless overridden.

**Spec:** [2026-12-28-app-language-design.md](../specs/2026-12-28-app-language-design.md)

**Architecture:** `organizations.default_language` decides the screen language. Screen texts live in typed dictionaries
(`frontend/lib/i18n/<area>.ts`, `const sv: typeof en`), read with `orgLanguage(orgId)` on the server and `useLanguage()`
in client components. Server messages are translated by the backend. Until the last stage the column is empty for
everyone, so nothing visible changes.

## Global Constraints

- No new dependency. Plurals use `Intl.PluralRules` or a two-form function in the dictionary.
- Languages are `'sv'` and `'en'`. Existing tests keep running in English.
- Until stage 5: empty `default_language` means English screens and today's document languages.
- Issued invoices keep their language and PDF. What people typed is never translated.

## Review Focus

- A stored value shown as it is (`draft`, `issued`, `owner`, `service`) must be translated in every list and filter.
- A server message with a name or number in it must be translated with the value kept.
- An invoice issued before stage 5 must render and send as it did.
- One versus several ("1 order", "2 orders") must read correctly in Swedish.
- Longer Swedish words must not break the phone's bottom bar or button rows.

## Stage 1: the column, the machinery, the frame, settings

### Task 1: column and document language

**Files:** create `backend/app/core/language.py`, `backend/alembic/versions/<rev>_organization_default_language.py`,
`backend/tests/test_app_language.py`; modify `models/organization.py`, `schemas/organization.py`, `schemas/me.py`,
`api/me.py`, `modules/invoicing/snapshots.py`, `modules/invoicing/emailing.py`, `modules/invoicing/receipt_emailing.py`,
`modules/equine/journal.py`, `modules/equine/journal_emailing.py`.

**Produces:** `default_language: str | None` on the organization (read, update, `/api/me/organizations`);
`document_language(organization, fallback: str | None) -> str | None` = chosen, else default, else fallback.

- [ ] Tests: update accepts `sv`/`en`, refuses `de` with 422; the membership list carries it; `document_language`
  returns chosen > default > fallback; the issuer snapshot stores the decided value.
- [ ] Migration: nullable `String(2)`, check `IN ('sv','en')`; no backfill.
- [ ] Use `document_language(...)` at the five places that read the column today. Commit.

### Task 2: dictionaries and the frame

**Files:** create `frontend/lib/i18n/language.tsx` (`Language`, `LanguageProvider`, `useLanguage()`, default `en`),
`lib/i18n/server.ts` (`orgLanguage(orgId): Promise<Language>`), `lib/i18n/shell.ts`, `lib/i18n/common.ts`,
`lib/i18n/no-hardcoded-text.test.ts`; modify `app/o/[orgId]/layout.tsx`, `components/shell/*`.

- [ ] Test: with `LanguageProvider language="sv"` the menu shows "Kunder"; without a provider, "Customers".
- [ ] Guard test: parses the listed translated files with the TypeScript compiler and fails on letters in JSX text or in
  `label`, `title`, `hint`, `placeholder`, `aria-label`, `description` string literals. The list grows each stage.
- [ ] Translate the frame (menu, sections, bottom bar, search, organization and account menus, role). Commit.

### Task 3: settings and shared form parts

**Files:** create `lib/i18n/settings.ts`; modify `features/settings/*`, `app/o/[orgId]/settings/page.tsx`,
`components/profile/*` (country and currency names through `Intl.DisplayNames(language)`), `components/ui/*`,
`lib/profile-labels.ts`, `lib/api/errors.ts` (generic messages).

- [ ] Test: settings in Swedish shows "Spara inställningar" and "SE - Sverige".
- [ ] Translate; add the files to the guard. Commit, open the pull request, merge on green CI.

## Stage 2: customers, horses, journal, follow-ups

One dictionary per area (`customers.ts`, `horses.ts`, `journal.ts`), covering `features/{customers,horses,journal}`,
their `app/o/[orgId]` pages, list filters, dialogs and history field names. Each area: Swedish render test, translate,
add to the guard, commit.

## Stage 3: catalog, inventory, suppliers, orders, invoices, calendar, dashboard

Same steps per area, including status badges (`lib/status.ts`), VAT and accounting terms
(moms, kreditfaktura, påminnelse, OCR-nummer), and custom-field screens.

## Stage 4: the rest

- [x] History, members, account, support, login, password reset, invitation, organization list, public website.
  Pages without an organization call `browserLanguage()`, which returns `en` until stage 5.
- [x] Server messages: `backend/app/core/translate.py` holds Swedish for the server's sentences (templates for those with
  values); an exception handler translates `detail`, `message` and validation messages for the request's language.
  A test lists every message without Swedish.
- Invitations are links, not mail, so there is nothing to translate. The two password mails move to stage 5.

## Stage 5: switch on

- [x] Migration: set `default_language = 'sv'` where empty, `NOT NULL`, default `'sv'`.
- [x] Settings: "Default language", and under it "Document language" with Default / Swedish / English.
- [x] `browserLanguage()` and the backend read `Accept-Language` (forwarded by the proxy); the password mails use it; the guard covers every screen file.
- [x] A few browser tests in Swedish; test organizations keep English. CHANGELOG, TODO, merge.
