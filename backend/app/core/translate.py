"""The server's own sentences in Swedish.

The code raises its messages in English; `app.core.error_language` translates them on the way out, for the language of the
organization the request is about. A sentence with values is written here with `{}` where each value goes, in the same order.
A test (tests/test_translate.py) fails when a message is added without Swedish."""

import re

SV: dict[str, str] = {
    # signing in, accounts, invitations, members
    "Not found": "Hittades inte",
    "Too many attempts. Try again later.": "För många försök. Försök igen senare.",
    "The service is busy. Try again in a moment.": "Tjänsten är upptagen. Försök igen om en stund.",
    "The service is temporarily unavailable.": "Tjänsten är tillfälligt otillgänglig.",
    "Too many requests. Wait a moment and try again.": "För många förfrågningar. Vänta en stund och försök igen.",
    "Invalid email or password": "Fel e-postadress eller lösenord",
    "Invalid or expired code": "Fel eller utgången kod",
    "Enter your name.": "Ange ditt namn.",
    "Enter your name": "Ange ditt namn",
    "Enter a valid email address": "Ange en giltig e-postadress",
    "This link is invalid or has expired.": "Länken är ogiltig eller har gått ut.",
    "The current password is not correct.": "Det nuvarande lösenordet är fel.",
    "The new password must differ from the current one.": "Det nya lösenordet måste skilja sig från det nuvarande.",
    "The password must be at least {} characters.": "Lösenordet måste vara minst {} tecken.",
    "The password must be at most {} characters.": "Lösenordet får vara högst {} tecken.",
    "The password contains an invalid character.": "Lösenordet innehåller ett ogiltigt tecken.",
    "The password must not be the same as the email address.": "Lösenordet får inte vara samma som e-postadressen.",
    "This password is too common. Choose another.": "Lösenordet är för vanligt. Välj ett annat.",
    "Not authenticated": "Inte inloggad",
    "The request could not be verified.": "Förfrågan kunde inte verifieras.",
    "Reset your password": "Återställ ditt lösenord",
    "Someone asked to reset the password of your account.\n\nChoose a new password here:\n{}\n\nThe link works once, for {} minutes.\nIf you did not ask for this, you can ignore this email: your password has not changed.":
        "Någon har bett att få återställa lösenordet till ditt konto.\n\nVälj ett nytt lösenord här:\n{}\n\nLänken fungerar en gång och gäller i {} minuter.\nOm du inte har bett om detta kan du bortse från mejlet: ditt lösenord är oförändrat.",
    "Your password was changed": "Ditt lösenord har bytts",
    "We got your message [{}]": "Vi har fått ditt meddelande [{}]",
    "Thank you for writing to support. Your ticket number is {}.\n\nWe will answer by email. If you write to us again about this, keep the ticket number in the subject.\n\nIf you did not send this message, you can ignore this email.":
        "Tack för att du har skrivit till supporten. Ditt ärendenummer är {}.\n\nVi svarar med e-post. Om du skriver till oss igen om samma sak, behåll ärendenumret i ämnesraden.\n\nOm du inte har skickat meddelandet kan du bortse från det här mejlet.",
    "The password of your account was just changed.\n\nIf this was not you, use \"Forgot password?\" on the sign-in page at once and contact support.":
        "Lösenordet till ditt konto har just bytts.\n\nOm det inte var du, använd ”Glömt lösenordet?” på inloggningssidan direkt och kontakta supporten.",
    "That code is not correct.": "Koden är fel.",
    "A second factor is already on.": "Tvåstegsverifiering är redan påslagen.",
    "No second factor is set up.": "Ingen tvåstegsverifiering är inställd.",
    "Your role requires a second factor.": "Din roll kräver tvåstegsverifiering.",
    "Switch the loyalty card on first": "Slå på stämpelkortet först",
    "The number from the paper card has already been saved": "Antalet från pappersklippkortet är redan sparat",
    "Only a service can have a loyalty card": "Bara en tjänst kan ha ett stämpelkort",
    "The loyalty reward replaces other discounts": "Stämpelkortets belöning ersätter andra rabatter",
    "This line has no loyalty reward to hold": "Den här raden har ingen belöning att hålla inne",
    "At most {}, the number of services needed on the card": "Högst {}, antalet tjänster som krävs på kortet",
    "The password is not correct.": "Lösenordet är fel.",
    "Set up a second factor to continue.": "Ställ in tvåstegsverifiering för att fortsätta.",
    "No organization membership": "Du tillhör ingen organisation",
    "Organization not found": "Organisationen hittades inte",
    "Your role in this organization does not allow this action": "Din roll i organisationen tillåter inte det här",
    "Invitation not found": "Inbjudan hittades inte",
    "Only an owner or admin can manage invitations.": "Bara en ägare eller administratör kan hantera inbjudningar.",
    "That person already belongs to this organization.": "Personen tillhör redan organisationen.",
    "There is already a pending invitation for that email. Regenerate it to replace it.": "Det finns redan en väntande inbjudan till den e-postadressen. Förnya den för att ersätta den.",
    "This invitation was already accepted.": "Inbjudan är redan accepterad.",
    "This invitation is no longer pending.": "Inbjudan väntar inte längre.",
    "This invitation was made for a different account.": "Inbjudan gjordes för ett annat konto.",
    "An account with this email already exists. Sign in to accept the invitation.": "Det finns redan ett konto med den e-postadressen. Logga in för att tacka ja.",
    "An admin can only invite or manage accountants, employees and viewers.": "En administratör kan bara bjuda in eller hantera ekonomer, anställda och läsbehöriga.",
    "Member not found": "Medlemmen hittades inte",
    "Confirm with your password: it was missing or not correct.": "Bekräfta med ditt lösenord: det saknades eller var fel.",
    "Busy. Try again in a moment.": "Upptaget. Försök igen om en stund.",
    "An organization must keep at least one owner.": "En organisation måste ha minst en ägare.",
    "Only an owner or admin can manage members.": "Bara en ägare eller administratör kan hantera medlemmar.",
    "Use Leave organization to remove yourself.": "Använd ”Lämna organisationen” för att ta bort dig själv.",
    "An admin can only manage accountants, employees and viewers.": "En administratör kan bara hantera ekonomer, anställda och läsbehöriga.",
    "Only an owner can transfer ownership.": "Bara en ägare kan överlåta ägarskapet.",
    "Choose another member to transfer ownership to.": "Välj en annan medlem att överlåta ägarskapet till.",
    "That member is already an owner.": "Medlemmen är redan ägare.",
    "Only an owner can do this.": "Bara en ägare kan göra det här.",
    "You cannot change your own role.": "Du kan inte ändra din egen roll.",
    "This account may not create organizations.": "Det här kontot får inte skapa organisationer.",
    "This request key was already used for a different request.": "Förfrågningsnyckeln har redan använts för en annan förfrågan.",

    # support
    "Enter an email address we can answer, like name@example.com.": "Ange en e-postadress vi kan svara till, till exempel namn@exempel.se.",
    "You have sent several messages already. Wait a while and try again.": "Du har redan skickat flera meddelanden. Vänta en stund och försök igen.",
    "Support is receiving a lot of messages. Try again later.": "Supporten får många meddelanden just nu. Försök igen senare.",
    "Other copies are being prepared. Try again in a few minutes.": "Andra kopior håller på att förberedas. Försök igen om några minuter.",

    # organization settings
    "The file could not be read.": "Filen kunde inte läsas.",
    "The default currency can no longer be changed. {}": "Standardvalutan kan inte längre ändras. {}",
    "The catalog already has items, whose prices are in the current currency.": "Katalogen har redan artiklar, och deras priser är i den nuvarande valutan.",
    "Orders already exist, and their prices are in the current currency.": "Det finns redan order, och deras priser är i den nuvarande valutan.",
    "The organization has no default currency yet. An owner or admin must set it in the organization settings first.": "Organisationen har ingen standardvaluta ännu. En ägare eller administratör måste först ange den i organisationens inställningar.",
    "Download a copy of your data first, or choose to delete without a copy.": "Ladda först ner en kopia av dina uppgifter, eller välj att radera utan kopia.",
    "Type the organization's name exactly as shown": "Skriv organisationens namn exakt som det visas",
    "The file is empty.": "Filen är tom.",
    "The file is larger than {} KB.": "Filen är större än {} kB.",
    "The file is not a readable PNG or JPEG image.": "Filen är inte en läsbar PNG- eller JPEG-bild.",
    "The image is larger than {} x {} pixels.": "Bilden är större än {} x {} pixlar.",
    "These are not known: {}. You can use {}.": "De här känns inte igen: {}. Du kan använda {}.",
    "must be an IANA time zone name such as Europe/Stockholm": "måste vara en IANA-tidszon, till exempel Europe/Stockholm",
    "must be a single line": "får bara vara en rad",
    "must be a currency code such as SEK, EUR or NOK": "måste vara en valutakod, till exempel SEK, EUR eller NOK",

    # shared record rules
    "{} not found": "{} hittades inte",
    "{} is inactive": "{} är inaktiv",
    "Customer": "Kunden", "Item": "Artikeln", "Horse": "Hästen", "Supplier": "Leverantören", "Owner": "Ägaren", "Stable": "Stallet",
    "Order": "Ordern", "Appointment": "Bokningen", "Invoice": "Fakturan", "Order line": "Orderraden", "Journal entry": "Journalanteckningen",
    "Draft invoice": "Fakturautkast", "Issued invoice": "Utfärdad faktura",
    "The selected record was not found": "Den valda posten hittades inte",
    "The selected record is inactive": "Den valda posten är inaktiv",
    "This change must say which version it is based on (If-Match: \"<version>\")": "Ändringen måste ange vilken version den bygger på (If-Match: \"<version>\")",
    "Invalid If-Match header": "Ogiltigt If-Match-huvud",
    "Invalid {} header": "Ogiltigt {}-huvud",
    "Multiple organizations: send the {} header": "Flera organisationer: skicka huvudet {}",
    "This record was changed by someone else since you loaded it; reload it and try again": "Posten har ändrats av någon annan sedan du läste in den; läs in den på nytt och försök igen",
    "Cannot sort this list by {}": "Listan kan inte sorteras på {}",
    "The {} step was blocked: {} problem(s) must be fixed first": "Steget {} stoppades: {} problem måste rättas först",
    "Idempotency-Key must be 43 URL-safe base64 characters": "Idempotency-Key måste vara 43 URL-säkra base64-tecken",
    "{} {} jobs are already waiting or running for this organization": "{} {}-jobb väntar eller körs redan för den här organisationen",
    "A month in the future has no figures yet": "En framtida månad har inga siffror ännu",

    # customers, items, suppliers, horses
    "Customer is referenced by other records": "Kunden används av andra poster",
    "Item is referenced by other records": "Artikeln används av andra poster",
    "Supplier is referenced by other records": "Leverantören används av andra poster",
    "Appointment is referenced by other records": "Bokningen används av andra poster",
    "Only a product can track stock": "Bara en vara kan lagerföras",
    "Another item already has this article number": "En annan artikel har redan det artikelnumret",
    "This period overlaps another discount of this item": "Perioden överlappar en annan rabatt på artikeln",
    "ends_on cannot be before starts_on": "slutdatum får inte vara före startdatum",
    "birth_year cannot be in the future": "födelseåret kan inte vara i framtiden",
    "Only PDF, JPEG, PNG and WebP files can be added.": "Bara PDF-, JPEG-, PNG- och WebP-filer kan läggas till.",
    "The file is larger than {} MB.": "Filen är större än {} MB.",
    "The file is not what its type says.": "Filen är inte vad dess typ säger.",
    "A horse can have at most {} documents.": "En häst kan ha högst {} dokument.",
    "This organization has reached the limit for stored documents. Delete some to upload more.": "Organisationen har nått gränsen för sparade dokument. Ta bort några för att ladda upp fler.",

    # journal
    "Choose a member of this organization": "Välj en medlem i organisationen",
    "Choose an order of this organization": "Välj en order i organisationen",
    "Only the author, an admin or an owner may change this entry": "Bara författaren, en administratör eller ägare får ändra anteckningen",
    "Only the author, an admin or an owner may add a correction to this entry": "Bara författaren, en administratör eller ägare får lägga till en rättelse",
    "An entry needs some text or at least one mark before it is finalized": "En anteckning behöver text eller minst en markering innan den kan slutföras",
    "This entry is finalized and can no longer be changed": "Anteckningen är slutförd och kan inte längre ändras",
    "This follow-up is no longer open": "Uppföljningen är inte längre öppen",
    "A draft is edited directly; corrections are added to finalized entries": "Ett utkast ändras direkt; rättelser läggs till på slutförda anteckningar",
    "This entry has as many corrections as the PDF can hold. Add a new journal entry instead.": "Anteckningen har så många rättelser som PDF:en rymmer. Gör en ny journalanteckning i stället.",
    "Only a finalized entry has a PDF": "Bara en slutförd anteckning har en PDF",
    "This entry contains characters the PDF renderer cannot draw correctly, so no PDF was created. This is a limitation of the renderer, not of the entry.": "Anteckningen innehåller tecken som PDF-verktyget inte kan rita rätt, så ingen PDF skapades. Det är en begränsning i verktyget, inte i anteckningen.",
    "Only a finalized entry can be emailed": "Bara en slutförd anteckning kan skickas med e-post",
    "{} has no email address on file. Add one to the customer, then send the entry.": "{} har ingen e-postadress registrerad. Lägg till en på kunden och skicka sedan anteckningen.",
    "The entry's PDF is too large to send by email. Download it and send it another way.": "Anteckningens PDF är för stor för e-post. Ladda ner den och skicka den på annat sätt.",
    "This organization has sent as many emails as are allowed in a day. Try again tomorrow.": "Organisationen har skickat så många mejl som tillåts på en dag. Försök igen i morgon.",
    "This entry was drawn on a horse illustration the PDF cannot draw, so no PDF was created.": "Anteckningen ritades på en hästbild som PDF:en inte kan rita, så ingen PDF skapades.",
    "This entry is larger than the PDF can hold.": "Anteckningen är större än vad PDF:en rymmer.",
    "{} cannot be cleared": "{} kan inte tömmas",
    "at most {} marks per entry": "högst {} markeringar per anteckning",
    "mark ids must be unique within an entry": "markeringarnas id måste vara unika i en anteckning",
    "mark numbers must be unique within an entry": "markeringarnas nummer måste vara unika i en anteckning",
    "the visit time must say its time zone (for example 2026-10-15T14:30:00+02:00)": "besökstiden måste ange tidszon (till exempel 2026-10-15T14:30:00+02:00)",
    "a {} mark has {} point(s)": "en markering av typen {} har {} punkt(er)",
    "coordinates are fractions of the diagram, between 0 and 1": "koordinater är andelar av bilden, mellan 0 och 1",

    # inventory
    "Say why the stock changes (for example: counted, damaged, lost)": "Ange varför lagret ändras (till exempel: inventerat, skadat, förkommet)",
    "This is the quantity on hand already; nothing changes": "Det är redan antalet i lager; ingenting ändras",
    "Item not found": "Artikeln hittades inte",
    "Only {} are still expected on this delivery": "Bara {} väntas fortfarande på den här leveransen",
    "Supplier not found": "Leverantören hittades inte",
    "This supplier is inactive; activate it or choose another": "Leverantören är inaktiv; aktivera den eller välj en annan",
    "This delivery is no longer expected": "Leveransen väntas inte längre",
    "This item does not track stock; turn on stock tracking for the product first": "Artikeln lagerförs inte; slå på lagerföring för varan först",
    "Stock cannot go below zero (on hand: {})": "Lagret kan inte bli negativt (i lager: {})",
    "Only {} on hand to share": "Bara {} i lager att fördela",
    "Only {} of this line was delivered and not yet returned, so no more can go back into stock": "Bara {} på raden har levererats och inte returnerats, så mer kan inte läggas tillbaka i lager",
    "Not an open backorder of this item": "Ingen öppen restorder på den här artikeln",
    "More than this backorder still waits for": "Mer än vad restordern fortfarande väntar på",
    "quantity must be greater than zero": "antalet måste vara större än noll",
    "each backorder may appear only once": "varje restorder får bara förekomma en gång",

    # custom fields
    "A field with this key already exists for this entity type": "Det finns redan ett fält med den nyckeln för den typen",
    "These custom fields were changed at the same time; try again": "De egna fälten ändrades samtidigt; försök igen",
    "Unknown reference source": "Okänd referenskälla",
    "Unknown filter for this source": "Okänt filter för källan",
    "That field does not point at the kind of record this filter expects": "Fältet pekar inte på den sorts post som filtret väntar sig",
    "Unknown entity type": "Okänd typ",
    "At most {} custom fields per kind of record": "Högst {} egna fält per sorts post",
    "Option labels must be unique": "Alternativens namn måste vara unika",
    "Only select fields have options": "Bara vallistor har alternativ",
    "At most {} options per field": "Högst {} alternativ per fält",
    "This field already has an option with that label": "Fältet har redan ett alternativ med det namnet",
    "This field is disabled": "Fältet är avstängt",
    "This field has no choices": "Fältet har inga val",
    "The source of this field is unavailable": "Fältets källa är inte tillgänglig",
    "This record is locked; its custom fields cannot be changed": "Posten är låst; dess egna fält kan inte ändras",
    "Option not found": "Alternativet hittades inte",
    "This option is disabled": "Alternativet är avstängt",
    "Other enabled fields depend on this one; disable them first": "Andra aktiva fält beror på det här; stäng av dem först",
    "The field this one depends on is disabled; enable it first": "Fältet som det här beror på är avstängt; slå på det först",
    "The filter of this field is unavailable": "Fältets filter är inte tillgängligt",
    "Unknown field": "Okänt fält",
    "Set {} first": "Ange {} först",
    "{} is required": "{} är obligatoriskt",
    "This is not one of the choices for the selected {}": "Det här är inget av valen för vald {}",
    "This field depends on another field; send its current value": "Fältet beror på ett annat fält; skicka dess nuvarande värde",
    "depends_on and filter must be given together": "depends_on och filter måste anges tillsammans",
    "may not be null": "får inte vara tomt",
    "reference is required for, and only for, reference fields": "reference krävs för, och bara för, referensfält",
    "options are only for select fields": "alternativ finns bara för vallistor",
    "must be an id": "måste vara ett id",
    "must be text of 1 to {} characters": "måste vara text på 1 till {} tecken",
    "must be a date written YYYY-MM-DD": "måste vara ett datum skrivet ÅÅÅÅ-MM-DD",
    "must be true or false": "måste vara sant eller falskt",
    "must be a real calendar date written YYYY-MM-DD": "måste vara ett riktigt datum skrivet ÅÅÅÅ-MM-DD",

    # orders
    "A {} order cannot be {}": "En order med status {} kan inte {}",
    # States, where a sentence names the state of a record.
    "draft": "utkast", "completed": "klar", "cancelled": "annullerad", "issued": "utfärdad", "requested": "begärd",
    "goods received": "varorna mottagna", "approved": "godkänd", "rejected": "avslagen", "credited": "krediterad",
    # What could not be done: looked up with "be " in front, as in "cannot be {}".
    "be changed": "ändras", "be deleted": "tas bort", "be completed": "klarmarkeras", "be reopened": "öppnas igen",
    "be cancelled": "annulleras", "be issued again": "utfärdas igen", "be cancelled with its booking": "annulleras med bokningen",
    "be deleted with its booking": "tas bort med bokningen", "be updated from its booking": "uppdateras från bokningen",
    "be marked as received": "markeras som mottagen", "be approved": "godkännas", "be rejected": "avslås",
    "be followed up": "följas upp", "be credited": "krediteras",
    "{}; reopen it first": "{}; öppna den igen först",
    "{}; cancel it instead": "{}; annullera den i stället",
    "open": "öppen", "closed": "avslutad",
    "An order without a currency cannot be paid; assign its currency first": "En order utan valuta kan inte betalas; ange dess valuta först",
    "An order can have at most {} lines.": "En order kan ha högst {} rader.",
    "A catalog line stays a catalog line; add an ad-hoc line instead": "En katalograd förblir en katalograd; lägg till en fri rad i stället",
    "An ad-hoc line cannot become a catalog line; add a catalog line instead": "En fri rad kan inte bli en katalograd; lägg till en katalograd i stället",
    "Only a service line has service details": "Bara en tjänsterad har uppgifter om utförandet",
    "A service line keeps its catalog service": "En tjänsterad behåller sin katalogtjänst",
    "This order was paid at the counter and cannot be reopened or cancelled.": "Ordern betalades i kassan och kan inte öppnas igen eller annulleras.",
    "An order needs at least one line to be completed": "En order behöver minst en rad för att bli klar",
    "Must be the organization's default currency ({})": "Måste vara organisationens standardvaluta ({})",
    "Choose a service from the catalog": "Välj en tjänst ur katalogen",
    "A catalog line takes its description, unit, price and VAT from the item; change the discount instead": "En katalograd får beskrivning, enhet, pris och moms från artikeln; ändra rabatten i stället",
    "The line amount is too large": "Radbeloppet är för stort",
    "subject_type and subject_id change together": "subject_type och subject_id ändras tillsammans",
    "a service line needs: {}": "en tjänsterad behöver: {}",
    "only a service line has performed_at, performed_by_user_id and a subject": "bara en tjänsterad har utförandetid, utförare och objekt",
    "without item_id these are required: {}": "utan artikel krävs: {}",
    "This order is on an issued invoice and cannot be {}": "Ordern finns på en utfärdad faktura och kan inte {}",
    "This order is reserved by a draft invoice and cannot be {}; delete the draft invoice first": "Ordern är reserverad av ett fakturautkast och kan inte {}; ta först bort utkastet",

    # invoices, credit notes, payments, returns
    "Nothing to credit: the chosen quantities are worth nothing": "Inget att kreditera: de valda antalen är värda noll",
    "This line is not on the invoice": "Raden finns inte på fakturan",
    "Only {} of this line can still be credited": "Bara {} av raden kan fortfarande krediteras",
    "Only an issued invoice can be credited. A draft is deleted instead.": "Bara en utfärdad faktura kan krediteras. Ett utkast tas bort i stället.",
    "Only an issued invoice can be emailed. Issue the invoice first.": "Bara en utfärdad faktura kan skickas med e-post. Utfärda fakturan först.",
    "The invoice PDF is too large to send by email. Download it and send it another way.": "Fakturans PDF är för stor för e-post. Ladda ner den och skicka den på annat sätt.",
    "This organization has sent as many invoice emails as are allowed in a day. Try again tomorrow.": "Organisationen har skickat så många fakturamejl som tillåts på en dag. Försök igen i morgon.",
    "Enter an email address the invoice can be sent to, like name@example.com.": "Ange en e-postadress att skicka fakturan till, till exempel namn@exempel.se.",
    "Nothing is owed on this invoice, so there is nothing to remind about.": "Inget återstår att betala på fakturan, så det finns inget att påminna om.",
    "The new date to pay by cannot be in the past.": "Det nya sista betalningsdatumet får inte ha passerat.",
    "The fee cannot be higher than {}, the legal maximum for a reminder fee.": "Avgiften får inte vara högre än {}, lagens högsta påminnelseavgift.",
    "A reminder fee needs a new date to pay by.": "En påminnelseavgift kräver ett nytt sista betalningsdatum.",
    "A payment date cannot be in the future": "Betalningsdatumet får inte vara i framtiden",
    "Only {} {} remains to be paid on this invoice": "Bara {} {} återstår att betala på fakturan",
    "Only {} {} in reminder fee is unpaid on this invoice": "Bara {} {} av påminnelseavgiften är obetald på fakturan",
    "A refund date cannot be in the future": "Återbetalningsdatumet får inte vara i framtiden",
    "Only {} {} is to be paid back on this invoice": "Bara {} {} ska betalas tillbaka på fakturan",
    "Only an issued invoice can be paid. Issue the invoice first.": "Bara en utfärdad faktura kan betalas. Utfärda fakturan först.",
    "A reversal cannot itself be reversed.": "En återföring kan inte återföras.",
    "This payment was already reversed.": "Betalningen är redan återförd.",
    "This payment was paid back. Reverse the refund first.": "Betalningen har betalats tillbaka. Återför återbetalningen först.",
    "This invoice has {} lines; the PDF renderer accepts at most {}.": "Fakturan har {} rader; PDF-verktyget klarar högst {}.",
    "This invoice has {} custom-field values; the PDF renderer accepts at most {}.": "Fakturan har {} värden i egna fält; PDF-verktyget klarar högst {}.",
    "This invoice holds {} characters of text; the PDF renderer accepts at most {}.": "Fakturan innehåller {} tecken; PDF-verktyget klarar högst {}.",
    "The rendered PDF would be larger than the service allows.": "PDF:en skulle bli större än tjänsten tillåter.",
    "This invoice contains characters the PDF renderer cannot draw correctly, so no PDF was created. This is a limitation of the renderer, not of the invoice.": "Fakturan innehåller tecken som PDF-verktyget inte kan rita rätt, så ingen PDF skapades. Det är en begränsning i verktyget, inte i fakturan.",
    "Only an issued invoice has a PDF. Issue the invoice first.": "Bara en utfärdad faktura har en PDF. Utfärda fakturan först.",
    "Only an order paid at the counter has a receipt.": "Bara en order som betalats i kassan har ett kvitto.",
    "The receipt PDF is too large to send by email. Download it and send it another way.": "Kvittots PDF är för stor för e-post. Ladda ner den och skicka den på annat sätt.",
    "Enter an email address the receipt can be sent to, like name@example.com.": "Ange en e-postadress att skicka kvittot till, till exempel namn@exempel.se.",
    "Only an issued invoice can have a return.": "Bara en utfärdad faktura kan ha en retur.",
    "A return that is {} cannot be {}.": "En retur med status {} kan inte {}.",
    "Only lines of this return can go back into stock": "Bara rader i den här returen kan läggas tillbaka i lager",
    "Only {} of this line is not credited yet": "Bara {} av raden är inte krediterad ännu",
    "{}: this line has no stock to return": "{}: raden har inget lager att lämna tillbaka",
    "{}: only {} was delivered and not yet returned": "{}: bara {} har levererats och inte returnerats",
    "{}. The draft no longer matches its source orders and cannot be issued; delete it and create a new one": "{}. Utkastet stämmer inte längre med sina order och kan inte utfärdas; ta bort det och skapa ett nytt",
    "Only completed orders can be invoiced": "Bara klara order kan faktureras",
    "An order paid at the counter has a receipt and is never invoiced": "En order som betalats i kassan har ett kvitto och faktureras aldrig",
    "All orders on an invoice must have the same billing customer": "Alla order på en faktura måste ha samma fakturakund",
    "An invoice needs a named customer; the walk-in customer pays at the counter": "En faktura kräver en namngiven kund; kontantkunden betalar i kassan",
    "An order without a currency cannot be invoiced; an owner or admin can assign the organization's currency to earlier orders in the settings": "En order utan valuta kan inte faktureras; en ägare eller administratör kan ange organisationens valuta på tidigare order i inställningarna",
    "All orders on an invoice must be in the same currency": "Alla order på en faktura måste ha samma valuta",
    "An order is already on a draft invoice": "En order finns redan på ett fakturautkast",
    "One or more orders were not found": "En eller flera order hittades inte",
    "The due date cannot be before the invoice date": "Förfallodatumet får inte vara före fakturadatumet",
    "the due date cannot be before the invoice date": "förfallodatumet får inte vara före fakturadatumet",
    "Nothing of this order can be invoiced yet: nothing more has been delivered, or it waits until everything is delivered": "Inget av ordern kan faktureras ännu: inget mer har levererats, eller så väntar den tills allt är levererat",
    "An invoice holds at most {} lines; this one would have {}. Invoice fewer orders at a time.": "En faktura rymmer högst {} rader; den här skulle få {}. Fakturera färre order åt gången.",
    "Order not found": "Ordern hittades inte",
    "Only a completed order that is invoiced can wait for its delivery": "Bara en klar order som faktureras kan vänta på sin leverans",
    "The order is on a draft invoice; delete the draft first": "Ordern finns på ett fakturautkast; ta bort utkastet först",
    "An issued invoice cannot be {}": "En utfärdad faktura kan inte {}",
    "A source order is missing": "En underliggande order saknas",
    "A line of a source order is on this invoice twice": "En orderrad finns två gånger på fakturan",
    "This draft invoice charges more than has been delivered. Delete it and invoice the order again: only what is delivered is invoiced.": "Fakturautkastet tar betalt för mer än vad som levererats. Ta bort det och fakturera ordern igen: bara det levererade faktureras.",
    "An order on this invoice waits until everything is delivered": "En order på fakturan väntar tills allt är levererat",
    "The stored totals do not match the stored lines": "De sparade summorna stämmer inte med de sparade raderna",
    "The stored VAT breakdown does not match the stored lines": "Den sparade momsfördelningen stämmer inte med de sparade raderna",
    "An invoice with 0 % VAT must state why no VAT is charged": "En faktura med 0 % moms måste ange varför ingen moms debiteras",
    "An invoice in {} must state the exchange rate that gives its VAT amount in SEK": "En faktura i {} måste ange växelkursen som ger momsbeloppet i SEK",
    "Not everything on this order has been delivered. Invoice what is delivered now, or wait until everything is delivered?": "Allt på ordern har inte levererats. Fakturera det levererade nu, eller vänta tills allt är levererat?",
    "A source order is no longer completed": "En underliggande order är inte längre klar",
    "A source order was changed": "En underliggande order har ändrats",
    "A source order's customer, currency or date was changed": "Kund, valuta eller datum har ändrats på en underliggande order",
    "A line of a source order was changed": "En orderrad har ändrats",
    "A line's amounts do not match its quantity and price": "En rads belopp stämmer inte med antal och pris",
    "The lines of a source order were changed": "Raderna på en underliggande order har ändrats",
    "An order is already invoiced": "En order är redan fakturerad",
    "This order waits until everything is delivered": "Ordern väntar tills allt är levererat",
    "each order may be listed once": "varje order får bara anges en gång",
    "must be greater than zero": "måste vara större än noll",
    "each invoice line may be listed once": "varje fakturarad får bara anges en gång",

    # booking
    "Choose a customer first: the order is billed to them": "Välj en kund först: ordern faktureras kunden",
    "Choose at least one service first": "Välj minst en tjänst först",
    "The window must be positive and at most 62 days": "Perioden måste vara framåt i tiden och högst 62 dagar",
    "This appointment is done, so it cannot be cancelled or deleted. You can still change its details.": "Bokningen är genomförd, så den kan inte avbokas eller tas bort. Du kan fortfarande ändra uppgifterna.",
    "This appointment is done, so its end cannot be moved to a later time. You can still correct its details.": "Bokningen är genomförd, så sluttiden kan inte flyttas senare. Du kan fortfarande rätta uppgifterna.",
    "A cancelled appointment cannot make an order": "En avbokad bokning kan inte bli en order",
    "Orders are not available": "Order är inte tillgängliga",
    "This appointment already has an order": "Bokningen har redan en order",
    "This appointment has no order (it may have been deleted)": "Bokningen har ingen order (den kan ha tagits bort)",
    "This appointment has a completed order, so it cannot be deleted. Cancel it instead.": "Bokningen har en klar order och kan därför inte tas bort. Avboka den i stället.",
    "'from' and 'to' must include a time zone offset": "'from' och 'to' måste ange tidszon",
    "cancel_order only goes with cancelling an appointment that is booked": "cancel_order kan bara användas när en bokad tid avbokas",
    "must include a time zone offset (for example 2026-10-16T09:00:00+02:00)": "måste ange tidszon (till exempel 2026-10-16T09:00:00+02:00)",
    "ends_at must be after starts_at": "sluttiden måste vara efter starttiden",
    "an appointment can last at most 7 days": "en bokning kan vara högst 7 dagar",
    "the same service is listed twice": "samma tjänst anges två gånger",
    "the same record is listed twice": "samma post anges två gånger",

    # what the request checking itself says
    "Field required": "Fältet är obligatoriskt",
    "Extra inputs are not permitted": "Okända uppgifter tillåts inte",
    "String should have at least {} characters": "Texten måste ha minst {} tecken",
    "String should have at least {} character": "Texten måste ha minst {} tecken",
    "String should have at most {} characters": "Texten får ha högst {} tecken",
    "String should match pattern '{}'": "Texten har fel format",
    "Input should be a valid string": "Ange en text",
    "Input should be a valid integer": "Ange ett heltal",
    "Input should be a valid integer, unable to parse string as an integer": "Ange ett heltal",
    "Input should be a valid number": "Ange ett tal",
    "Input should be a valid decimal": "Ange ett tal",
    "Input should be a valid boolean": "Ange ja eller nej",
    "Input should be a valid boolean, unable to interpret input": "Ange ja eller nej",
    "Input should be a valid UUID, {}": "Ogiltigt id",
    "Input should be a valid date in the format YYYY-MM-DD, {}": "Ange ett datum som ÅÅÅÅ-MM-DD",
    "Input should be a valid date or datetime, {}": "Ange ett giltigt datum",
    "Input should be a valid datetime, {}": "Ange en giltig tidpunkt",
    "Input should be greater than {}": "Värdet måste vara större än {}",
    "Input should be greater than or equal to {}": "Värdet måste vara minst {}",
    "Input should be less than {}": "Värdet måste vara mindre än {}",
    "Input should be less than or equal to {}": "Värdet får vara högst {}",
    "Decimal input should have no more than {} digits in total": "Talet får ha högst {} siffror",
    "Decimal input should have no more than {} decimal places": "Talet får ha högst {} decimaler",
    "Decimal input should have no more than {} digits before the decimal point": "Talet får ha högst {} siffror före decimaltecknet",
    "Decimal input should be an integer, float, string or Decimal object": "Ange ett tal",
    "List should have at least {} item after validation, not {}": "Listan måste ha minst {} rad",
    "List should have at least {} items after validation, not {}": "Listan måste ha minst {} rader",
    "List should have at most {} items after validation, not {}": "Listan får ha högst {} rader",
    "value is not a valid email address: {}": "Ange en giltig e-postadress",
}

