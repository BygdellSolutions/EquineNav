import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/** Files whose texts all come from a dictionary. Add a file when it is translated (stage 5: every screen file). */
const TRANSLATED = [
  "app/o/[orgId]/layout.tsx",
  "components/shell/MainNav.tsx",
  "components/shell/MobileTabs.tsx",
  "components/shell/OrgMenu.tsx",
  "components/shell/QuickSearch.tsx",
  "components/shell/SignOut.tsx",
  "components/shell/UserMenu.tsx",
  "app/o/[orgId]/settings/page.tsx",
  "features/settings/DangerZone.tsx",
  "features/settings/EarlierTransactions.tsx",
  "features/settings/LogoSettings.tsx",
  "features/settings/OrganizationSettings.tsx",
  "features/settings/SellerFields.tsx",
  "components/profile/CodeFields.tsx",
  "components/profile/ProfileFields.tsx",
  "components/ui/ActiveToggle.tsx",
  "components/ui/ConfirmButton.tsx",
  "components/ui/CopyableValue.tsx",
  "components/ui/DetailList.tsx",
  "components/ui/DiscountSteps.tsx",
  "components/ui/EntityPicker.tsx",
  "components/ui/ListFilters.tsx",
  "components/ui/Modal.tsx",
  "components/ui/NotAllowed.tsx",
  "components/ui/PaginationLinks.tsx",
  "components/ui/StatusBadge.tsx",
  "components/ui/YesNo.tsx",
  "app/o/[orgId]/customers/new/page.tsx",
  "app/o/[orgId]/customers/page.tsx",
  "app/o/[orgId]/customers/[id]/page.tsx",
  "features/customers/CustomerBought.tsx",
  "features/customers/CustomerDetails.tsx",
  "features/customers/CustomerDialogs.tsx",
  "features/customers/CustomerFilter.tsx",
  "features/customers/CustomerForm.tsx",
  "features/customers/CustomerHorses.tsx",
  "features/customers/CustomerOrders.tsx",
  "components/history/OrderColumns.tsx",
  "components/history/RecordHistory.tsx",
  "components/history/RecordMeta.tsx",
  "components/history/ServiceList.tsx",
  "components/ui/Button.tsx",
  "components/ui/CollapsibleSection.tsx",
  "components/ui/DecimalText.tsx",
  "components/ui/EmptyState.tsx",
  "components/ui/ErrorSummary.tsx",
  "components/ui/Field.tsx",
  "components/ui/Notice.tsx",
  "components/ui/PageHeader.tsx",
  "components/ui/Pagination.tsx",
  "components/ui/ServiceSummary.tsx",
  "components/ui/SortHeader.tsx",
  "components/ui/controls.tsx",
  "app/o/[orgId]/horses/new/page.tsx",
  "app/o/[orgId]/horses/page.tsx",
  "app/o/[orgId]/horses/[id]/page.tsx",
  "app/o/[orgId]/horses/[id]/journal/page.tsx",
  "app/o/[orgId]/horses/[id]/journal/[entryId]/page.tsx",
  "app/o/[orgId]/journal/page.tsx",
  "app/o/[orgId]/follow-ups/page.tsx",
  "features/horses/HorseDetails.tsx",
  "features/horses/HorseDialogs.tsx",
  "features/horses/HorseDocuments.tsx",
  "features/horses/HorseForm.tsx",
  "features/horses/HorseNotes.tsx",
  "features/journal/DiagramCanvas.tsx",
  "features/journal/FollowUpDone.tsx",
  "features/journal/HorseJournalSection.tsx",
  "features/journal/JournalEditor.tsx",
  "features/journal/JournalEntryView.tsx",
  "features/journal/JournalTable.tsx",
  "features/journal/NewJournalEntry.tsx",
  "features/journal/SendToOwnerPanel.tsx",
  "features/invoices/DownloadPdf.tsx",
  "app/o/[orgId]/catalog/new/page.tsx",
  "app/o/[orgId]/catalog/page.tsx",
  "app/o/[orgId]/catalog/[id]/page.tsx",
  "app/o/[orgId]/inventory/page.tsx",
  "app/o/[orgId]/suppliers/new/page.tsx",
  "app/o/[orgId]/suppliers/page.tsx",
  "app/o/[orgId]/suppliers/[id]/page.tsx",
  "features/catalog/BackordersPanel.tsx",
  "features/catalog/IncomingPanel.tsx",
  "features/catalog/ItemDetails.tsx",
  "features/catalog/ItemDialogs.tsx",
  "features/catalog/ItemDiscounts.tsx",
  "features/catalog/ItemForm.tsx",
  "features/catalog/StockBadges.tsx",
  "features/catalog/StockPanel.tsx",
  "features/suppliers/SupplierDetails.tsx",
  "features/suppliers/SupplierDialogs.tsx",
  "features/suppliers/SupplierForm.tsx",
  "features/suppliers/SupplierName.tsx",
  "app/o/[orgId]/page.tsx",
  "app/o/[orgId]/loading.tsx",
  "app/o/[orgId]/error.tsx",
  "features/dashboard/AttentionStrip.tsx",
  "features/dashboard/SummaryCard.tsx",
  "features/dashboard/TodayList.tsx",
  "app/o/[orgId]/transactions/page.tsx",
  "app/o/[orgId]/transactions/new/page.tsx",
  "app/o/[orgId]/transactions/[id]/page.tsx",
  "features/transactions/AddLineForm.tsx",
  "features/transactions/HeaderEditor.tsx",
  "features/transactions/LifecycleBar.tsx",
  "features/transactions/LineEditor.tsx",
  "features/transactions/LineFields.tsx",
  "features/transactions/LineRow.tsx",
  "features/transactions/LinesTable.tsx",
  "features/transactions/TotalsPanel.tsx",
  "features/transactions/TransactionCreateForm.tsx",
  "features/transactions/TransactionEditor.tsx",
  "features/transactions/TransactionFields.tsx",
  "features/transactions/TransactionStatusBadge.tsx",
  "app/o/[orgId]/invoices/page.tsx",
  "app/o/[orgId]/invoices/new/page.tsx",
  "app/o/[orgId]/invoices/[invoiceId]/page.tsx",
  "features/invoices/CreditNotesPanel.tsx",
  "features/invoices/DraftHeader.tsx",
  "features/invoices/EmailInvoicePanel.tsx",
  "features/invoices/InvoiceActions.tsx",
  "features/invoices/InvoiceCreateForm.tsx",
  "features/invoices/InvoiceDialogs.tsx",
  "features/invoices/InvoiceDocument.tsx",
  "features/invoices/InvoiceStatusBadge.tsx",
  "features/invoices/InvoiceView.tsx",
  "features/invoices/PaymentsPanel.tsx",
  "features/invoices/ReturnCell.tsx",
  "features/invoices/ReturnsPanel.tsx",
  "app/o/[orgId]/calendar/page.tsx",
  "app/o/[orgId]/calendar/new/page.tsx",
  "app/o/[orgId]/calendar/[id]/page.tsx",
  "features/calendar/AppointmentForm.tsx",
  "features/calendar/Calendar.tsx",
  "features/calendar/CalendarDnD.tsx",
  "components/custom-fields/CustomFieldControl.tsx",
  "components/custom-fields/CustomFieldsPanel.tsx",
  "components/custom-fields/FieldValue.tsx",
  "components/snapshots/FieldSnapshots.tsx",
  "app/page.tsx",
  "app/layout.tsx",
  "app/not-found.tsx",
  "app/error.tsx",
  "app/account/page.tsx",
  "app/forgot-password/page.tsx",
  "app/invite/page.tsx",
  "app/login/page.tsx",
  "app/setup/page.tsx",
  "app/support/page.tsx",
  "app/organizations/page.tsx",
  "app/organizations/new/page.tsx",
  "app/o/[orgId]/members/page.tsx",
  "features/auth/ForgotPasswordForm.tsx",
  "features/auth/LoginForm.tsx",
  "features/auth/SetupForm.tsx",
  "features/support/SupportForm.tsx",
  "features/invite/InviteFlow.tsx",
  "features/members/InvitationHistory.tsx",
  "features/members/InvitationsAdmin.tsx",
  "features/members/MembersAdmin.tsx",
  "features/members/PasswordConfirm.tsx",
  "features/account/AccountDataPanel.tsx",
  "features/account/ChangePasswordForm.tsx",
  "features/account/MfaPanel.tsx",
  "features/account/SessionsPanel.tsx",
  "features/organizations/CreateOrganizationForm.tsx",
];

