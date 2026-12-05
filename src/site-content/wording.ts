/**
 * Page wording that staff can edit. Each page has one collection ("Pages" tab in the dashboard). A field
 * left empty falls back to the built-in text, so a new site looks the same until someone edits it.
 */
import type { CollectionDef, Row } from './types';

/** One editable piece of wording: [key, label shown in the dashboard, built-in text, kind]. */
export type Wording = readonly [key: string, label: string, text: string, kind?: 'text' | 'textarea'];

/** A list of choices as [stored value, label]. Staff can rename, reorder and hide them. */
export type OptionList = ReadonlyArray<readonly [value: string, label: string]>;

const maxFor = (text: string): number => Math.min(2000, Math.max(300, text.length * 3));

export function wordingCollection(key: string, label: string, help: string, defs: readonly Wording[]): CollectionDef {
  return {
    key,
    label,
    group: 'Pages',
    kind: 'singleton',
    help,
    fields: defs.map(([name, fieldLabel, text, kind]) => ({ name, label: fieldLabel, type: kind ?? 'text', max: maxFor(text) })),
    defaults: [Object.fromEntries(defs.map(([name, , text]) => [name, text]))],
  };
}

/** Reads the wording of one page. {name} placeholders in the text are filled from vars (for example the market name). */
export function wordingFor<K extends string>(defs: readonly Wording[], row: Row): (key: K, vars?: Record<string, string>) => string {
  const builtIn = new Map(defs.map(([key, , text]) => [key, text] as const));
  return (key, vars) => {
    const stored = row[key];
    let out = typeof stored === 'string' && stored.trim() !== '' ? stored : (builtIn.get(key) ?? '');
    if (vars) for (const [name, value] of Object.entries(vars)) out = out.split(`{${name}}`).join(value);
    return out;
  };
}

export const optionsToText = (list: OptionList): string => list.map(([value, label]) => `${value} | ${label}`).join('\n');

/**
 * Reads "VALUE | Label" lines into choices, in the order given. A choice that repeats or has no label is skipped.
 * With allowNew false only values from the built-in list are accepted, because the server accepts only those.
 * An empty result falls back to the built-in list.
 */
export function parseOptions(text: string, builtIn: OptionList, allowNew = false): Array<[string, string]> {
  const allowed = new Set(builtIn.map(([value]) => value));
  const seen = new Set<string>();
  const out: Array<[string, string]> = [];
  for (const line of text.split(/\r?\n/)) {
    const [rawValue = '', ...rest] = line.split('|');
    const value = rawValue.trim();
    const label = rest.join('|').trim();
    const valid = allowNew ? /^[a-z0-9-]{1,40}$/.test(value) : allowed.has(value);
    if (!value || !label || !valid || seen.has(value)) continue;
    seen.add(value);
    out.push([value, label]);
  }
  return out.length > 0 ? out : builtIn.map(([value, label]) => [value, label]);
}