# Sentences the system writes into records that are never changed afterwards (stock movements, return logs, history). They are
# stored in English and put in the organization's language when read. Only these, and only whole: translate() must not be used
# on a stored note, which may hold a person's own words.
_RECORDED = [
    (re.compile(english, re.DOTALL), swedish)
    for english, swedish in (
        (r"Order reopened", "Ordern öppnades igen"),
        (r"Order cancelled", "Ordern annullerades"),
        (r"Backorder fulfilled", "Restorder levererad"),
        (r"Credit note ([^\s:]+)(: .*)?", r"Kreditfaktura \1\2"),
        (r"Return: (.*)", r"Retur: \1"),
        (r"Follow up on (\S+) \(was (\S+)\)", r"Följ upp \1 (tidigare \2)"),
        (r"Return opened: (.*)", r"Retur öppnad: \1"),
        (r"Goods received", "Varorna mottagna"),
        (r"Goods received and returned to stock", "Varorna mottagna och återlagda i lager"),
        (r"Return approved: to be credited", "Returen godkänd: ska krediteras"),
        (r"Return rejected: (.*)", r"Retur avvisad: \1"),
    )
]


def translate_recorded(text: str, language: str) -> str:
    """A stored system sentence in `language`; anything else is returned as it is."""
    if language == "sv":
        for pattern, swedish in _RECORDED:
            found = pattern.fullmatch(text)
            if found:
                return found.expand(swedish)
    return text