const SHOWN = new Set(["label", "title", "hint", "placeholder", "aria-label", "description", "alt"]);
// Symbols written as HTML entities, and names that are the same in both languages, are not texts to translate.
const hasLetters = (text: string) => text !== "PDF" && /\p{L}/u.test(text.replace(/&[a-z]+;/g, ""));

/** The texts an expression can put on screen: its string results, not what it compares or passes to functions. */
function written(node: ts.Expression): string[] {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.map((span) => span.literal.text), ...node.templateSpans.flatMap((span) => written(span.expression))];
  if (ts.isConditionalExpression(node)) return [...written(node.whenTrue), ...written(node.whenFalse)];
  if (ts.isParenthesizedExpression(node)) return written(node.expression);
  if (ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.PlusToken].includes(node.operatorToken.kind))
    return [...written(node.left), ...written(node.right)];
  return [];
}

export function hardcodedTexts(source: string): string[] {
  const file = ts.createSourceFile("x.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) found.push(node.text.trim());
    else if (ts.isJsxExpression(node) && node.expression && !ts.isJsxAttribute(node.parent)) found.push(...written(node.expression));
    else if (ts.isJsxAttribute(node) && SHOWN.has(node.name.getText()) && node.initializer) {
      if (ts.isStringLiteral(node.initializer)) found.push(node.initializer.text);
      else if (ts.isJsxExpression(node.initializer) && node.initializer.expression) found.push(...written(node.initializer.expression));
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found.filter(hasLetters);
}

describe("translated screens", () => {
  it("notices a text written straight into a screen", () => {
    expect(hardcodedTexts('const a = <p title="Hi">Hello {busy ? "Wait" : t.go}{kind === "dev" && t.x}</p>;')).toEqual(["Hi", "Hello", "Wait"]);
  });

  it.each(TRANSLATED)("%s takes every text from a dictionary", (path) => {
    expect(hardcodedTexts(readFileSync(path, "utf-8"))).toEqual([]);
  });
});
