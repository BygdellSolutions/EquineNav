/** A record's history and who made it, the order columns and the service list shown on customer and horse pages. */

const en = {
  title: "History",
  empty: "No changes recorded yet. (Changes made before history was kept are not listed.)",
  gone: "a record that no longer exists",
  unknownUser: "unknown user",
  notRecorded: "not recorded",
  noLongerExists: "no longer exists",
  created: "Created",
  by: "by",
  lastChanged: "Last changed",
  orderStatus: { draft: "Draft", completed: "Completed", cancelled: "Cancelled" },
  orderNumber: "Order no.",
  date: "Date",
  status: "Status",
  noServices: "No services yet.",
  service: "Service",
  for: "For",
  performedBy: "By",
  amount: "Amount",
};

type Status = Record<keyof typeof en.orderStatus, string>;

const sv: Omit<typeof en, "orderStatus"> & { orderStatus: Status } = {
  title: "Historik",
  empty: "Inga ändringar registrerade än. (Ändringar gjorda innan historiken fanns listas inte.)",
  gone: "en post som inte längre finns",
  unknownUser: "okänd användare",
  notRecorded: "inte registrerat",
  noLongerExists: "finns inte längre",
  created: "Skapad",
  by: "av",
  lastChanged: "Senast ändrad",
  orderStatus: { draft: "Utkast", completed: "Klar", cancelled: "Avbruten" },
  orderNumber: "Ordernr",
  date: "Datum",
  status: "Status",
  noServices: "Inga tjänster än.",
  service: "Tjänst",
  for: "Avser",
  performedBy: "Utförd av",
  amount: "Belopp",
};

export const HISTORY = { en, sv };
