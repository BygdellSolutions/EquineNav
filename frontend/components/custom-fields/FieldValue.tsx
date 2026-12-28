"use client";

import { DecimalText } from "@/components/ui/DecimalText";
import { YesNo } from "@/components/ui/YesNo";
import type { Shown } from "@/lib/custom-fields/model";
import { useLanguage } from "@/lib/i18n/language";
import { COMMON } from "@/lib/i18n/common";

/**
 * A saved value, printed as the backend sent it. Absence ("not set") is shown as such and is
 * never confused with `false` ("No"). A number is a decimal string and is printed unchanged.
 * An inactive target is still shown (marked); a target that no longer exists is shown safely.
 */
export function FieldValue({ shown }: { shown: Shown }) {
  const words = COMMON[useLanguage()];
  switch (shown.kind) {
    case "unset":
      return <span className="text-zinc-500">{words.notSet}</span>;
    case "number":
      return <DecimalText value={shown.text} />;
    case "text":
      return <span>{shown.text}</span>;
    case "boolean":
      return <YesNo yes={shown.text === "Yes"} />;
    case "target":
      return (
        <span>
          {shown.text}
          {shown.inactive && !shown.missing && <span className="ml-1 text-xs text-zinc-500">{words.inactiveSuffix}</span>}
        </span>
      );
  }
}
