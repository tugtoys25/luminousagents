import type { CollectionDef, FieldDef } from './types';
import { DEFAULT_ROUTES, ROUTE_DEFS } from './routes';

const FIELDS: FieldDef[] = ROUTE_DEFS.map((d) => ({
  name: d.key,
  label: d.label,
  type: 'text' as const,
  max: 100,
  placeholder: d.defaultPath,
  help: `${d.help ? `${d.help} ` : ''}Built-in address: ${d.defaultPath}. Leave empty to use it.`.trim(),
}));

export const ROUTE_COLLECTIONS: CollectionDef[] = [
  { key: 'routes', label: 'Page addresses (URLs)', group: 'Navigation', kind: 'singleton', fields: FIELDS,
    help: 'Change the web address of the built-in pages, for example /yachts-for-sale instead of /casinos-for-sale. The old address redirects to the new one, so existing links and bookmarks keep working. Add your own pages at any address under Pages.',
    defaults: [{ ...DEFAULT_ROUTES }] },
];
