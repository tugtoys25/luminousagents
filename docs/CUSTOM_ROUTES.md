# Editable page addresses and your own pages

Nothing about where a page lives is fixed in the code. Staff can change it from the dashboard, so a site for
another niche (for example yachts) can use its own URLs.

## Built-in pages: Settings > Site content > Page addresses (URLs)

Each built-in page has an address staff can change: the opportunity list, the second list, the archive, the
opportunity page prefix, the sell page, contact, services, about and FAQ.

- Use lower-case letters, numbers and hyphens with `/` between parts, up to 4 parts (`/yachts-for-sale`, `/sell/your-yacht`).
- Leave a field empty to keep the built-in address. Resetting the collection restores every built-in address.
- Pages below a moved page move with it: `/casinos-for-sale/spain` becomes `/yachts-for-sale/spain`, and `/opportunities/<name>` becomes `/<prefix>/<name>`.
- The old address redirects (301) to the new one, query string included, so bookmarks, search results and links in staff-written text keep working.
- Links in the menus, footer, hero, not-found page and services follow the change automatically. Canonical URLs, breadcrumbs, structured data and the sitemap use the new address.
- Two pages can swap addresses. Addresses cannot be used twice or overlap, and cannot start with a platform address (`/dashboard`, `/api`, `/static`, `/media`, `/account`, `/legal`, `/pages`, `/forms`, `/register`, ...). The dashboard says why when a set is refused.
- A saved change shows at once on the instance that took the save and within 5 seconds elsewhere. Public pages are cached by the CDN for up to 60 seconds.

How it works: `src/web/route-rewrite.ts` rewrites the request to the built-in address before routing, so every handler is unchanged. The rules are pure functions in `src/site-content/routes.ts`.

## Your own pages: Dashboard > Pages

A page can have an **Own web address** (for example `/guides/how-to-buy`, `/sell-a-yacht-guide`). Leave it empty for the usual `/pages/<slug>` address.

- Only published pages are served; drafts and archived pages return the normal not-found page.
- A page with an own address redirects its `/pages/<slug>` address to it.
- The address cannot be a platform address, a built-in page address (moved or not) or another page's address.
- Built-in pages keep their address; change it under Page addresses above.
- Own pages appear in the sitemap at their address.

## What is not editable yet

Account and portal addresses (`/register`, `/account`, `/dashboard`, `/api`), the `/legal/` prefix and the `/media/` prefix are fixed because sign-in, cookies and security rules depend on them.

The wording on the pages is edited separately; see `PAGE_WORDING.md`.
