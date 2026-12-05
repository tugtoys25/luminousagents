import type { CollectionDef } from './types';
import { CONTACT_WORDING } from './wording-contact';
import { DETAIL_WORDING } from './wording-detail';
import { LISTINGS_WORDING } from './wording-lists';
import { SELL_WORDING } from './wording-sell';
import { wordingCollection } from './wording';

const HELP = 'Leave a field empty to use the built-in wording. ';

export const PAGE_COLLECTIONS: CollectionDef[] = [
  wordingCollection('listings_page', 'Opportunity lists: main list, market pages, second list, archive', `${HELP}Wording of the lists of opportunities.`, LISTINGS_WORDING),
  wordingCollection('detail_page', 'Opportunity page', `${HELP}Wording of the page of a single opportunity.`, DETAIL_WORDING),
  wordingCollection('sell_page', 'Sell with us page and form', `${HELP}Wording of the page where owners submit an opportunity. The wording of the declarations people agree to is set in Seller settings, not here.`, SELL_WORDING),
  wordingCollection('contact_page', 'Contact page', `${HELP}Wording of the contact page and its form.`, CONTACT_WORDING),
];
