import { BRAND } from '../../brand/defaults';
import type { Env } from '../../env';
import { loadSiteContent } from '../../site-content/load';
import { normalizePath, routeHref } from '../../site-content/routes';
import { text } from '../components/escape';
import { BaseLayout } from '../layouts/base';
import { findPublishedPageByPath } from '../public-listings-repo';
import { loadContact } from '../site-settings';
import { SITE_URL } from './public-shared';

export interface PageView {
  title: string;
  description: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
}

/** Renders a staff-managed page in the site layout (header, footer, theme and wording are all staff-managed). */
export async function renderManagedPage(env: Env, request: Request, page: PageView, canonicalPath: string): Promise<Response> {
  const [contact, content] = await Promise.all([loadContact(env), loadSiteContent(env)]);
  const paragraphs = page.body
    .split(/\r?\n\s*\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  const view = (
    <BaseLayout
      siteUrl={env.PUBLIC_BASE_URL || SITE_URL}
      contact={contact}
      content={content}
      title={`${page.seoTitle || page.title} | ${BRAND.name}`}
      description={page.seoDescription || page.description || page.title}
      canonicalPath={canonicalPath}
    >
      <section class="page-hero">
        <div class="container">
          <span class="eyebrow">{BRAND.nameUpper}</span>
          <h1>{page.title}</h1>
          {page.description && <p>{page.description}</p>}
        </div>
      </section>
      <section class="section">
        <div class="container content-narrow">
          {paragraphs.map((part) => (
            <p style="white-space:pre-line">{part}</p>
          ))}
          <a class="button button-dark" href={routeHref(content.routes, 'contact')}>
            {text(content.copy, 'calloutButton')}
          </a>
        </div>
      </section>
    </BaseLayout>
  );
  const html = await view.toString();
  return new Response(request.method === 'HEAD' ? null : html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=UTF-8' },
  });
}

/**
 * A page that staff published at its own web address (Dashboard > Pages > Own web address), for example
 * /guides/how-to-buy. Returns null when the address belongs to no page, so the normal "not found" page applies.
 */
export async function customPageResponse(env: Env, request: Request): Promise<Response | null> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const path = normalizePath(new URL(request.url).pathname);
  if (!path) return null;
  let page: Awaited<ReturnType<typeof findPublishedPageByPath>> = null;
  try {
    page = await findPublishedPageByPath(env.DB, path);
  } catch {
    return null; // the column is added by migration 0047; until it is applied there are no such pages
  }
  return page ? renderManagedPage(env, request, page, path) : null;
}
