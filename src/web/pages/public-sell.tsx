import { Hono } from 'hono';
import { BaseLayout } from '../layouts/base';
import { COUNTRIES } from '../../seller/countries';
import { loadSellerPolicy } from '../../seller/policy-load';
import {
  ACCURACY_DECLARATION_TEXT,
  MARKETING_CONSENT_TEXT,
  PRIVACY_ACK_TEXT,
} from '../../seller/schema';
import type { PublicApp } from './public-shared';
import { SITE_URL } from './public-shared';
import { routeHref } from '../../site-content/routes';
import { BRAND } from '../../brand/defaults';
import { parseOptions, wordingFor } from '../../site-content/wording';
import { SELL_OPTIONS, SELL_WORDING, type SellKey } from '../../site-content/wording-sell';

const CURRENCIES = ['GBP', 'EUR', 'USD', 'CHF', 'AED', 'OTHER'];

const Select = (p: { id: string; name: string; label: string; options: Array<[string, string]>; required?: boolean; autoComplete?: string; placeholder?: string }) => (
  <div class="field" data-field={p.name}>
    <label for={p.id}>{p.label}{p.required ? <span aria-hidden="true"> *</span> : null}</label>
    <select id={p.id} name={p.name} required={p.required} autoComplete={p.autoComplete} aria-describedby={`${p.id}-error`}>
      <option value="">{p.placeholder ?? 'Select…'}</option>
      {p.options.map(([value, text]) => (<option value={value}>{text}</option>))}
    </select>
    <p class="field-error" id={`${p.id}-error`} hidden></p>
  </div>
);
const Input = (p: { id: string; name: string; label: string; required?: boolean; type?: string; max: number; min?: number; autoComplete?: string; hint?: string; hidden?: boolean }) => (
  <div class="field" data-field={p.name} data-conditional={p.hidden ? 'true' : undefined} hidden={p.hidden}>
    <label for={p.id}>{p.label}{p.required ? <span aria-hidden="true"> *</span> : null}</label>
    <input id={p.id} name={p.name} type={p.type ?? 'text'} required={p.required} maxLength={p.max} minLength={p.min} autoComplete={p.autoComplete ?? 'off'} aria-describedby={`${p.id}-error`} />
    {p.hint ? <p class="field-hint">{p.hint}</p> : null}
    <p class="field-error" id={`${p.id}-error`} hidden></p>
  </div>
);
const Radios = (p: { name: string; legend: string; options: Array<[string, string]> }) => (
  <fieldset class="field" data-field={p.name} aria-describedby={`${p.name}-error`}>
    <legend>{p.legend}<span aria-hidden="true"> *</span></legend>
    {p.options.map(([value, text], i) => (
      <label class="choice"><input type="radio" name={p.name} value={value} required={i === 0} /> {text}</label>
    ))}
    <p class="field-error" id={`${p.name}-error`} hidden></p>
  </fieldset>
);

const publicSell = new Hono<PublicApp>();

