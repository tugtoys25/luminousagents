import { Hono } from 'hono';
import { serializeOpportunity } from '../../domain/opportunities/serialize';
import { BaseLayout } from '../layouts/base';
import { OpportunityCard } from '../components/opportunity-card';
import { archivedListings, casinoHotelListings, listingsByCountry, searchCatalogue } from '../public-listings-repo';
import { itemListLd, webPageLd } from '../seo';
import type { PublicApp } from './public-shared';
import { SITE_URL } from './public-shared';
import { routeHref } from '../../site-content/routes';
import { BRAND } from '../../brand/defaults';
import { parseOptions, wordingFor } from '../../site-content/wording';
import { LISTINGS_TYPE_OPTIONS, LISTINGS_WORDING, type ListingsKey } from '../../site-content/wording-lists';

const publicPages = new Hono<PublicApp>();

publicPages.get('/casinos-for-sale', async (c) => {
  const w = wordingFor<ListingsKey>(LISTINGS_WORDING, c.get('content').listingsPage);
  const country = (c.req.query('country') ?? '').trim().slice(0, 80);
  const type = (c.req.query('type') ?? '').trim().slice(0, 40);
  const query = (c.req.query('q') ?? '').trim().slice(0, 100);
  const sortParam = c.req.query('sort') ?? '';
  const sort = sortParam === 'title' || sortParam === 'country' ? sortParam : 'newest';
  const page = Math.max(1, Math.min(1000, Number.parseInt(c.req.query('page') ?? '1', 10) || 1));
  try {
    const { total, rows, countries } = await searchCatalogue(c.env.DB, { country, type, query, sort, page });
    const opportunities = rows.map((row) => serializeOpportunity(row, 0));
    return c.html(
      <BaseLayout
        siteUrl={c.env.PUBLIC_BASE_URL || SITE_URL}
        contact={c.get('contact')}
        content={c.get('content')}
        title={`${w('metaTitle')} | ${BRAND.name}`}
        description={w('metaDescription')}
        canonicalPath={routeHref(c.get('content').routes, 'listings')}
        jsonLd={[
          webPageLd(
            (c.env.PUBLIC_BASE_URL || SITE_URL).replace(/\/$/, ''),
            routeHref(c.get('content').routes, 'listings'),
            w('metaTitle'),
            w('metaDescription'),
            'CollectionPage',
          ),
          itemListLd(
            (c.env.PUBLIC_BASE_URL || SITE_URL).replace(/\/$/, ''),
            w('listSchemaName'),
            opportunities,
          ),
        ]}
      >
        <section class="page-hero">
          <div class="container">
            <span class="eyebrow">{w('heroEyebrow')}</span>
            <h1>{w('heroHeading')}</h1>
            <p>{w('heroIntro')}</p>
          </div>
        </section>
        <section class="section">
          <div class="container directory-layout">
            <aside class="filters">
              <h2>{w('filtersHeading')}</h2>
              <form method="get" action={routeHref(c.get('content').routes, 'listings')}>
                <label for="q">{w('keywordLabel')}</label>
                <input
                  id="q"
                  name="q"
                  type="search"
                  maxLength={100}
                  placeholder={w('keywordPlaceholder')}
                  value={query}
                />
                <label for="country">{w('marketLabel')}</label>
                <select id="country" name="country">
                  <option value="">{w('allMarkets')}</option>
                  {countries.map((item) => (
                    <option value={item.country} selected={item.country === country}>
                      {item.country}
                    </option>
                  ))}
                </select>
                <label for="type">{w('typeLabel')}</label>
                <select id="type" name="type">
                  <option value="">{w('allTypes')}</option>
                  {parseOptions(w('typeOptions'), LISTINGS_TYPE_OPTIONS, true).map(([value, label]) => (
                  <option value={value} selected={type === value}>
                    {label}
                  </option>
                ))}
                </select>
                <label for="sort">{w('sortLabel')}</label>
                <select id="sort" name="sort">
                  <option value="newest" selected={sort === 'newest'}>{w('sortNewest')}</option>
                  <option value="title" selected={sort === 'title'}>{w('sortTitle')}</option>
                  <option value="country" selected={sort === 'country'}>{w('sortCountry')}</option>
                </select>
                <button class="button button-primary filter-submit" type="submit">{w('applyFilters')}</button>
                <a class="reset-link" href={routeHref(c.get('content').routes, 'listings')}>{w('clearFilters')}</a>
              </form>
            </aside>
            <div class="directory-results">
              <div class="results-heading">
                <div>
                  <span class="eyebrow">{w('resultsEyebrow')}</span>
                  <h2>{w('resultsHeading')}</h2>
                </div>
                <span class="results-count">
                  {total} {total === 1 ? w('countOne') : w('countMany')}
                </span>
              </div>
              {opportunities.length ? (
                <div class="opportunity-grid">
                  {opportunities.map((item) => (
                    <OpportunityCard item={item} detailBase={routeHref(c.get('content').routes, 'detail')} />
                  ))}
                </div>
              ) : (
                <div class="empty-state">
                  <span class="empty-icon">✦</span>
                  <h3>{w('emptyHeading')}</h3>
                  <p>{w('emptyBody')}</p>
                  <a class="button button-dark" href={routeHref(c.get('content').routes, 'contact')}>{w('emptyButton')}</a>
                </div>
              )}
              {total > 12 && (
                <nav class="pagination" aria-label="Pagination">
                  {page > 1 ? (
                    <a
                      href={`?${new URLSearchParams({ ...(country ? { country } : {}), ...(type ? { type } : {}), ...(query ? { q: query } : {}), ...(sort !== 'newest' ? { sort } : {}), page: String(page - 1) }).toString()}`}
                    >{w('prevLabel')}</a>
                  ) : (
                    <span />
                  )}
                  {page * 12 < total ? (
                    <a
                      href={`?${new URLSearchParams({ ...(country ? { country } : {}), ...(type ? { type } : {}), ...(query ? { q: query } : {}), ...(sort !== 'newest' ? { sort } : {}), page: String(page + 1) }).toString()}`}
                    >{w('nextLabel')}</a>
                  ) : (
                    <span />
                  )}
                </nav>
              )}
            </div>
          </div>
        </section>
      </BaseLayout>,
    );
  } catch (error) {
    console.error('public_directory_unavailable', {
      requestId: c.get('requestId'),
      errorType: error instanceof Error ? error.name : 'UnknownError',
    });
    return c.html(
      <BaseLayout
        siteUrl={c.env.PUBLIC_BASE_URL || SITE_URL}
        contact={c.get('contact')}
        content={c.get('content')}
        title={`${w('errorMetaTitle')} | ${BRAND.name}`}
        description={w('errorMetaDescription')}
      >
        <section class="section">
          <div class="container empty-state">
            <h1>{w('errorHeading')}</h1>
            <p>{w('errorBody')}</p>
            <a class="button button-dark" href={routeHref(c.get('content').routes, 'contact')}>{w('emptyButton')}</a>
          </div>
        </section>
      </BaseLayout>,
      503,
    );
  }
});

