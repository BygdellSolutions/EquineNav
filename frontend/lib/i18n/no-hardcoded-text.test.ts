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
];

const SHOWN = new Set(["label", "title", "hint", "placeholder", "aria-label", "description", "alt"]);
const hasLetters = (text: string) => /\p{L}/u.test(text);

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
