/* =============================================
   ASHA GARMENT FACTORY — Shared page script
   Used by the homepage and every service page.
   ============================================= */

/*
 * — Analytics & ad conversion tracking —
 * Paste the IDs below to switch tracking on; while they are empty nothing
 * loads. GA4_ID: Analytics › Admin › Data streams (G-…). ADS_ID and
 * ADS_LEAD_LABEL: Google Ads › Goals › Conversions › your "Quote request"
 * action › Tag setup › "Use Google tag" (send_to = AW-…/label).
 */
const GA4_ID = '';
const ADS_ID = '';
const ADS_LEAD_LABEL = '';

window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }

const TRACKING_ON = Boolean(GA4_ID || ADS_ID);
const CONSENT_KEY = 'agf-consent';
// EEA, UK and Switzerland: no analytics/ads cookies until the visitor accepts.
const CONSENT_REGIONS = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
  'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH'];
const consentState = (granted) => {
  const v = granted ? 'granted' : 'denied';
  return { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v };
};

if (TRACKING_ON) {
  gtag('consent', 'default', { ...consentState(false), region: CONSENT_REGIONS, wait_for_update: 500 });
  gtag('consent', 'default', consentState(true));

  let saved = null;
  try { saved = localStorage.getItem(CONSENT_KEY); } catch { }
  if (saved) gtag('consent', 'update', consentState(saved === 'granted'));

  const tag = document.createElement('script');
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${GA4_ID || ADS_ID}`;
  document.head.appendChild(tag);
  gtag('js', new Date());
  if (GA4_ID) gtag('config', GA4_ID);
  if (ADS_ID) gtag('config', ADS_ID);

  // Ask only visitors whose clock is set to a European time zone.
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  if (!saved && (tz.startsWith('Europe/') || tz === 'Atlantic/Reykjavik')) showConsentBanner();
}

function showConsentBanner() {
  const bar = document.createElement('div');
  bar.className = 'consent-banner';
  bar.setAttribute('role', 'dialog');
  bar.setAttribute('aria-label', 'Cookie consent');
  bar.innerHTML = `
    <p>We use cookies to measure visits and how our adverts perform. <a href="/privacy/">Privacy policy</a></p>
    <div class="consent-btns">
      <button type="button" class="btn btn-outline" data-consent="denied">Decline</button>
      <button type="button" class="btn btn-primary" data-consent="granted">Accept</button>
    </div>`;
  bar.addEventListener('click', (e) => {
    const choice = e.target.dataset && e.target.dataset.consent;
    if (!choice) return;
    gtag('consent', 'update', consentState(choice === 'granted'));
    try { localStorage.setItem(CONSENT_KEY, choice); } catch { }
    bar.remove();
  });
  document.body.appendChild(bar);
}

const track = (name, params = {}) => { if (TRACKING_ON) gtag('event', name, params); };

/* — Contact clicks: WhatsApp, email and catalogue opens — */
document.addEventListener('click', (e) => {
  const link = e.target.closest && e.target.closest('a[href]');
  if (!link) return;
  const href = link.getAttribute('href');
  const params = { link_url: href, page_path: location.pathname };
  if (href.includes('wa.me/')) track('whatsapp_click', params);
  else if (href.startsWith('mailto:')) track('email_click', params);
  else if (href.includes('canva.com/')) track('catalogue_view', params);
});

/* — Navbar scroll shadow — */
const navbar = document.getElementById('navbar');
const onScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 60);
window.addEventListener('scroll', onScroll, { passive: true });

/* — Mobile nav toggle — */
const toggle = document.getElementById('nav-toggle');
const navLinks = document.getElementById('nav-links');
const setMenu = (open) => {
  navLinks.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', open);
};
toggle.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
document.querySelectorAll('.nav-links a').forEach(link =>
  link.addEventListener('click', () => setMenu(false))
);

/* — Intro video (homepage only): play only while on screen — */
const introVideo = document.getElementById('intro-video');
if (introVideo && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) introVideo.play().catch(() => { });
    else introVideo.pause();
  }, { threshold: 0.35 }).observe(introVideo);
}

/* — Scroll reveal — */
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('revealed');
    }
  });
}, { threshold: 0.10, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

/* — FAQ accordion — */
document.querySelectorAll('.faq-q').forEach(btn => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item');
    const isOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item.open').forEach(el => {
      el.classList.remove('open');
      el.querySelector('.faq-q').setAttribute('aria-expanded', 'false');
    });
    if (!isOpen) {
      item.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
    }
  });
});

/*
 * — Lead source —
 * Remembers where the visitor first arrived from (search engine, AI tool,
 * directory…) and which page they landed on, so each quote request in the
 * sheet shows which page and channel produced it.
 */
const SOURCE_KEY = 'agf-source';
const getLeadSource = () => {
  try {
    const saved = sessionStorage.getItem(SOURCE_KEY);
    if (saved) return JSON.parse(saved);
  } catch { }
  const ref = document.referrer;
  const params = new URLSearchParams(location.search);
  // e.g. "google / cpc / au-export · Google Ads click"
  const utm = ['utm_source', 'utm_medium', 'utm_campaign']
    .map(k => params.get(k)).filter(Boolean).join(' / ');
  const source = {
    landing: location.pathname,
    referrer: ref && new URL(ref).host !== location.host ? ref : '(direct)',
    utm: [utm, params.has('gclid') && 'Google Ads click'].filter(Boolean).join(' · ')
  };
  try { sessionStorage.setItem(SOURCE_KEY, JSON.stringify(source)); } catch { }
  return source;
};
const leadSource = getLeadSource();

/* — Quote form submission — */
const form = document.getElementById('quote-form');
const successMsg = document.getElementById('form-success');

/*
 * The form posts to the Google Apps Script web app (Code.gs), which logs
 * each request to the "Quote Requests" sheet and emails a notification.
 */
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwElEcpKldf3kNuXworSTfBozzYf11jbozgzE2SQRuhcl1FTX9DGMVHxaXJKtxsIblaIw/exec';

if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';
    successMsg.className = 'success-msg';

    const payload = {};
    new FormData(form).forEach((val, key) => payload[key] = val);
    payload.timestamp = new Date().toISOString();
    payload.page = location.pathname;
    Object.assign(payload, leadSource);
    // The sheet has no Website column, so the website travels with the message.
    if (payload.website) {
      payload.message = `Website: ${payload.website}\n\n${payload.message || ''}`.trim();
    }

    try {
      const res = await fetch(SCRIPT_URL, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      const result = res.ok ? await res.json() : null;
      if (result && result.result === 'success') {
        successMsg.textContent = '✓ Thank you! We\'ll get back to you within 24 hours.';
        successMsg.classList.add('show');
        track('generate_lead', {
          form_location: location.pathname,
          lead_country: payload.country || '',
          lead_product: payload.product || '',
          lead_quantity: payload.quantity || ''
        });
        if (ADS_ID && ADS_LEAD_LABEL) track('conversion', { send_to: `${ADS_ID}/${ADS_LEAD_LABEL}` });
        form.reset();
      } else {
        throw new Error('Server error');
      }
    } catch {
      successMsg.textContent = 'Something went wrong. Please email us at ashagarmentfactory@gmail.com';
      successMsg.classList.add('error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send My Request';
      successMsg.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
}