publicPages.get('/casinos-for-sale/:country', async (c) => {
  const w = wordingFor<ListingsKey>(LISTINGS_WORDING, c.get('content').listingsPage);
  const countrySlug = c.req.param('country').slice(0, 100);
  const countryName = countrySlug
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
  const rows = await listingsByCountry(c.env.DB, countryName);
  const items = rows.map((row) => serializeOpportunity(row, 0));
  return c.html(
    <BaseLayout
      siteUrl={c.env.PUBLIC_BASE_URL || SITE_URL}
      contact={c.get('contact')}
      content={c.get('content')}
      title={`${w('countryMetaTitle', { country: countryName })} | ${BRAND.name}`}
      description={w('countryMetaDescription', { country: countryName })}
      canonicalPath={routeHref(c.get('content').routes, 'listings', `/${encodeURIComponent(countrySlug)}`)}
      crumbs={[{ name: w('crumbListings'), path: routeHref(c.get('content').routes, 'listings') }, { name: countryName }]}
      jsonLd={[
        itemListLd(
          (c.env.PUBLIC_BASE_URL || SITE_URL).replace(/\/$/, ''),
          w('countrySchemaName', { country: countryName }),
          items,
        ),
      ]}
    >
      <section class="page-hero">
        <div class="container">
          <span class="eyebrow">{w('countryEyebrow')}</span>
          <h1>{w('countryHeading', { country: countryName })}</h1>
          <p>{w('countryIntro')}</p>
        </div>
      </section>
      <section class="section">
        <div class="container">
          <div class="results-heading">
            <div>
              <span class="eyebrow">{w('countryResultsEyebrow')}</span>
              <h2>{countryName}</h2>
            </div>
            <span class="results-count">
              {items.length} {items.length === 1 ? w('countOne') : w('countMany')}
            </span>
          </div>
          {items.length ? (
            <div class="opportunity-grid opportunity-grid-wide">
              {items.map((item) => (
                <OpportunityCard item={item} detailBase={routeHref(c.get('content').routes, 'detail')} />
              ))}
            </div>
          ) : (
            <div class="empty-state">
              <h3>{w('countryEmptyHeading')}</h3>
              <p>{w('countryEmptyBody')}</p>
              <a class="button button-dark" href={routeHref(c.get('content').routes, 'contact')}>{w('emptyButton')}</a>
            </div>
          )}
        </div>
      </section>
    </BaseLayout>,
  );
});

