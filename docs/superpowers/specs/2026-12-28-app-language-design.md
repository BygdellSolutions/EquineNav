# Design: app language (Swedish or English)

Status: approved by the owner and built in five stages (2026-12-28).

## Intent

An organization chooses the language of the whole app. Documents follow it unless the organization chooses another one
for them (for example an English-speaking employee at a business that invoices in Swedish).

## Decided by the owner (2026-12-28)

- A "Default language" setting on the organization: Swedish or English.
- "Document language" sits directly under it, with three choices: **Default** (preselected, follows the default language),
  Swedish, English.
- The whole app is shown in the chosen language.

## Proposed (correct any of these)

- A new organization starts with Swedish.
- Pages with no organization (login, password reset, account, organization list, public website) follow the browser:
  Swedish if it asks for Swedish, otherwise English.
- The setting appears only when the whole app is translated, so nobody sees a half-Swedish screen. On that release,
  existing organizations become Swedish; anyone can switch back.
- Invitation mail follows the inviting organization; password-reset mail follows the browser that asked for it.

## Goals

- Every text the app itself writes: menus, pages, forms, buttons, statuses, server messages, mail the app sends.
- Country and currency names in the chosen language.

## Not goals

- Translating what people typed (names, notes, journal text, custom fields, their own mail templates).
- A language per user, a third language, or a language in the address.
- Changing date or amount formats, operator command-line tools, logs, or export files.
- Changing issued invoices: they keep the language and PDF they were issued with.

## How documents choose

`document language = the chosen one, or the default language when "Default" is chosen`, decided in one backend function
used by invoice, reminder, receipt and journal PDFs and mail. `document_language` stays in the database; empty now means
"Default". An invoice stores the decided language when it is issued. Invoices issued earlier with no language keep
today's behaviour.

## Approaches for the screen texts

1. **Own typed dictionaries (chosen).** One English and one Swedish file per area; the Swedish one is typed from the
   English one, so a missing translation fails the type check. No new dependency. Plurals use `Intl.PluralRules`.
2. A translation library (`next-intl`). Better plural and message syntax, but a new dependency and its own setup, for two
   languages with simple sentences.
3. The browser's own translation. No work, but wrong accounting terms and nothing for documents or mail.

## Server messages

The server translates its own messages, since it knows the organization's language and the sentences are written there.
A test lists every message that has no Swedish version. Messages not yet listed are shown in English.

## Guards

- Existing tests keep running in English (test organizations are created with English).
- A test fails on text written straight into a screen instead of through the dictionaries.
- A few browser tests run in Swedish.

## Stages (each merged with green CI)

1. The column, the dictionaries, the menu and frame, settings.
2. Customers, horses, journal, follow-ups.
3. Catalog, inventory, suppliers, orders, invoices.
4. History, members, account, login, public website, server messages, mail.
5. Show the two settings, switch the default to Swedish.

## Size

Large: about 170 screen files and a couple of hundred server messages. The owner checks the Swedish wording, especially
accounting terms.

## Left to the builder

File layout of the dictionaries, the exact form of the guard tests, and how far each stage is split into pull requests.
