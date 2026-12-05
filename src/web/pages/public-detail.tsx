import { Hono } from 'hono';
import { serializeOpportunity } from '../../domain/opportunities/serialize';
import { BaseLayout } from '../layouts/base';
import { findPublicListing } from '../public-listings-repo';
import { webPageLd } from '../seo';
import type { PublicApp } from './public-shared';
import { SITE_URL } from './public-shared';
import { routeHref } from '../../site-content/routes';
import { BRAND } from '../../brand/defaults';
import { wordingFor } from '../../site-content/wording';
import { DETAIL_WORDING, type DetailKey } from '../../site-content/wording-detail';

const publicPages = new Hono<PublicApp>();

publicPages.get('/opportunities/:slug', async (c) => {
  const w = wordingFor<DetailKey>(DETAIL_WORDING, c.get('content').detailPage);
  const slug = c.req.param('slug').slice(0, 110);
  const row = await findPublicListing(c.env.DB, slug);
  if (!row)
    return c.html(
      <BaseLayout
        siteUrl={c.env.PUBLIC_BASE_URL || SITE_URL}
        contact={c.get('contact')}
        content={c.get('content')}
        title={`${w('notFoundMetaTitle')} | ${BRAND.name}`}
        description={w('notFoundMetaDescription')}
      >
        <section class="section">
          <div class="container empty-state">
            <h1>{w('notFoundHeading')}</h1>
            <p>{w('notFoundBody')}</p>
            <a class="button button-dark" href={routeHref(c.get('content').routes, 'listings')}>{w('notFoundButton')}</a>
          </div>
        </section>
      </BaseLayout>,
      404,
    );
  const item = serializeOpportunity(row, 0);
  return c.html(
    <BaseLayout
      siteUrl={c.env.PUBLIC_BASE_URL || SITE_URL}
      contact={c.get('contact')}
      content={c.get('content')}
      title={`${item.seoTitle} | Luminous Agents`}
      description={item.seoDescription}
      image={item.coverMediaPath}
      imageAlt={item.coverMediaAlt}
      canonicalPath={routeHref(c.get('content').routes, 'detail', `/${encodeURIComponent(item.slug)}`)}
      crumbs={[{ name: 'Opportunities', path: routeHref(c.get('content').routes, 'listings') }, { name: item.title }]}
      jsonLd={[
        webPageLd(
          (c.env.PUBLIC_BASE_URL || SITE_URL).replace(/\/$/, ''),
          routeHref(c.get('content').routes, 'detail', `/${encodeURIComponent(item.slug)}`),
          item.title,
          item.seoDescription,
        ),
      ]}
    >
      <section class="page-hero">
        <div class="container">
          <a class="back-link" href={routeHref(c.get('content').routes, 'listings')}>{w('backLink')}</a>
          {item.coverMediaPath && (
            <img
              class="detail-cover"
              src={item.coverMediaPath}
              alt={item.coverMediaAlt}
              loading="eager"
              decoding="async"
              {...{ fetchpriority: 'high' }}
            />
          )}
          <div class="detail-meta">
            <span class="card-type">
              {item.type === 'casino-hotel' ? w('badgeCasinoHotel') : item.type.toUpperCase()}
            </span>
            <span>{item.country ?? w('marketFallback')}</span>
          </div>
          <h1>{item.title}</h1>
          <div class="card-labels">
            {item.labels.map((label) => (
              <span>{label}</span>
            ))}
          </div>
          <p>{item.summary || w('summaryFallback')}</p>
        </div>
      </section>
      <section class="section">
        <div class="container detail-layout">
          <div class="detail-main">
            <span class="eyebrow">{w('overviewEyebrow')}</span>
            <h2>{w('overviewHeading')}</h2>
            <p>
              {item.summary ||
                w('overviewFallback')}
            </p>
            {item.points.length > 0 && (
              <>
                <h3>{w('keyInfoHeading')}</h3>
                <ul class="feature-list">
                  {item.points.map((point) => (
                    <li>{point}</li>
                  ))}
                </ul>
              </>
            )}
            <p class="confidentiality-note">{w('confidentialityNote')}</p>
          </div>
          <aside class="detail-sidebar">
            <span class="eyebrow">{w('enquiriesEyebrow')}</span>
            <h2>{w('enquiriesHeading')}</h2>
            <p>{w('enquiriesBody')}</p>
            <a
              class="button button-primary button-full"
              href={`${routeHref(c.get('content').routes, 'contact')}?opportunity=${encodeURIComponent(item.slug)}`}
            >{w('enquireButton')}</a>
            <a
              class="button button-dark button-full"
              href={`/account?opportunity=${encodeURIComponent(item.slug)}`}
            >{w('accessButton')}</a>
            <div class="sidebar-rule" />
            <span class="sidebar-label">{w('priceLabel')}</span>
            <strong class="price-value">{item.price ?? w('priceFallback')}</strong>
            <span class="sidebar-label">{w('marketLabel')}</span>
            <strong>{item.country ?? w('sideMarketFallback')}</strong>
          </aside>
        </div>
      </section>
    </BaseLayout>,
  );
});


export default publicPages;
