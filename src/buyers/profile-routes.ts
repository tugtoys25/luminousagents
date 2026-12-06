import { Hono } from 'hono';
import { z } from 'zod';
import type { Env } from '../env';
import { serializeOpportunity } from '../domain/opportunities/serialize';
import { findBuyerProfile, upsertBuyerProfile, listSavedPublic, publicOpportunityExists, saveOpportunity, unsaveOpportunity, listBuyerActivity } from './buyers-repo';
import { now, jsonError, requireBuyer, audit } from './shared';
import type { BuyerApp } from './shared';
import { escapeHtml } from '../auth/portal-page';
import { loadSiteContent } from '../site-content/load';
import { wordingFor } from '../site-content/wording';
import { BUYER_AREA_WORDING, type BuyerAreaKey } from '../site-content/wording-buyer';

const buyers = new Hono<BuyerApp>();

buyers.get('/account', async (c) => {
  const w = wordingFor<BuyerAreaKey>(BUYER_AREA_WORDING, (await loadSiteContent(c.env)).buyerArea);
  const esc = escapeHtml;
  return c.html(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(w('gateTitle'))}</title><link rel="stylesheet" href="/static/css/site.css"><link rel="stylesheet" href="/static/css/dashboard.css"><link rel="stylesheet" href="/static/css/buyer-dashboard.css"></head><body class="buyer-body"><div id="buyer-app"><main class="account buyer-gate" id="sign-in-wrap"><div class="buyer-gate-story"><a class="buyer-brand" href="/"><span class="buyer-brand-mark">L</span><span><strong>Luminous Agents</strong><small>${esc(w('gateBrandTag'))}</small></span></a><h1>${esc(w('gateHeading1'))}<br><em>${esc(w('gateHeading2'))}</em></h1><p>${esc(w('gateIntro'))}</p><ul class="buyer-gate-points"><li>${esc(w('gatePoint1'))}</li><li>${esc(w('gatePoint2'))}</li><li>${esc(w('gatePoint3'))}</li></ul></div><section id="sign-in" class="panel buyer-gate-panel"><p class="eyebrow">${esc(w('signInEyebrow'))}</p><h2>${esc(w('signInHeading'))}</h2><p class="muted">${esc(w('signInIntro'))}</p><p id="account-notice" class="notice" role="status"></p><form id="sign-in-form" data-auth-form data-turnstile data-endpoint="/api/buyer/auth/login" data-success-reload><label>${esc(w('labelEmail'))}<br><input name="email" type="email" autocomplete="email" maxlength="254" required></label> <label>${esc(w('labelPassword'))}<br><input name="password" type="password" autocomplete="current-password" maxlength="200" required></label> <button type="submit" class="buyer-btn buyer-btn-primary">${esc(w('buttonSignIn'))}</button><p class="notice" role="status" aria-live="polite"></p></form><details><summary>${esc(w('codeSummary'))}</summary><form id="buyer-code-request" data-auth-form data-turnstile data-endpoint="/api/buyer/auth/request-code"><label>${esc(w('labelEmail'))}<br><input name="email" type="email" autocomplete="email" maxlength="254" required></label><button type="submit" class="buyer-btn">${esc(w('buttonRequestCode'))}</button><p class="notice" role="status" aria-live="polite"></p></form><form id="buyer-code-verify" data-auth-form data-endpoint="/api/buyer/auth/verify-code" data-success-reload><label>${esc(w('labelEmail'))}<br><input name="email" type="email" autocomplete="email" maxlength="254" required></label><label>${esc(w('labelCode'))}<br><input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></label><button type="submit" class="buyer-btn">${esc(w('buttonVerifyCode'))}</button><p class="notice" role="status" aria-live="polite"></p></form></details><div class="buyer-register-cta"><div><strong>${esc(w('registerHeading'))}</strong><span>${esc(w('registerText'))}</span></div><a class="buyer-btn buyer-btn-register" href="/register" id="register-button">${esc(w('registerButton'))}</a></div><p class="muted"><a href="/forgot-password">${esc(w('forgotLink'))}</a> · <a href="/">${esc(w('publicSiteLink'))}</a></p></section></main><div id="buyer-content" class="buyer-workspace" hidden><aside class="buyer-sidebar" id="buyer-sidebar" aria-label="Buyer navigation"><a class="buyer-brand" href="/"><span class="buyer-brand-mark">L</span><span><strong>Luminous Agents</strong><small>${esc(w('workspaceTag'))}</small></span></a><nav class="buyer-nav" aria-label="Buyer sections"><p class="buyer-nav-label">${esc(w('navGroupWorkspace'))}</p><a class="buyer-link" href="#overview" data-view="overview">${esc(w('navOverview'))}</a><a class="buyer-link" href="#nda" data-view="nda">${esc(w('navNda'))}</a><a class="buyer-link" href="#documents" data-view="documents">${esc(w('navDataRoom'))}</a><a class="buyer-link" href="#saved" data-view="saved">${esc(w('navSaved'))}</a><p class="buyer-nav-label">${esc(w('navGroupAccount'))}</p><a class="buyer-link" href="#profile" data-view="profile">${esc(w('navProfile'))}</a><a class="buyer-link" href="/account/change-password">${esc(w('navPassword'))}</a><a class="buyer-link" href="/opportunities">${esc(w('navBrowse'))}</a></nav><div class="buyer-user"><span class="buyer-avatar" id="buyer-avatar">M</span><span class="buyer-user-meta"><strong id="buyer-name">${esc(w('roleLabel'))}</strong><span id="buyer-email"></span></span></div><button id="sign-out" type="button" class="buyer-btn buyer-btn-ghost buyer-signout">${esc(w('signOut'))}</button></aside><div class="buyer-main"><header class="buyer-topbar"><button type="button" id="buyer-menu-toggle" class="buyer-icon-btn" aria-label="Open menu" aria-expanded="false" aria-controls="buyer-sidebar">☰</button><div class="buyer-crumb"><span>${esc(w('topbarEyebrow'))}</span><i>/</i><b id="buyer-crumb-title">${esc(w('topbarTitle'))}</b></div><div class="buyer-themes" role="group" aria-label="Colour theme"><button type="button" class="buyer-theme-dot" data-theme-set="forest" aria-label="forest theme" title="Forest theme"></button><button type="button" class="buyer-theme-dot" data-theme-set="ivory" aria-label="ivory theme" title="Ivory theme"></button><button type="button" class="buyer-theme-dot" data-theme-set="midnight" aria-label="midnight theme" title="Midnight theme"></button></div></header><main class="buyer-content" id="buyer-main"><p id="buyer-identity" class="buyer-identity"></p><div id="buyer-flash" class="notice" role="status" aria-live="polite"></div><section class="buyer-view" id="view-overview" data-view-panel="overview"><div class="buyer-head"><p class="eyebrow">${esc(w('overviewEyebrow'))}</p><h1>${esc(w('overviewHeading'))}</h1><p class="muted">${esc(w('overviewIntro'))}</p></div><div class="buyer-metrics" id="buyer-metrics"></div><div class="buyer-card"><h2>${esc(w('ndaCompletion'))}</h2><div id="overview-progress">${esc(w('loading'))}</div></div><div class="buyer-card"><div class="buyer-card-head"><h2>${esc(w('recentDocs'))}</h2><a class="buyer-btn buyer-btn-sm" href="#documents">${esc(w('openDataRoom'))}</a></div><div id="overview-docs">${esc(w('loading'))}</div></div></section><section class="buyer-view" id="view-nda" data-view-panel="nda" hidden><div class="buyer-head"><p class="eyebrow">${esc(w('ndaEyebrow'))}</p><h1>${esc(w('ndaHeading'))}</h1><p class="muted">${esc(w('ndaIntro'))}</p></div><section id="nda-request-panel" class="buyer-card" hidden><h2>${esc(w('ndaRequestHeading'))}</h2><p class="muted">${esc(w('ndaRequestText'))}</p><pre id="nda-template-content" class="nda-template-content">${esc(w('ndaTemplateLoading'))}</pre><p class="muted" id="nda-template-version"></p><div class="buyer-actions"><a class="buyer-btn buyer-btn-primary" id="nda-template-download" href="/api/buyer/nda-template/download" download>${esc(w('ndaDownload'))}</a></div><form id="nda-request-form"><label>${esc(w('ndaLegalName'))}<br><input name="acceptanceName" minlength="2" maxlength="160" autocomplete="name" required></label> <button type="submit" class="buyer-btn buyer-btn-primary">${esc(w('ndaSubmit'))}</button></form></section><div class="buyer-card"><div class="buyer-card-head"><h2>${esc(w('ndaTemplateHeading'))}</h2><a class="buyer-btn buyer-btn-primary buyer-btn-sm" id="nda-template-download-main" href="/api/buyer/nda-template/download" download>${esc(w('ndaDownload'))}</a></div><p class="muted" id="nda-template-note">${esc(w('ndaTemplateHelp'))}</p><progress id="nda-dl-progress" class="buyer-progress" max="100" value="0" hidden aria-label="NDA download progress"></progress><p id="nda-dl-status" class="buyer-dl-status" role="status" aria-live="polite"></p></div><div class="buyer-card"><h2>${esc(w('ndaRequestsHeading'))}</h2><div id="nda-list">${esc(w('loading'))}</div></div></section><section class="buyer-view" id="view-documents" data-view-panel="documents" hidden><div class="buyer-head"><p class="eyebrow">${esc(w('dataRoomEyebrow'))}</p><h1>${esc(w('dataRoomHeading'))}</h1><p class="muted">${esc(w('dataRoomIntro'))}</p></div><div id="docs-root">${esc(w('loading'))}</div></section><section class="buyer-view" id="view-saved" data-view-panel="saved" hidden><div class="buyer-head"><p class="eyebrow">${esc(w('savedEyebrow'))}</p><h1>${esc(w('savedHeading'))}</h1><p class="muted">${esc(w('savedIntro'))}</p></div><div class="buyer-card"><div id="saved-list">${esc(w('loading'))}</div></div></section><section class="buyer-view" id="view-profile" data-view-panel="profile" hidden><div class="buyer-head"><p class="eyebrow">${esc(w('profileEyebrow'))}</p><h1>${esc(w('profileHeading'))}</h1><p class="muted">${esc(w('profileIntro'))}</p></div><section id="buyer-profile-panel" class="buyer-card"><form id="buyer-profile-form"><label>${esc(w('labelCompany'))}<br><input name="companyName" maxlength="180" autocomplete="organization"></label><label>${esc(w('labelRole'))}<br><input name="roleTitle" maxlength="120" autocomplete="organization-title"></label><label>${esc(w('labelCountries'))}<br><input name="countries" maxlength="1200" placeholder="${esc(w('placeholderCountries'))}"></label><div class="flow-grid"><label>${esc(w('labelBudgetMin'))}<br><input name="budgetMin" type="number" min="0" max="1000000000" step="0.01"></label><label>${esc(w('labelBudgetMax'))}<br><input name="budgetMax" type="number" min="0" max="1000000000" step="0.01"></label><label>${esc(w('labelCurrency'))}<br><select name="currency"><option value="GBP">GBP (£)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option></select></label></div><label>${esc(w('labelExperience'))}<br><textarea name="experienceNotes" maxlength="3000" rows="4"></textarea></label><button type="submit" class="buyer-btn buyer-btn-primary">${esc(w('buttonSaveProfile'))}</button><p id="buyer-profile-notice" class="notice" role="status" aria-live="polite"></p></form></section></section></main></div></div><div class="buyer-modal" id="preview-modal" hidden role="dialog" aria-modal="true" aria-labelledby="preview-title"><div class="buyer-modal-box"><header class="buyer-modal-head"><h2 id="preview-title">${esc(w('modalPreview'))}</h2><div class="buyer-modal-actions"><a class="buyer-btn buyer-btn-primary buyer-btn-sm" id="preview-download" href="#">${esc(w('modalDownload'))}</a><button type="button" class="buyer-btn buyer-btn-sm" id="preview-close">${esc(w('modalClose'))}</button></div></header><div class="buyer-modal-body" id="preview-body"></div></div></div></div><script src="/static/js/turnstile-forms.js" defer></script><script src="/static/js/auth-forms.js" defer></script><script src="/static/js/buyer-dashboard.js" defer></script></body></html>`,
  );
});

buyers.get('/api/buyer/me', requireBuyer, async (c) => c.json({ data: c.get('buyer') }));

const buyerProfileShape = z
  .object({
    companyName: z.string().trim().max(180).default(''),
    roleTitle: z.string().trim().max(120).default(''),
    countries: z.array(z.string().trim().min(2).max(100)).max(20).default([]),
    budgetMin: z.number().finite().min(0).max(1_000_000_000).nullable().default(null),
    budgetMax: z.number().finite().min(0).max(1_000_000_000).nullable().default(null),
    currency: z.enum(['GBP', 'USD', 'EUR']).default('GBP'),
    experienceNotes: z.string().trim().max(3000).default(''),
  })
  .strict();

async function getBuyerProfile(env: Env, userId: string) {
  const row = await findBuyerProfile(env.DB, userId);
  if (!row) {
    return {
      companyName: '',
      roleTitle: '',
      countries: [],
      budgetMin: null,
      budgetMax: null,
      currency: 'GBP',
      experienceNotes: '',
      updatedAt: null,
    };
  }
  let countries: string[] = [];
  try {
    const value: unknown = JSON.parse(row.countriesJson);
    if (Array.isArray(value))
      countries = value.filter((item): item is string => typeof item === 'string').slice(0, 20);
  } catch {
    countries = [];
  }
  return {
    companyName: row.companyName,
    roleTitle: row.roleTitle,
    countries,
    budgetMin: row.budgetMinMinor === null ? null : row.budgetMinMinor / 100,
    budgetMax: row.budgetMaxMinor === null ? null : row.budgetMaxMinor / 100,
    currency: ['GBP', 'USD', 'EUR'].includes(row.currency) ? row.currency : 'GBP',
    experienceNotes: row.experienceNotes,
    updatedAt: row.updatedAt,
  };
}

buyers.get('/api/buyer/profile', requireBuyer, async (c) => {
  c.header('Cache-Control', 'private, no-store');
  return c.json({ data: await getBuyerProfile(c.env, c.get('buyer').id) });
});

buyers.put('/api/buyer/profile', requireBuyer, async (c) => {
  const parsed = buyerProfileShape.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success)
    return jsonError(
      c,
      422,
      'VALIDATION_ERROR',
      'Check your profile and acquisition requirements.',
    );
  const profile = parsed.data;
  if (
    profile.budgetMin !== null &&
    profile.budgetMax !== null &&
    profile.budgetMin > profile.budgetMax
  ) {
    return jsonError(
      c,
      422,
      'INVALID_BUDGET_RANGE',
      'Minimum budget cannot exceed maximum budget.',
    );
  }
  const countries = [
    ...new Set(profile.countries.map((country) => country.trim()).filter(Boolean)),
  ];
  const timestamp = now();
  const userId = c.get('buyer').id;
  await upsertBuyerProfile(c.env.DB, {
    userId,
    companyName: profile.companyName,
    roleTitle: profile.roleTitle,
    countriesJson: JSON.stringify(countries),
    budgetMinMinor: profile.budgetMin === null ? null : Math.round(profile.budgetMin * 100),
    budgetMaxMinor: profile.budgetMax === null ? null : Math.round(profile.budgetMax * 100),
    currency: profile.currency,
    experienceNotes: profile.experienceNotes,
    timestamp,
  });
  await audit(c, 'buyer.profile_updated', 'buyer_profile', userId, {
    fields: [
      'companyName',
      'roleTitle',
      'countries',
      'budgetMin',
      'budgetMax',
      'currency',
      'experienceNotes',
    ],
  });
  c.header('Cache-Control', 'private, no-store');
  return c.json({ data: await getBuyerProfile(c.env, userId) });
});
buyers.get('/api/buyer/opportunities', requireBuyer, async (c) => {
  const saved = await listSavedPublic(c.env.DB, c.get('buyer').id);
  c.header('Cache-Control', 'private, no-store');
  return c.json({
    data: saved.map((row) => ({
      ...serializeOpportunity(row, 0),
      savedAt: row.savedAt,
    })),
  });
});
buyers.post('/api/buyer/opportunities/:id/save', requireBuyer, async (c) => {
  if (!(await publicOpportunityExists(c.env.DB, c.req.param('id') ?? '')))
    return jsonError(c, 404, 'NOT_FOUND', 'Opportunity not found.');
  await saveOpportunity(c.env.DB, c.get('buyer').id, c.req.param('id') ?? '', now());
  await audit(c, 'opportunity.saved', 'opportunity', c.req.param('id') ?? '');
  return c.json({ data: { saved: true } }, 201);
});
buyers.delete('/api/buyer/opportunities/:id/save', requireBuyer, async (c) => {
  await unsaveOpportunity(c.env.DB, c.get('buyer').id, c.req.param('id') ?? '');
  await audit(c, 'opportunity.unsaved', 'opportunity', c.req.param('id') ?? '');
  return c.json({ data: { saved: false } });
});

buyers.get('/api/buyer/activity', requireBuyer, async (c) => {
  const activity = await listBuyerActivity(c.env.DB, c.get('buyer').id);
  let ndaDownloadedAt: string | null = null;
  const documents: Record<string, { downloadedAt?: string; previewedAt?: string }> = {};
  for (const row of activity) {
    if (row.action === 'nda.template_downloaded') {
      if (!ndaDownloadedAt || row.at > ndaDownloadedAt) ndaDownloadedAt = row.at;
    } else {
      const entry = (documents[row.entityId] ??= {});
      if (row.action === 'document.downloaded') entry.downloadedAt = row.at;
      else entry.previewedAt = row.at;
    }
  }
  c.header('Cache-Control', 'private, no-store');
  return c.json({ data: { ndaDownloadedAt, documents } });
});


export default buyers;
