import type { CollectionDef } from './types';
import { BUYER_AREA_WORDING } from './wording-buyer';
import { CONTACT_WORDING } from './wording-contact';
import { DETAIL_WORDING } from './wording-detail';
import { LISTINGS_WORDING } from './wording-lists';
import { PORTAL_WORDING } from './wording-portal';
import { SELL_WORDING } from './wording-sell';
import { wordingCollection } from './wording';

const HELP = 'Leave a field empty to use the built-in wording. ';

export const PAGE_COLLECTIONS: CollectionDef[] = [
  wordingCollection('listings_page', 'Opportunity lists: main list, market pages, second list, archive', `${HELP}Wording of the lists of opportunities.`, LISTINGS_WORDING),
  wordingCollection('detail_page', 'Opportunity page', `${HELP}Wording of the page of a single opportunity.`, DETAIL_WORDING),
  wordingCollection('sell_page', 'Sell with us page and form', `${HELP}Wording of the page where owners submit an opportunity. The wording of the declarations people agree to is set in Seller settings, not here.`, SELL_WORDING),
  wordingCollection('portal_pages', 'Registration and password pages', `${HELP}Wording of the buyer registration, forgot-password, new-password and change-password pages and the side panel around them. The side panel and small print also appear on the staff sign-in pages.`, PORTAL_WORDING),
  wordingCollection('buyer_area', 'Buyer area: sign-in and workspace', `${HELP}Wording of the buyer sign-in page and of the workspace buyers see after signing in. Messages that appear while the page is working (for example "Saving…") are not covered yet.`, BUYER_AREA_WORDING),
  wordingCollection('contact_page', 'Contact page', `${HELP}Wording of the contact page and its form.`, CONTACT_WORDING),
];
