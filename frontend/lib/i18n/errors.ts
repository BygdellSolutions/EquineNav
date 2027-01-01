// The sentences the frontend writes itself when the server sends none. The server's own are translated by the server.

const en = {
  unauthorized: "You are not signed in.",
  forbidden: "Your role in this organization does not allow this.",
  notFound: "Not found.",
  conflict: "That conflicts with the current state.",
  invalid: "Some values are not valid.",
  invalidValue: "Not valid",
  server: "The server could not complete the request. Try again.",
  network: "Could not reach the server. Check your connection and try again.",
  rejected: (status: number) => `The request was rejected (${status}).`,
  gone: "This record no longer exists, or you do not have access to it.",
  notAnAmount: "Enter an amount such as 850.00.",
  notAQuantity: "Enter a quantity such as 1 or 2.5.",
  notAPercent: "Enter a percentage such as 25 or 12.5.",
  notANumber: "Enter a number such as 12 or 2.5.",
  notADate: "Enter a date such as 2026-10-03.",
};

const sv: typeof en = {
  unauthorized: "Du är inte inloggad.",
  forbidden: "Din roll i organisationen tillåter inte detta.",
  notFound: "Hittades inte.",
  conflict: "Det går inte ihop med hur det ser ut just nu.",
  invalid: "Några värden är inte giltiga.",
  invalidValue: "Ogiltigt värde",
  server: "Servern kunde inte utföra begäran. Försök igen.",
  network: "Det gick inte att nå servern. Kontrollera anslutningen och försök igen.",
  rejected: (status: number) => `Begäran avvisades (${status}).`,
  gone: "Posten finns inte längre, eller så har du inte åtkomst till den.",
  notAnAmount: "Ange ett belopp, till exempel 850,00.",
  notAQuantity: "Ange ett antal, till exempel 1 eller 2,5.",
  notAPercent: "Ange en procentsats, till exempel 25 eller 12,5.",
  notANumber: "Ange ett tal, till exempel 12 eller 2,5.",
  notADate: "Ange ett datum, till exempel 2026-10-03.",
};

export const ERRORS = { en, sv };
