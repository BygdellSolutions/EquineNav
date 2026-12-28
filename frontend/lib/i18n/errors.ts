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
};

export const ERRORS = { en, sv };
