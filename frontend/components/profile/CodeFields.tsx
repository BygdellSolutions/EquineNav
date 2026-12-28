"use client";

import { EntityPicker, type PickerEntity } from "@/components/ui/EntityPicker";
import type { FieldProps } from "@/components/ui/Field";

// ISO 3166-1 alpha-2, plus XK (Kosovo). The names come from the platform.
const CODES = (
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO " +
  "FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE " +
  "JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO " +
  "MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW " +
  "PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM " +
  "TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW"
).split(" ");

const names = new Intl.DisplayNames(["en"], { type: "region" });
const entity = (code: string): PickerEntity => ({ id: code, label: CODES.includes(code) ? `${code} - ${names.of(code)}` : code });
const COUNTRIES = CODES.map(entity).sort((a, b) => a.label.slice(5).localeCompare(b.label.slice(5), "en"));

/** An exact code comes first ("se" is Sweden, not Seychelles), then everything whose code or name contains the text. */
function matching(entities: PickerEntity[], query: string): PickerEntity[] {
  const term = query.toLowerCase();
  const found = entities.filter((entity) => entity.label.toLowerCase().includes(term));
  return found.sort((a, b) => Number(b.id.toLowerCase() === term) - Number(a.id.toLowerCase() === term));
}

export const matchingCountries = (query: string) => matching(COUNTRIES, query);

const search = async (query: string) => ({ ok: true as const, status: 200, data: matchingCountries(query) });

export function CountryField({ value, onChange, ...field }: FieldProps & { value: string; onChange: (code: string) => void }) {
  return <EntityPicker {...field} value={value ? entity(value) : null} onChange={(country) => onChange(country?.id ?? "")} search={search} clearable />;
}

// The same ISO 4217 list the backend accepts (a test keeps them equal).
export const CURRENCIES = (
  "AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY " +
  "COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR " +
  "ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK " +
  "MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF " +
  "SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU " +
  "UZS VES VND VUV WST XAF XCD XCG XOF XPF YER ZAR ZMW ZWG "
).trim().split(" ");

const currencyNames = new Intl.DisplayNames(["en"], { type: "currency" });
const currency = (code: string): PickerEntity => ({ id: code, label: CURRENCIES.includes(code) ? `${code} - ${currencyNames.of(code)}` : code });
const MONEY = CURRENCIES.map(currency);

export const matchingCurrencies = (query: string) => matching(MONEY, query);
const searchCurrencies = async (query: string) => ({ ok: true as const, status: 200, data: matchingCurrencies(query) });

/** No "Clear": an organization that has a currency keeps one. */
export function CurrencyField({ value, onChange, ...field }: FieldProps & { value: string; onChange: (code: string) => void }) {
  return <EntityPicker {...field} value={value ? currency(value) : null} onChange={(chosen) => onChange(chosen?.id ?? "")} search={searchCurrencies} />;
}