# A sentence with values, as a pattern. The most specific (longest) first, so that a general one never takes its place.
_TEMPLATES = [
    (re.compile("^" + "(.+?)".join(re.escape(part) for part in english.split("{}")) + "$", re.DOTALL), english.split("{}"), swedish)
    for english, swedish in sorted(SV.items(), key=lambda pair: len(pair[0]), reverse=True)
    if "{}" in english
]


def _value(value: str, before: str) -> str:
    """A value that is itself our words ("completed", "Customer") is translated too."""
    if before.endswith("be "):  # "cannot be {}" takes a verb: "completed" is "klarmarkeras" there, not "klar"
        verb = translate(f"be {value}", "sv")
        if verb != f"be {value}":
            return verb
    return translate(value, "sv")


def preferred_language(accept_language: str | None) -> str:
    """Swedish when the browser's first choice is Swedish, else English."""
    return "sv" if (accept_language or "").strip().lower().startswith("sv") else "en"


def translate(text: str, language: str) -> str:
    """`text` in `language`. A sentence with no Swedish is returned as it is."""
    if language != "sv":
        return text
    if text in SV:
        return SV[text]
    for pattern, parts, swedish in _TEMPLATES:
        found = pattern.match(text)
        if found:
            values = [_value(value, before) for value, before in zip(found.groups(), parts)]
            return swedish.format(*values[: swedish.count("{}")])
    return text
