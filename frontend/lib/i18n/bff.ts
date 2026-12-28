// The web server's own error sentences (the backend translates its own). They follow the browser's language.

const SV: Record<string, string> = {
  "Backend unavailable": "Tjänsten är inte tillgänglig",
  "Internal error": "Ett internt fel uppstod",
  "Invalid email or password": "Fel e-postadress eller lösenord",
  "Invalid or expired code": "Koden är fel eller har slutat gälla",
  "Not authenticated": "Du är inte inloggad",
  "Not found": "Hittades inte",
  "Not found.": "Hittades inte.",
  "Unexpected response from the backend": "Ett oväntat svar från tjänsten",
  "Enter a code.": "Ange en kod.",
  "Enter your current and your new password.": "Ange ditt nuvarande och ditt nya lösenord.",
  "Enter your email and password.": "Ange din e-postadress och ditt lösenord.",
  "Enter your password.": "Ange ditt lösenord.",
  "Enter your name.": "Ange ditt namn.",
  "This request could not be understood.": "Begäran kunde inte tolkas.",
  "This link is invalid or has expired.": "Länken är ogiltig eller har slutat gälla.",
  "The current password is not correct.": "Det nuvarande lösenordet är fel.",
  "Sign in again.": "Logga in igen.",
  "This request could not be verified.": "Begäran kunde inte bekräftas.",
  "This request could not be verified. Reload the page and try again.": "Begäran kunde inte bekräftas. Ladda om sidan och försök igen.",
  "This request was not accepted.": "Begäran godtogs inte.",
  "This invitation was made for a different account.": "Inbjudan gäller ett annat konto.",
  "This page has expired. Reload it and try again.": "Sidan har slutat gälla. Ladda om den och försök igen.",
  "This invitation is invalid or has expired.": "Inbjudan är ogiltig eller har slutat gälla.",
  "That session does not exist.": "Sessionen finns inte.",
  "An account with this email already exists. Sign in to accept the invitation.": "Det finns redan ett konto med den e-postadressen. Logga in för att tacka ja till inbjudan.",
  "Too many attempts. Try again later.": "För många försök. Försök igen senare.",
  "You have downloaded several copies recently. Try again in a while.": "Du har hämtat flera kopior nyligen. Försök igen om en stund.",
  "Changing the password is unavailable right now.": "Det går inte att byta lösenord just nu.",
  "Creating the account is unavailable right now.": "Det går inte att skapa kontot just nu.",
  "Invitations are unavailable right now.": "Inbjudningar är inte tillgängliga just nu.",
  "Password recovery is unavailable right now.": "Det går inte att återställa lösenordet just nu.",
  "Setting a password is unavailable right now.": "Det går inte att välja lösenord just nu.",
  "Sign-in is unavailable right now.": "Det går inte att logga in just nu.",
  "Signing out everywhere did not complete. Try again.": "Utloggningen överallt blev inte klar. Försök igen.",
  "The other sessions could not be ended right now.": "Det gick inte att avsluta de andra sessionerna just nu.",
  "The second factor is unavailable right now.": "Tvåstegsverifieringen är inte tillgänglig just nu.",
  "The session could not be ended right now.": "Det gick inte att avsluta sessionen just nu.",
  "Your data is unavailable right now.": "Dina uppgifter är inte tillgängliga just nu.",
  "Your sessions are unavailable right now.": "Dina sessioner är inte tillgängliga just nu.",
  "The service is busy. Try again in a moment.": "Tjänsten är upptagen. Försök igen om en stund.",
};

/** An error body with its sentence (`detail`, or `detail.message`) in Swedish; anything else is left alone. */
export function bffSwedish(body: unknown): unknown {
  if (typeof body !== "object" || body === null || !("detail" in body)) return body;
  const { detail } = body;
  if (typeof detail === "string") return { ...body, detail: SV[detail] ?? detail };
  if (typeof detail !== "object" || detail === null || !("message" in detail) || typeof detail.message !== "string") return body;
  return { ...body, detail: { ...detail, message: SV[detail.message] ?? detail.message } };
}
