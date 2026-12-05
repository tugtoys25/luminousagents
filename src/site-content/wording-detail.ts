import type { Wording } from './wording';

export const DETAIL_WORDING = [
  ['notFoundMetaTitle', 'Opportunity not found: browser title', 'Opportunity not found'],
  ['notFoundMetaDescription', 'Opportunity not found: search engine description', 'This opportunity may no longer be available.'],
  ['notFoundHeading', 'Opportunity not found: heading', 'Opportunity not found'],
  ['notFoundBody', 'Opportunity not found: text', 'This listing may have been withdrawn or is no longer available publicly.'],
  ['notFoundButton', 'Opportunity not found: button', 'Back to opportunities'],
  ['backLink', 'Link back to the list', '← All opportunities'],
  ['badgeCasinoHotel', 'Type badge for the combined casino and hotel type', 'CASINO & HOTEL'],
  ['marketFallback', 'Market shown when none is set (top)', 'International market'],
  ['summaryFallback', 'Summary shown when none is set', 'Further information is available to qualified parties.'],
  ['overviewEyebrow', 'Overview: small label', 'OVERVIEW'],
  ['overviewHeading', 'Overview: heading', 'About this opportunity'],
  ['overviewFallback', 'Overview text shown when no summary is set', 'This opportunity is being presented for consideration by qualified buyers. Additional information may be available following an initial conversation and appropriate confidentiality arrangements.', 'textarea'],
  ['keyInfoHeading', 'Key information: heading', 'Key information'],
  ['confidentialityNote', 'Confidentiality note', 'Detailed location, ownership and supporting documents are not displayed publicly. Information is subject to verification and appropriate disclosure.', 'textarea'],
  ['enquiriesEyebrow', 'Enquiry box: small label', 'ENQUIRIES'],
  ['enquiriesHeading', 'Enquiry box: heading', 'Interested in learning more?'],
  ['enquiriesBody', 'Enquiry box: text', 'Tell us about your interest and our team will review your enquiry.'],
  ['enquireButton', 'Enquiry box: enquire button', 'Enquire about this listing'],
  ['accessButton', 'Enquiry box: request access button', 'Request confidential access'],
  ['priceLabel', 'Side box: price label', 'INDICATIVE PRICE'],
  ['priceFallback', 'Side box: price shown when none is set', 'Price on request'],
  ['marketLabel', 'Side box: market label', 'MARKET'],
  ['sideMarketFallback', 'Side box: market shown when none is set', 'International'],
] as const satisfies readonly Wording[];

export type DetailKey = (typeof DETAIL_WORDING)[number][0];
