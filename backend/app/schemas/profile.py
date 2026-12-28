"""Optional address and business identifiers, shared by the Organization and Customer schemas.

Everything is optional free text. Blank input means "not set" (stored as NULL) so the
database never holds the two different "empty"s. A country code is only checked for SHAPE (two
capital letters); a currency code must be one in use in ISO 4217, because amounts are stored in it
for good. Input is upper-cased first so `se` is accepted as `SE`. There is deliberately no check of
what a registration or VAT number looks like: that is jurisdiction policy, not a platform rule.
"""

from typing import Annotated

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, StringConstraints


def _blank_to_none(value):
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _code(value):
    value = _blank_to_none(value)
    return value.upper() if isinstance(value, str) else value


def optional_text(max_length: int):
    return Annotated[
        Annotated[str, StringConstraints(max_length=max_length)] | None,
        BeforeValidator(_blank_to_none),
    ]


AddressLine = optional_text(255)
PostalCode = optional_text(32)
City = optional_text(128)
RegistrationNumber = optional_text(64)
VatNumber = optional_text(64)
CountryCode = Annotated[
    Annotated[str, StringConstraints(pattern=r"^[A-Z]{2}$")] | None, BeforeValidator(_code)
]
# ISO 4217 currencies in use (no funds, metals or test codes).
ISO_CURRENCIES = frozenset("""
AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY
COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR
ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK
MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF
SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU
UZS VES VND VUV WST XAF XCD XCG XOF XPF YER ZAR ZMW ZWG
""".split())


def _known_currency(value: str) -> str:
    if value not in ISO_CURRENCIES:
        raise ValueError("must be a currency code such as SEK, EUR or NOK")
    return value


# Required wherever it is used (never blank).
CurrencyCode = Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}$"), BeforeValidator(_code), AfterValidator(_known_currency)]


class ProfileIn(BaseModel):
    """The profile fields of a create or partial-update body."""

    model_config = ConfigDict(extra="forbid")

    address_line1: AddressLine = None
    address_line2: AddressLine = None
    postal_code: PostalCode = None
    city: City = None
    country_code: CountryCode = None
    registration_number: RegistrationNumber = None
    vat_number: VatNumber = None


class ProfileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    address_line1: str | None
    address_line2: str | None
    postal_code: str | None
    city: str | None
    country_code: str | None
    registration_number: str | None
    vat_number: str | None