publicPages.get('/casino-hotels', async (c) => {
  const w = wordingFor<ListingsKey>(LISTINGS_WORDING, c.get('content').listingsPage);
  const rows = await casinoHotelListings(c.env.DB);
  const items = rows.map((row) => serializeOpportunity(row, 0));
  return c.html(
    <BaseLayout
      siteUrl={c.env.PUBLIC_BASE_URL || SITE_URL}
      contact={c.get('contact')}
      content={c.get('content')}
      title={`${w('hotelsMetaTitle')} | ${BRAND.name}`}
      description={w('hotelsMetaDescription')}
      canonicalPath={routeHref(c.get('content').routes, 'hotels')}
      crumbs={[{ name: w('crumbListings'), path: routeHref(c.get('content').routes, 'listings') }, { name: w('crumbHotels') }]}
      jsonLd={[
        itemListLd((c.env.PUBLIC_BASE_URL || SITE_URL).replace(/\/$/, ''), w('hotelsSchemaName'), items),
      ]}
    >
      <section class="page-hero">
        <div class="container">
          <span class="eyebrow">{w('hotelsEyebrow')}</span>
          <h1>{w('hotelsHeading')}</h1>
          <p>{w('hotelsIntro')}</p>
        </div>
      </section>
      <section class="section">
        <div class="container">
          {items.length ? (
            <div class="opportunity-grid opportunity-grid-wide">
              {items.map((item) => (
                <OpportunityCard item={item} detailBase={routeHref(c.get('content').routes, 'detail')} />
              ))}
            </div>
          ) : (
            <div class="empty-state">
              <h2>{w('hotelsEmptyHeading')}</h2>
              <p>{w('hotelsEmptyBody')}</p>
              <a class="button button-dark" href={routeHref(c.get('content').routes, 'contact')}>{w('hotelsEmptyButton')}</a>
            </div>
          )}
        </div>
      </section>
    </BaseLayout>,
  );
});

publicPages.get('/archive', async (c) => {
  const w = wordingFor<ListingsKey>(LISTINGS_WORDING, c.get('content').listingsPage);
  const rows = await archivedListings(c.env.DB);
  const items = rows.map((row) => serializeOpportunity(row, 0));
  return c.html(
    <BaseLayout
      siteUrl={c.env.PUBLIC_BASE_URL || SITE_URL}
      contact={c.get('contact')}
      content={c.get('content')}
      title={`${w('archiveMetaTitle')} | ${BRAND.name}`}
      description={w('archiveMetaDescription')}
      canonicalPath={routeHref(c.get('content').routes, 'archive')}
    >
      <section class="page-hero">
        <div class="container">
          <span class="eyebrow">{w('archiveEyebrow')}</span>
          <h1>{w('archiveHeading')}</h1>
          <p>{w('archiveIntro')}</p>
        </div>
      </section>
      <section class="section">
        <div class="container">
          {items.length ? (
            <div class="opportunity-grid opportunity-grid-wide">
              {items.map((item) => (
                <OpportunityCard item={item} variant="archive" detailBase={routeHref(c.get('content').routes, 'detail')} />
              ))}
            </div>
          ) : (
            <div class="empty-state">
              <h2>{w('archiveEmptyHeading')}</h2>
              <p>{w('archiveEmptyBody')}</p>
            </div>
          )}
        </div>
      </section>
    </BaseLayout>,
  );
});


export default publicPages;