publicSell.get('/sell-a-casino', async (c) => {
  const w = wordingFor<SellKey>(SELL_WORDING, c.get('content').sellPage);
  const list = (key: keyof typeof SELL_OPTIONS) => parseOptions(w(key), SELL_OPTIONS[key]);
  const marketing = (await loadSellerPolicy(c.env)).marketingConsentEnabled;
  const countries = COUNTRIES.map(([code, name]) => [code, name] as [string, string]);
  return c.html(
    <BaseLayout
      siteUrl={c.env.PUBLIC_BASE_URL || SITE_URL}
      contact={c.get('contact')}
      content={c.get('content')}
      title={`${w('metaTitle')} | ${BRAND.name}`}
      description={w('metaDescription')}
      canonicalPath={routeHref(c.get('content').routes, 'sell')}
    >
      <section class="page-hero">
        <div class="container">
          <span class="eyebrow">{w('heroEyebrow')}</span>
          <h1>{w('heroHeading')}</h1>
          <p>{w('heroIntro1')}</p>
          <p>{w('heroIntro2')}</p>
        </div>
      </section>
      <section class="section">
        <div class="container">
          <p class="form-privacy">{w('privacyBefore')} <a href="/legal/privacy">{w('privacyLink')}</a> {w('privacyAfter')}</p>
          <noscript><div class="form-error" role="alert">{w('noscript')}</div></noscript>
          <div id="seller-success" class="form-notice" role="status" tabIndex={-1} hidden></div>
          <form class="contact-form seller-form" id="seller-form" method="post" action="/api/sell-a-casino" data-turnstile novalidate>
            <div id="seller-form-error" class="form-error" role="alert" tabIndex={-1} hidden></div>
            <h2>{w('sectionContact')}</h2>
            <Input id="s-name" name="contact_name" label={w('labelName')} required max={120} min={2} autoComplete="name" />
            <Select placeholder={w('selectPlaceholder')} id="s-role" name="contact_role" label={w('labelRole')} options={list('roleOptions')} required />
            <Input id="s-role-other" name="contact_role_other" label={w('labelRoleOther')} required max={120} min={3} hidden />
            <Input id="s-email" name="email" type="email" label={w('labelEmail')} required max={254} autoComplete="email" />
            <Input id="s-phone" name="telephone" type="tel" label={w('labelPhone')} max={40} autoComplete="tel" />
            <Input id="s-org" name="organisation" label={w('labelOrg')} max={160} autoComplete="organization" />
            <Select placeholder={w('selectPlaceholder')} id="s-method" name="preferred_contact_method" label={w('labelMethod')} options={list('contactMethodOptions')} required />
            <Select placeholder={w('selectPlaceholder')} id="s-ccountry" name="contact_country" label={w('labelContactCountry')} options={countries} required autoComplete="country" />
            <h2>{w('sectionAsset')}</h2>
            <Select placeholder={w('selectPlaceholder')} id="s-atype" name="asset_type" label={w('labelAssetType')} options={list('assetTypeOptions')} required />
            <Input id="s-atype-other" name="asset_type_other" label={w('labelAssetTypeOther')} required max={120} min={3} hidden />
            <Select placeholder={w('selectPlaceholder')} id="s-acountry" name="asset_country" label={w('labelAssetCountry')} options={countries} required />
            <Input id="s-aname" name="asset_name" label={w('labelAssetName')} max={160} />
            <Radios name="asset_name_confidential" legend={w('legendNameConfidential')} options={[['YES', w('yes')], ['NO', w('no')]]} />
            <div class="field" data-field="asset_description">
              <label for="s-desc">{w('labelDescription')} <span aria-hidden="true">*</span></label>
              <textarea id="s-desc" name="asset_description" required minLength={30} maxLength={2000} rows={6} aria-describedby="s-desc-hint s-desc-count s-desc-error"></textarea>
              <p class="field-hint" id="s-desc-hint">{w('hintDescription')}</p>
              <p class="field-hint" id="s-desc-count" aria-live="polite">0 / 2000 characters</p>
              <p class="field-error" id="s-desc-error" hidden></p>
            </div>
            <Select placeholder={w('selectPlaceholder')} id="s-status" name="operating_status" label={w('labelStatus')} options={list('statusOptions')} required />
            <Radios name="authority_declaration" legend={w('legendAuthority')} options={[['YES', w('yes')], ['NO', w('no')], ['UNSURE', w('unsure')]]} />
            <h2>{w('sectionSale')}</h2>
            <Select placeholder={w('selectPlaceholder')} id="s-reason" name="sale_reason" label={w('labelReason')} options={list('reasonOptions')} />
            <Select placeholder={w('selectPlaceholder')} id="s-timing" name="sale_timing" label={w('labelTiming')} options={list('timingOptions')} required />
            <Input id="s-price" name="asking_price_text" label={w('labelPrice')} max={100} hint={w('hintPrice')} />
            <Select placeholder={w('selectPlaceholder')} id="s-currency" name="currency" label={w('labelCurrency')} options={CURRENCIES.map((x) => [x, x] as [string, string])} />
            <Input id="s-currency-other" name="currency_other" label={w('labelCurrencyOther')} max={20} hidden />
            <div class="field" data-field="additional_information">
              <label for="s-extra">{w('labelExtra')}</label>
              <textarea id="s-extra" name="additional_information" maxLength={2000} rows={4} aria-describedby="s-extra-error"></textarea>
              <p class="field-error" id="s-extra-error" hidden></p>
            </div>
            <h2>{w('sectionConfidentiality')}</h2>
            <Radios name="confidentiality_preference" legend={w('legendConfidentiality')} options={list('confidentialityOptions')} />
            <div class="field" data-field="privacy_acknowledged">
              <label class="consent-label"><input type="checkbox" name="privacy_acknowledged" required aria-describedby="privacy_acknowledged-error" /> <span>{PRIVACY_ACK_TEXT} <span aria-hidden="true">*</span></span></label>
              <p class="field-error" id="privacy_acknowledged-error" hidden></p>
            </div>
            <div class="field" data-field="accuracy_declared">
              <label class="consent-label"><input type="checkbox" name="accuracy_declared" required aria-describedby="accuracy_declared-error" /> <span>{ACCURACY_DECLARATION_TEXT} <span aria-hidden="true">*</span></span></label>
              <p class="field-error" id="accuracy_declared-error" hidden></p>
            </div>
            {marketing ? (
              <div class="field" data-field="marketing_consent">
                <label class="consent-label"><input type="checkbox" name="marketing_consent" /> <span>{MARKETING_CONSENT_TEXT}</span></label>
              </div>
            ) : null}
            <div class="honeypot" aria-hidden="true">
              <label for="s-website">Leave this field empty</label>
              <input id="s-website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <button class="button button-primary" type="submit">{w('submitButton')}</button>
          </form>
          <script src="/static/js/turnstile-forms.js" defer></script>
          <script src="/static/js/sell-form.js" defer></script>
        </div>
      </section>
    </BaseLayout>,
  );
});

export default publicSell;
