# Editable page wording

The wording of the main public pages is not fixed in the code. Staff edit it in the dashboard under
**Settings > Site content > Pages**, with one section per page:

| Section | Covers |
|---|---|
| Opportunity lists | Main list, market (country) pages, the second list and the archive: titles, banners, filter labels, the type choices, empty states, pagination, breadcrumbs |
| Opportunity page | The page of one opportunity: labels, fallbacks, enquiry box, side box, not-found message |
| Sell with us page and form | Titles, banner, privacy sentence, form headings, every field label and hint, the choice lists, the submit button |
| Contact page | Titles, banner, form labels, consent and privacy sentences, send button, side box |
| Registration and password pages | Buyer registration, forgot password, new password and change password pages, the investment focus choices, and the side panel and small print around them (the side panel and small print also appear on the staff sign-in pages) |
| Buyer area: sign-in and workspace | The buyer sign-in page, and the menus, headings, labels and buttons of the workspace buyers see after signing in |

- Every field starts with the built-in wording, so a new site looks the same until someone edits it. Leave a field empty to go back to the built-in wording; resetting a section restores all of it.
- `{country}` in the market page fields is replaced by the name of the market.
- Choice lists are one choice per line as `VALUE | Label`. On the **sell form** the VALUE is fixed (the server accepts only those values): rename the label, reorder the lines, or delete a line to hide a choice. In the **list filter** the types can be anything in lower-case letters, numbers and hyphens, so staff can add their own types.
- The declarations people agree to on the sell form (privacy acknowledgement, accuracy declaration, marketing consent) are legal text with a recorded version, so they are edited in Seller settings, not here.
- Page addresses are edited separately, under Page addresses (see `CUSTOM_ROUTES.md`).

## For developers

Each page's wording is a list of `[key, dashboard label, built-in text]` in `src/site-content/wording-*.ts`. The page reads it with
`const w = wordingFor<Key>(DEFS, c.get('content').<page>Page)` and then `w('key')`. To make another piece of text editable, add a line to the list and use `w('key')` where the text was.
`test/unit/page-wording-security-invariants.test.ts` fails if a page file still contains the text of one of its wording keys or never uses a key.

In the registration and password pages, wrap words in `*asterisks*` in a side panel headline to emphasise them.

Not yet editable: short messages shown by the buyer pages while they work (for example "Saving…", "Profile saved.", "Loading…" replacements and error texts), the staff sign-in and staff dashboard pages, the seller portal, the emails and the server validation messages.
