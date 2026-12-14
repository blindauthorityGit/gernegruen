import {defineQuery} from "next-sanity";

export const BUSINESS_SETTINGS_QUERY = defineQuery(/* groq */ `
  *[_id == "businessSettings" && _type == "businessSettings"][0] {
    businessName, street, postalCode, city, legalName,
    authorizedRepresentatives[] {_key, fullName, role}, representationNote,
    registerCourt, registerNumber, personallyLiablePartner,
    partnerRegisterCourt, partnerRegisterNumber,
    vatId, organicCertification, organicControlBody,
    phone, email, instagramHandle, legalSeo,
    coordinates {latitude, longitude},
    openingHours[] | order(dayOfWeek asc) {_key, dayOfWeek, day, shortDay, isClosed, opens, closes},
    exceptions[] {_key, date, endDate, label, isClosed, opens, closes},
    siteNotice {isEnabled, title, body, showFrom, showThrough, buttonLabel, buttonHref}
  }
`);
