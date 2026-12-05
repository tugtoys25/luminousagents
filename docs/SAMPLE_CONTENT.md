# Sample content

A new site starts with generic sample content so an owner can see where everything goes and then replace it.
Nothing in the defaults names a real person, mailbox, telephone number or company.

| What | Sample value | Where to change it |
|---|---|---|
| Profile name, title, bio, photo | "Sample Name", "Chairman (sample profile)", sample text, `/static/img/sample-profile.svg` | Dashboard > Settings (Chairman profile) |
| Telephone, email, WhatsApp | `+1 (555) 010-0100` / `-0101`, `info@example.com`, `chairman@example.com` | Dashboard > Settings (Contact) |
| Statistics, services, offices, markets, FAQs | Lines starting "Sample" | Dashboard > Site content |
| Services and About pages | "Sample text: ..." | Dashboard > Pages (publish a page with the same slug) or Site content |
| Site name, NDA template name | "Sample Brokerage", "Sample NDA Acknowledgement" | Dashboard > Settings, Dashboard > NDA templates |
| Opportunities | Ten listings titled "Sample listing 01" to "Sample listing 10" | Dashboard > Opportunities |

Sample listings are private drafts (`public_visibility = 0`, pending review). Visitors never see them until someone edits
and publishes one. They are seeded with fixed ids and `INSERT OR IGNORE`, so running the migration again never overwrites an edit.

## What is deliberately unchanged

- Internal identifiers that people never see: cookie names, local storage keys, CSS class names, Cloudflare resource names
  (`mayfair-platform` in `wrangler.jsonc`) and the `/healthz` service name. Renaming them would sign people out or orphan resources.
- The product name in code that is not editable (page titles, emails, legal text) and the industry vocabulary (casino and casino-hotel listing types).
- `docs/history/` and `legacy-source/`, which record the original project.
- `scripts/generated/legacy-opportunities.sql`: the 198 original listings, kept only as a test and reconciliation fixture. No migration runs it.
