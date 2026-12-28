/** The custom fields shown on a record. A field's own label is what the organization typed and is never translated. */
const en = {
  title: "Custom fields",
  edit: "Edit fields",
  form: "Edit custom fields",
  chooseFirst: (label: string) => `Choose ${label} first.`,
  saving: "Saving…",
  save: "Save fields",
  cancel: "Cancel",
  disabled: "(disabled)",
  gone: "(no longer existed)",
};

const sv: typeof en = {
  title: "Egna fält",
  edit: "Ändra fält",
  form: "Ändra egna fält",
  chooseFirst: (label) => `Välj ${label} först.`,
  saving: "Sparar…",
  save: "Spara fält",
  cancel: "Avbryt",
  disabled: "(avstängt)",
  gone: "(fanns inte längre)",
};

export const FIELDS = { en, sv };
