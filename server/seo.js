import { googleClientId } from './google.js';
import { catalogForAccess } from './recipes.js';
import { getMessages, localizeRecipe } from '../src/i18n.js';
import { PROMO, promoActive, promoCopy } from '../src/promo.js';
import { TOPICS, findTopic, topicPath } from './topics.js';
import { photo, PHOTO } from '../src/photo.js';
import FESTIVE_MENU from '../src/data/praznichno-menu.json' with { type: 'json' };
import LENTEN_MENU from '../src/data/postno-menu.json' with { type: 'json' };
import MENU_CARDS from '../src/data/postno-menu-cards.json' with { type: 'json' };
import { MENU_STARTER_WEEK } from './config.js';
import { MENU_SALE, MENU_SALE_PRICE } from './menuSale.js';
import {
  FESTIVE_PATH, LENTEN_LANGUAGES, LENTEN_PATHS, MENU_PATH, SEO_LANGUAGES, hubPath, recipePath,
} from '../src/seo-url.js';

export const SITE = 'https://tastemaster365.com';

// Photos kept in the site (public/praznichno-menu) have a relative address.
// Google Analytics 4 on the server pages, with the app's consent rule: denied until the
// visitor accepts in the app (tm_consent in localStorage), so only cookieless pings.
const GA_ID = 'G-26ZF2MNZWJ';
// Google Ads: the landing pages are where ad clicks arrive, so the tag (and the click id)
// must be here too; the sign-up form reports the trial conversion before leaving the page.
const ADS_ID = 'AW-18278475994';
const TRIAL_SEND_TO = `${ADS_ID}/RVtTCIHNzbYdENrR7YtE`;
// Never inside the Play app (TWA): same check as src/platform.js. The app opens
// /?platform=play, its first page has an android-app:// referrer, and the tab remembers it.
const PLAY_CHECK = `var tmPlay=false;try{var pk='tastemaster-play-app';`
  + `if(/[?&]platform=play(&|$)/.test(location.search)||document.referrer.indexOf('android-app://')===0)sessionStorage.setItem(pk,'1');`
  + `tmPlay=sessionStorage.getItem(pk)==='1'||matchMedia('(display-mode: standalone)').matches;}catch(e){}`;
const GA_SCRIPT = `${PLAY_CHECK}if(!tmPlay){window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments);};`
  + `var c=null;try{c=localStorage.getItem('tm_consent');}catch(e){}`
  + `var d=c==='granted'?'granted':'denied';`
  + `gtag('consent','default',{ad_storage:d,ad_user_data:d,ad_personalization:d,analytics_storage:d});`
  + `gtag('set','url_passthrough',true);gtag('js',new Date());gtag('config','${ADS_ID}');gtag('config','${GA_ID}');`
  + `var g=document.createElement('script');g.async=true;g.src='https://www.googletagmanager.com/gtag/js?id=${ADS_ID}';document.head.appendChild(g);}`;

const absolute = (url) => (url && url.startsWith('/') ? `${SITE}${url}` : url);

// A recipe page exists only in the languages the recipe is written in.
export const inLanguage = (language) => (recipe) => !recipe.availableLanguages || recipe.availableLanguages.includes(language);

const LOCALES = { bg: 'bg_BG', en: 'en_GB', de: 'de_DE', es: 'es_ES', fr: 'fr_FR', ru: 'ru_RU' };
const MEAL_TYPES = {
  закуска: { bg: 'Закуска', en: 'Breakfast', de: 'Frühstück', es: 'Desayuno', fr: 'Petit-déjeuner', ru: 'Завтрак' },
  вечеря: { bg: 'Вечеря', en: 'Dinner', de: 'Abendessen', es: 'Cena', fr: 'Dîner', ru: 'Ужин' },
  обяд: { bg: 'Обяд', en: 'Lunch', de: 'Mittagessen', es: 'Almuerzo', fr: 'Déjeuner', ru: 'Обед' },
  предястие: { bg: 'Предястие', en: 'Appetizer', de: 'Vorspeise', es: 'Entrante', fr: 'Entrée', ru: 'Закуска' },
  салата: { bg: 'Салата', en: 'Salad', de: 'Salat', es: 'Ensalada', fr: 'Salade', ru: 'Салат' },
  десерт: { bg: 'Десерт', en: 'Dessert', de: 'Dessert', es: 'Postre', fr: 'Dessert', ru: 'Десерт' },
  основно: { bg: 'Основно ястие', en: 'Main course', de: 'Hauptgericht', es: 'Plato principal', fr: 'Plat principal', ru: 'Основное блюдо' },
  брънч: { bg: 'Брънч', en: 'Brunch', de: 'Brunch', es: 'Brunch', fr: 'Brunch', ru: 'Бранч' },
  супа: { bg: 'Супа', en: 'Soup', de: 'Suppe', es: 'Sopa', fr: 'Soupe', ru: 'Суп' },
  снак: { bg: 'Снак', en: 'Snack', de: 'Snack', es: 'Aperitivo', fr: 'En-cas', ru: 'Перекус' },
};

const SCHEMA_DIETS = {
  glutenFree: 'https://schema.org/GlutenFreeDiet',
  vegetarian: 'https://schema.org/VegetarianDiet',
  plantBased: 'https://schema.org/VeganDiet',
  dairyFree: 'https://schema.org/LowLactoseDiet',
};
const DIET_LABEL_KEYS = { glutenFree: 'glutenFree', dairyFree: 'dairyFree', vegetarian: 'vegetarian', plantBased: 'vegan', healthyGut: 'healthyGut' };

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
));
const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
const jsonLd = (data) => JSON.stringify(data).replace(/</g, '\\u003c');
const trimText = (text, max) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : clean;
};

export async function publicCatalog() {
  const recipes = await catalogForAccess(false);
  return recipes.filter((recipe) => recipe.image);
}

export function findRecipe(recipes, id) {
  return recipes.find((recipe) => recipe.id.toUpperCase() === id) || null;
}

function alternates(pathFor, languages = SEO_LANGUAGES) {
  return [
    ...languages.map((language) => `<link rel="alternate" hreflang="${language}" href="${SITE}${esc(pathFor(language))}" />`),
    `<link rel="alternate" hreflang="x-default" href="${SITE}${esc(pathFor('en'))}" />`,
  ].join('\n    ');
}

// Same rules as src/attribution.js: remember the ad click / UTM tags of the first visit
// so they survive the jump from a recipe page into the app.
// The app's Google tag only sees a click id that is in its own URL, so links from these
// pages into the app carry the stored gclid/gbraid/wbraid along.
const APP_LINK_SCRIPT = "document.addEventListener('DOMContentLoaded',function(){try{var a=JSON.parse(localStorage.getItem('tm_attribution')||'null');if(!a)return;var q=['gclid','gbraid','wbraid'].filter(function(k){return a[k];}).map(function(k){return k+'='+encodeURIComponent(a[k]);}).join('&');if(!q)return;document.querySelectorAll('a[href^=\"/?\"]').forEach(function(l){l.setAttribute('href',l.getAttribute('href')+'&'+q);});}catch(e){}});";
// Remembers the ad click; a new click (not a reload of the same one) is logged as ad_landing,
// so the funnel shows how many Google Ads clicks reached the site with a click id.
const ATTRIBUTION_SCRIPT = "(function(){try{var p=new URLSearchParams(location.search),k='tm_attribution',f=['gclid','gbraid','wbraid','utm_source','utm_medium','utm_campaign'],o={},n=0;f.forEach(function(x){var v=p.get(x);if(v){o[x]=v.slice(0,200);n++;}});if(!n)return;var s=localStorage.getItem(k),c=o.gclid||o.gbraid||o.wbraid;if(s&&!c)return;if(s&&c){var t=JSON.parse(s);if((t.gclid||t.gbraid||t.wbraid)===c)return;}o.landing=location.pathname.slice(0,200);o.at=new Date().toISOString();localStorage.setItem(k,JSON.stringify(o));if(c)fetch('/api/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'ad_landing',attribution:o}),keepalive:true}).catch(function(){});}catch(e){}})();";

// The Black Friday strip: rendered hidden and shown by the visitor's clock, because the
// CDN may keep a copy made before or after the offer. promoActive(0) is true only on a
// preview deployment with PROMO_PREVIEW=1.
const PROMO_CHECK = promoActive(0) ? 'true' : `now >= ${PROMO.start} && now < ${PROMO.end}`;
const PROMO_BAR_STYLE = `
      .bf { background: #0c0a09; color: #fff; }
      .bf .wrap { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px 16px; padding-top: 10px; padding-bottom: 10px; text-align: center; font-size: 14px; line-height: 1.4; }
      .bf p { margin: 0; }
      .bf a { background: #ea580c; color: #fff; text-decoration: none; font-weight: 600; padding: 6px 12px; white-space: nowrap; }
      .bf a:hover { background: #c2410c; }`;

function promoBar(language) {
  const copy = promoCopy(language);
  // Visitors from an ad (click id or utm_source=google) get the free trial first: the
  // sign-up form on the page when there is one, else the trial dialog in the app.
  // Hidden inside the Play app, where the Play prices apply.
  return `    <div class="bf" id="bf" hidden><div class="wrap"><p id="bf-text">${esc(copy.banner)}</p><a id="bf-go" href="/?premium=1&amp;lang=${language}">${esc(copy.bannerButton)}</a></div></div>
    <script>(function(){var now=Date.now();if(!(${PROMO_CHECK})||tmPlay)return;var b=document.getElementById('bf');b.hidden=false;`
    + `var a=null;try{a=JSON.parse(localStorage.getItem('tm_attribution')||'null');}catch(e){}`
    + `if(!(a&&(a.gclid||a.gbraid||a.wbraid||/^google/i.test(a.utm_source||''))))return;`
    + `document.getElementById('bf-text').textContent=${JSON.stringify(copy.adBanner)};`
    + `var go=document.getElementById('bf-go');go.textContent=${JSON.stringify(copy.adBannerButton)};`
    + `go.addEventListener('click',function(e){var f=document.getElementById('proba');if(f){e.preventDefault();f.scrollIntoView({behavior:'smooth'});var m=f.querySelector('input');if(m)m.focus({preventScroll:true});}});`
    + `})();</script>
`;
}

function layout({
  language, title, description, canonical, image, ogType = 'website', pathFor, languages = SEO_LANGUAGES, structuredData, body, extraStyle = '', noindex = false,
}) {
  const messages = getMessages(language);
  return `<!doctype html>
<html lang="${language}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />${noindex ? '\n    <meta name="robots" content="noindex" />' : ''}
    <link rel="canonical" href="${SITE}${esc(canonical)}" />
    ${alternates(pathFor, languages)}
    <meta property="og:type" content="${ogType}" />
    <meta property="og:site_name" content="TasteMaster365" />
    <meta property="og:locale" content="${LOCALES[language]}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${SITE}${esc(canonical)}" />
    <meta property="og:image" content="${esc(absolute(image) || `${SITE}/tastemaster-logo.png`)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-tastemaster-32.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon-tastemaster.png" />
    <script>${ATTRIBUTION_SCRIPT}${APP_LINK_SCRIPT}</script>
    <script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>
    <script defer src="/_vercel/insights/script.js"></script>
    <script>${GA_SCRIPT}</script>
    <meta name="theme-color" content="#169f9e" />
    ${structuredData ? `<script type="application/ld+json">${jsonLd(structuredData)}</script>` : ''}
    <style>
      :root { --bg: #fbf7f0; --card: #fffdf9; --ink: #1c1917; --muted: #78716c; --line: #eadfce; --accent: #ea580c; --accent-dark: #c2410c; --green: #047857; }
      * { box-sizing: border-box; }
      body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; }
      a { color: inherit; }
      .wrap { max-width: 860px; margin: 0 auto; padding: 0 16px; }
      header { border-bottom: 1px solid var(--line); background: var(--card); }
      header .wrap { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 64px; }
      .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; font: 700 20px Georgia, serif; }
      .brand img { width: 36px; height: 36px; }
      .nav { font-size: 14px; color: var(--muted); }
      h1 { font: 700 clamp(28px, 5vw, 40px)/1.15 Georgia, serif; margin: 28px 0 12px; }
      h2 { font: 700 22px Georgia, serif; margin: 32px 0 12px; }
      .hero { width: 100%; aspect-ratio: 16 / 9; max-height: 460px; object-fit: cover; display: block; margin-top: 8px; background: var(--line); }
      .lead { font-size: 18px; color: #44403c; margin: 0; }
      .meta { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 16px 0; color: var(--muted); font-size: 14px; }
      .macros { margin: -8px 0 14px; color: var(--muted); font-size: 13px; }
      .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
      .chip { background: #ecfdf5; color: var(--green); border-radius: 999px; padding: 2px 10px; font-size: 13px; }
      ul.ing { padding-left: 20px; } ul.ing li { margin: 4px 0; }
      ol.steps { padding-left: 22px; } ol.steps li { margin: 10px 0; }
      .box { border: 1px solid #fed7aa; background: var(--card); padding: 18px 20px; margin: 24px 0; }
      .label { font-size: 12px; letter-spacing: .16em; text-transform: uppercase; color: var(--accent); font-weight: 600; }
      .more { color: var(--accent-dark); font-weight: 600; font-size: 14px; }
      .cta { display: inline-block; margin-top: 12px; background: var(--accent); color: #fff; text-decoration: none; padding: 12px 22px; font-weight: 600; }
      .cta:hover { background: var(--accent-dark); }
      .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 14px; }
      .card { background: var(--card); text-decoration: none; border: 1px solid var(--line); }
      .card img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; background: var(--line); }
      .card span { display: block; padding: 8px 10px 12px; font-size: 14px; line-height: 1.35; }
      .country { margin: 24px 0 6px; font: 700 18px Georgia, serif; }
      .list { columns: 2 260px; margin: 0; padding-left: 18px; } .list li { margin: 3px 0; break-inside: avoid; }
      .badge { font-size: 11px; color: var(--accent); margin-left: 4px; }
      footer { margin-top: 48px; border-top: 1px solid var(--line); padding: 24px 0 40px; color: var(--muted); font-size: 13px; }
      footer .langs { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-bottom: 10px; }${PROMO_BAR_STYLE}${extraStyle}
    </style>
  </head>
  <body>
${promoBar(language)}    <header><div class="wrap">
      <a class="brand" href="/?lang=${language}"><img src="/tastemaster-mark.svg" alt="" width="36" height="36" />TasteMaster365</a>
      <a class="nav" href="${hubPath(language)}">${esc(messages.allRecipes)}</a>
    </div></header>
    <main class="wrap">
${body}
    </main>
    <footer><div class="wrap">
      <nav class="langs" aria-label="${esc(messages.language)}">${languages.map((code) => `<a href="${esc(pathFor(code))}" hreflang="${code}" lang="${code}">${code.toUpperCase()}</a>`).join('')}</nav>
      ${esc(messages.rights)}
    </div></footer>
  </body>
</html>`;
}

function relatedRecipes(recipe, recipes) {
  // A Lenten recipe suggests only Lenten ones.
  const others = recipes.filter((item) => item.id !== recipe.id && (!recipe.diets?.plantBased || item.diets?.plantBased));
  const sameCountry = others.filter((item) => item.countryKey === recipe.countryKey);
  const sameCollection = others.filter((item) => item.collection === recipe.collection && item.countryKey !== recipe.countryKey);
  const start = Math.abs([...recipe.id].reduce((sum, char) => sum + char.charCodeAt(0), 0)) % Math.max(sameCollection.length, 1);
  return [...sameCountry.slice(0, 3), ...sameCollection.slice(start), ...sameCollection.slice(0, start)].slice(0, 6);
}

export function renderRecipePage(source, recipes, language) {
  const messages = getMessages(language);
  const recipe = localizeRecipe(source, language);
  const canonical = recipePath(recipe, language);
  const description = trimText(recipe.description || recipe.title, 160);
  const diets = Object.entries(source.diets || {}).filter(([, on]) => on).map(([key]) => key);
  const dietChips = diets.filter((key) => DIET_LABEL_KEYS[key]).map((key) => `<span class="chip">${esc(messages[DIET_LABEL_KEYS[key]])}</span>`).join('');
  const minutes = Number(recipe.time) || null;
  const appLink = `/?recipe=${encodeURIComponent(recipe.id)}&lang=${language}`;
  // Free Bulgarian recipe: the sign-up box under the steps (same as the Lenten page).
  const signup = language === 'bg' && !recipe.locked;

  const nutrition = source.nutrition;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: recipe.title,
    description,
    image: [absolute(recipe.image)],
    inLanguage: language,
    author: { '@type': 'Organization', name: 'TasteMaster365', url: SITE },
    publisher: { '@type': 'Organization', name: 'TasteMaster365', logo: { '@type': 'ImageObject', url: `${SITE}/tastemaster-logo.png` } },
    recipeCategory: MEAL_TYPES[String(source.mealType || '').toLowerCase()]?.[language],
    recipeCuisine: recipe.country || undefined,
    keywords: recipe.tag || undefined,
    totalTime: minutes ? `PT${minutes}M` : undefined,
    recipeYield: recipe.servings ? String(recipe.servings) : undefined,
    nutrition: nutrition ? {
      '@type': 'NutritionInformation',
      calories: `${nutrition.kcal} calories`,
      proteinContent: `${nutrition.protein} g`,
      carbohydrateContent: `${nutrition.carbs} g`,
      fatContent: `${nutrition.fat} g`,
    } : undefined,
    url: `${SITE}${canonical}`,
  };
  const schemaDiets = diets.map((key) => SCHEMA_DIETS[key]).filter(Boolean);
  if (schemaDiets.length) structuredData.suitableForDiet = schemaDiets;
  if (!recipe.locked) {
    structuredData.recipeIngredient = recipe.ingredients;
    structuredData.recipeInstructions = (recipe.steps || []).map((text) => ({ '@type': 'HowToStep', text }));
  }

  const content = recipe.locked
    ? `      <section class="box">
        <div class="label">Premium</div>
        <h2 style="margin-top:8px">${esc(messages.ingredients)}</h2>
        <ul class="ing">${(recipe.teaserIngredients || []).map((item) => `<li>${esc(item)}</li>`).join('')}</ul>
        <p class="more">${esc(fill(messages.teaserMore, {
    ingredients: Math.max((recipe.ingredientCount || 0) - (recipe.teaserIngredients || []).length, 0),
    steps: recipe.stepCount || 0,
  }))}</p>
        <a class="cta" href="${esc(appLink)}">${esc(messages.unlockFull)}</a>
      </section>`
    : `      <h2>${esc(messages.ingredients)}</h2>
      <ul class="ing">${(recipe.ingredients || []).map((item) => `<li>${esc(item)}</li>`).join('')}</ul>
      <h2>${esc(messages.steps)}</h2>
      <ol class="steps">${(recipe.steps || []).map((step) => `<li>${esc(step)}</li>`).join('')}</ol>
${signup ? offerSection(recipes.filter((item) => item.locked).length) : `      <a class="cta" href="${esc(appLink)}">${esc(messages.openInApp)}</a>`}`;

  const related = relatedRecipes(source, recipes).map((item) => localizeRecipe(item, language));
  const body = `      <article>
      <h1>${esc(recipe.title)}</h1>
      <p class="lead">${esc(recipe.description)}</p>
      <div class="meta">
        ${minutes ? `<span>${minutes} ${esc(messages.minutes)}</span>` : ''}
        ${recipe.servings ? `<span>${esc(recipe.servings)} ${esc(messages.servings)}</span>` : ''}
        ${recipe.difficulty ? `<span>${esc(recipe.difficulty)}</span>` : ''}
        ${recipe.country ? `<span>${esc(recipe.country)}</span>` : ''}
        ${nutrition ? `<span>${esc(fill(messages.kcalPerServing, nutrition))}</span>` : ''}
      </div>
      ${nutrition ? `<p class="macros">${esc(fill(messages.macros, nutrition))}</p>` : ''}
      ${dietChips ? `<div class="chips">${dietChips}</div>` : ''}
      <img class="hero" src="${esc(photo(recipe.image, PHOTO.hero))}" alt="${esc(recipe.title)}" width="1200" height="675" />
${content}
      </article>
      ${related.length ? `<h2>${esc(messages.relatedRecipes)}</h2>
      <div class="grid">${related.map((item) => `<a class="card" href="${esc(recipePath(item, language))}"><img src="${esc(photo(item.image, PHOTO.card))}" alt="" loading="lazy" width="400" height="300" /><span>${esc(item.title)}</span></a>`).join('')}</div>` : ''}`;

  return layout({
    language,
    title: `${recipe.title} · TasteMaster365`,
    description,
    canonical,
    image: recipe.image,
    ogType: 'article',
    pathFor: (code) => recipePath(localizeRecipe(source, code), code),
    // The festive recipes exist only in Bulgarian: no alternates for languages they lack.
    languages: SEO_LANGUAGES.filter((code) => !source.availableLanguages || source.availableLanguages.includes(code)),
    structuredData,
    body: signup ? `${body}\n${freeRecipeScript(source.id)}${LANDING_SCRIPT}` : body,
    extraStyle: signup ? OFFER_STYLE : '',
  });
}

// free_recipe_open: a free recipe page was opened (the recipe id goes in plan).
function freeRecipeScript(id) {
  return `<script>(function(){var a=null;try{a=JSON.parse(localStorage.getItem('tm_attribution')||'null');}catch(e){}try{fetch('/api/events',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'free_recipe_open',plan:${JSON.stringify(String(id).toUpperCase())},attribution:a})});}catch(e){}})();</script>`;
}

export function renderHubPage(recipes, language) {
  const messages = getMessages(language);
  const localized = recipes.map((recipe) => localizeRecipe(recipe, language));
  const byCountry = new Map();
  for (const recipe of localized) {
    const key = recipe.country || '·';
    if (!byCountry.has(key)) byCountry.set(key, []);
    byCountry.get(key).push(recipe);
  }
  const countries = [...byCountry.keys()].sort((a, b) => a.localeCompare(b, language));
  const intro = fill(messages.hubCopy, { count: localized.length, countries: countries.length });
  const body = `      <h1>${esc(messages.allRecipes)}</h1>
      <p class="lead">${esc(intro)}</p>
      <a class="cta" href="/?lang=${language}">${esc(messages.openInApp)}</a>
${countries.map((country) => `      <h2 class="country">${esc(country)}</h2>
      <ul class="list">${byCountry.get(country)
    .sort((a, b) => a.title.localeCompare(b.title, language))
    .map((recipe) => `<li><a href="${esc(recipePath(recipe, language))}">${esc(recipe.title)}</a>${recipe.locked ? '' : '<span class="badge">●</span>'}</li>`)
    .join('')}</ul>`).join('\n')}`;

  return layout({
    language,
    title: `${messages.allRecipes} · TasteMaster365`,
    description: trimText(intro, 160),
    canonical: hubPath(language),
    pathFor: hubPath,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: messages.allRecipes,
      inLanguage: language,
      url: `${SITE}${hubPath(language)}`,
    },
    body,
  });
}

// Picked for the Christmas fast, best photos first; the rest of the plant-based
// catalogue follows them.
export const LENTEN_PICKS = [
  'PB-C140', 'PB-C128', 'PB-C088', 'PB-C003', 'PB-C045', 'PB-C096',
  'PB-C115', 'FF-C012', 'PB-C122', 'PB-C104', 'PB-C041', 'FF-C066',
];
// The most attractive photos lead the full list (picked by eye, 15.11.2026).
const LENTEN_PHOTO_FIRST = [
  'PB-C106', 'PB-C132', 'PB-C116', 'PB-C138', 'PB-C111', 'PB-C126', 'PB-C143', 'PB-C133',
  'PB-C130', 'PB-C121', 'PB-C095', 'PB-C090', 'PB-C084', 'PB-C086', 'PB-C060', 'PB-C093',
  'PB-C102', 'PB-C047', 'PB-C141', 'PB-C136', 'PB-C147', 'PB-C127', 'PB-C113', 'PB-C145',
  'FF-C004', 'BR-C002', 'FF-C003', 'PB-C125', 'PB-C110', 'PB-C103', 'PB-C071', 'PB-C073',
  'FF-C068', 'FF-C035', 'BR-C047', 'BR-C020', 'BR-C022', 'FF-C010', 'FF-C040', 'FF-C054',
  'PB-C085', 'PB-C038', 'PB-C065', 'PB-C058', 'PB-C119', 'PB-C112',
];

// A dish outside the cards, so the photo above them is not repeated below.
const LENTEN_HERO_ID = 'PB-C005';

// The sign-up box: Lenten landing page and under every free Bulgarian recipe.
const OFFER_STYLE = `
      .offer { border: 2px solid var(--accent); background: var(--card); padding: 20px; margin: 28px 0; }
      .offer h2 { margin: 0 0 6px; }
      .offer p { margin: 0 0 12px; }
      .offer .bfline { background: #0c0a09; color: #fff; padding: 8px 12px; font-size: 15px; }
      .offer form { display: grid; gap: 10px; max-width: 420px; }
      .offer label { font-size: 14px; color: var(--muted); }
      .offer input { display: block; width: 100%; margin-top: 4px; font: inherit; padding: 12px; border: 1px solid #d6d3d1; background: #fff; }
      .offer button { font: 600 18px system-ui, -apple-system, "Segoe UI", sans-serif; background: var(--accent); color: #fff; border: 0; padding: 14px 18px; cursor: pointer; }
      .offer button:hover { background: var(--accent-dark); }
      .offer button[disabled] { opacity: .6; cursor: default; }
      .offer .note { font-size: 13px; color: var(--muted); margin: 0; }
      .offer .err { color: #b91c1c; font-size: 14px; margin: 0; }
      .offer .gsign { max-width: 420px; }
      .offer #g-btn { min-height: 44px; }
      .offer .or { display: flex; align-items: center; gap: 12px; margin: 12px 0 2px; font-size: 13px; color: var(--muted); }
      .offer .or::before, .offer .or::after { content: ""; flex: 1; height: 1px; background: var(--line); }`;

// Registration right on the page: account, then the 7-day trial (no card), then the app
// with the Lenten menu. Same calls as the app: /api/auth/register and /api/billing/checkout.
const LANDING_SCRIPT = `<script>
(function () {
  var now = Date.now(), sale = ${PROMO_CHECK};
  var line = document.getElementById('offer-bf');
  if (line && sale) line.hidden = false;
  var form = document.getElementById('offer-form');
  if (!form) return;
  // Where people drop off: the box came into view (once per visit) and the button was pressed.
  var kind = location.pathname.indexOf('/recipe/') > 0 ? 'recipe' : 'landing';
  function ev(name) {
    try { fetch('/api/events', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name, plan: kind, attribution: attribution() }) }); } catch (x) {}
  }
  if ('IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (entries) {
      if (!entries.some(function (e) { return e.isIntersecting; })) return;
      seen.disconnect();
      try { if (sessionStorage.getItem('tm-form-seen')) return; sessionStorage.setItem('tm-form-seen', '1'); } catch (x) {}
      ev('signup_form_view');
    });
    seen.observe(form);
  }
  var err = document.getElementById('offer-err');
  function attribution() { try { return JSON.parse(localStorage.getItem('tm_attribution') || 'null'); } catch (e) { return null; } }
  function post(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); });
  }
  function fail(html) { err.innerHTML = html; err.hidden = false; form.querySelector('button').disabled = false; }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    ev('signup_submit');
    err.hidden = true;
    form.querySelector('button').disabled = true;
    var a = attribution();
    post('/api/auth/register', { email: form.email.value, password: form.password.value, attribution: a }).then(function (reg) {
      if (reg.status === 409) return fail('Вече има профил с този имейл. <a href="/?premium=1&menu=postno&lang=bg">Влез оттук</a>.');
      if (!reg.ok) return fail((reg.data.error && reg.data.error.message) || reg.data.message || 'Профилът не можа да бъде създаден. Опитай пак.');
      return startTrial(reg.data.user, a);
    }).catch(function () { fail('Няма връзка. Опитай пак.'); });
  });
  // New account: the 7-day trial on the yearly plan, then the app with the Lenten menu.
  // Google Ads trial conversion, sent here while the ad click is still in this page's URL.
  // Same transaction id (the user id) and the same "sent" list as the app, so it counts once.
  // Without the tag (Play app) the app reports it later from tm-new-signup.
  function reportSignup(user) {
    return new Promise(function (done) {
      if (!user || !user.id) return done();
      if (typeof window.gtag !== 'function') {
        try { sessionStorage.setItem('tm-new-signup', user.id); } catch (x) {}
        return done();
      }
      try {
        var sent = JSON.parse(localStorage.getItem('tm_ads_sent') || '[]');
        localStorage.setItem('tm_ads_sent', JSON.stringify(sent.concat('trial_started:' + user.id).slice(-20)));
      } catch (x) {}
      setTimeout(done, 1200);
      window.gtag('event', 'conversion', { send_to: '${TRIAL_SEND_TO}', transaction_id: user.id, event_callback: done, transport_type: 'beacon' });
    });
  }
  function startTrial(user, a) {
    return reportSignup(user).then(function () {
      return post('/api/billing/checkout', { plan: 'yearly', attribution: a });
    }).then(function (c) {
      try { sessionStorage.setItem('tm-after-premium', 'postno'); } catch (x) {}
      location.href = c.ok && c.data.url ? c.data.url : '/?menu=postno&lang=bg';
    });
  }
  // "Continue with Google" (Google's own button), not inside the Play app.
  var g = document.getElementById('g-sign');
  if (g && !window.tmPlay) {
    g.hidden = false;
    var gs = document.createElement('script');
    gs.src = 'https://accounts.google.com/gsi/client';
    gs.async = true;
    gs.onload = function () {
      google.accounts.id.initialize({ client_id: g.getAttribute('data-client'), ux_mode: 'popup', callback: function (r) {
        ev('signup_submit');
        err.hidden = true;
        var a = attribution();
        post('/api/auth/session', { credential: r.credential, attribution: a }).then(function (res) {
          if (!res.ok) return fail((res.data.error && res.data.error.message) || res.data.message || 'Входът с Google не успя. Опитай пак.');
          if (res.data.created) return startTrial(res.data.user, a);
          location.href = '/?menu=postno&lang=bg';
        }).catch(function () { fail('Няма връзка. Опитай пак.'); });
      } });
      var box = document.getElementById('g-btn');
      google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'center', locale: 'bg', width: Math.min(400, box.offsetWidth || 300) });
    };
    document.head.appendChild(gs);
  }
})();
</script>`;

const LENTEN_COPY = {
  bg: {
    title: 'Постни рецепти за Коледните пости',
    description: '{count} постни рецепти без месо, мляко и яйца: сарми, пълнени чушки, боб, леща и десерти. За Коледните пости от 15 ноември до 24 декември.',
    lead: 'Коледните пости са от 15 ноември до 24 декември. Тук са всички наши {count} постни рецепти без месо, мляко и яйца, от българската и световната кухня. Започни с подбраните за сезона.',
    picks: 'Подбрани за поста',
    all: 'Всички постни рецепти',
    filterAll: 'Всички',
    filterLabel: 'Вид ястие',
    free: 'Безплатна',
    locked: 'Premium · 7 дни безплатно',
    boxTitle: '7 дни безплатно, без карта',
    boxCopy: '{free} от рецептите тук са безплатни. Останалите са в Premium. С нов профил ги отключваш за 7 дни безплатно, без карта. Ако ти харесат, добавяш карта и продължаваш.',
  },
  en: {
    title: 'Lenten recipes for the Nativity Fast',
    description: '{count} plant-based Lenten recipes with no meat, dairy or eggs: stuffed vegetables, beans, lentils and desserts for the Nativity Fast.',
    lead: 'The Nativity Fast runs from 15 November to 24 December. Here are all {count} of our Lenten recipes with no meat, dairy or eggs, from cuisines around the world. Start with our picks for the season.',
    picks: 'Our picks for the fast',
    all: 'All Lenten recipes',
    filterAll: 'All',
    filterLabel: 'Dish type',
    free: 'Free',
    locked: 'Premium · 7 days free',
    boxTitle: '7 days free, no card',
    boxCopy: '{free} of the recipes here are free. The rest are in Premium. New accounts unlock them for 7 days free, no card needed. If you like them, add a card and keep going.',
  },
};

const LENTEN_STYLE = `
      .menu-teaser { display: flex; gap: 16px; align-items: center; text-decoration: none; background: #144547; color: #fffaf2; padding: 14px 16px; margin: 24px 0; }
      .menu-teaser img { width: 76px; height: auto; flex: none; box-shadow: 0 4px 12px rgba(0,0,0,.3); }
      .menu-teaser b { display: block; font: 700 19px Georgia, serif; }
      .menu-teaser span { font-size: 14px; color: #cfe5e3; }
      .menu-teaser em { font-style: normal; color: #fdba74; font-weight: 600; }
      .filters { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 16px; }
      .filters button { font: inherit; font-size: 14px; border: 1px solid var(--line); background: var(--card); color: var(--ink); border-radius: 999px; padding: 4px 12px; cursor: pointer; }
      .filters button[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: #fff; }
      .card { position: relative; }
      .card .tag { position: absolute; top: 8px; left: 8px; padding: 2px 8px; font-size: 12px; font-style: normal; font-weight: 600; background: var(--accent); color: #fff; }
      .card .tag.free { background: var(--green); }
      .card[hidden] { display: none; }`;

const LENTEN_FILTER_SCRIPT = `<script>
document.querySelectorAll('.filters button').forEach(function (button) {
  button.addEventListener('click', function () {
    var meal = button.getAttribute('data-meal');
    document.querySelectorAll('.filters button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === button)); });
    document.querySelectorAll('#all .card').forEach(function (card) { card.hidden = Boolean(meal) && card.getAttribute('data-meal') !== meal; });
  });
});
</script>`;

function offerSection(more) {
  return `      <section class="offer" id="proba">
        <h2>Хареса ли ти?</h2>
        <p>Още ${more} рецепти и постно меню до Коледа, 7 дни безплатно, без карта.</p>
        <p class="bfline" id="offer-bf" hidden>Черен петък до 30 ноември: годината е 19,99 € вместо 29,99 €, 10 € отстъпка.</p>
${googleClientId() ? `        <div class="gsign" id="g-sign" data-client="${esc(googleClientId())}" hidden><div id="g-btn"></div><p class="or"><span>или с имейл</span></p></div>
` : ''}        <form id="offer-form" novalidate>
          <label>Имейл<input name="email" type="email" required autocomplete="email" inputmode="email" /></label>
          <label>Парола, поне 8 знака<input name="password" type="password" required minlength="8" autocomplete="new-password" /></label>
          <button type="submit">Започни 7 дни безплатно</button>
          <p class="err" id="offer-err" role="alert" hidden></p>
          <p class="note">Без карта. Ако не добавиш карта, пробата просто спира. Имаш профил? <a href="/?premium=1&amp;menu=postno&amp;lang=bg">Влез</a>.</p>
        </form>
      </section>
`;
}

// ---- /bg/postni-recepti for Google Ads (30.11.2026): give first, ask later ----
// Six whole recipes on the page, no account. Then "Постно меню за 7 дни до Коледа" (week 1 of
// the Lenten menu) for an account by Google or e-mail, without the trial. The trial is offered
// in the app, from the menu (weeks 2 to 4 and Christmas Eve).
export const LANDING_FULL_IDS = ['XM-C013', 'PB-C038', 'PB-C122', 'BR-C018', 'PB-C102', 'XM-C014'];
const MENU_DAYS = ['Понеделник', 'Вторник', 'Сряда', 'Четвъртък', 'Петък', 'Събота', 'Неделя'];
const MENU_APP = '/?menu=postno&lang=bg';

const FULL_RECIPE_STYLE = `
      .l-hero { margin: 20px 0 4px; }
      .l-hero h1 { margin: 0 0 8px; }
      .l-hero .lead { margin: 0 0 14px; }
      .jump { display: flex; gap: 8px; margin: 0 -16px 8px; padding: 0 16px 4px; list-style: none; overflow-x: auto; }
      .jump li { flex: none; }
      .jump a { display: inline-block; white-space: nowrap; font-size: 14px; border: 1px solid var(--line); background: var(--card); padding: 4px 12px; border-radius: 999px; text-decoration: none; }
      @media (min-width: 720px) { .jump { flex-wrap: wrap; overflow: visible; margin: 0 0 8px; padding: 0; } }
      .menu-cta { display: inline-block; margin: 6px 0 0; color: var(--accent-dark); font-weight: 600; font-size: 15px; }
      .full { background: var(--card); border: 1px solid var(--line); margin: 28px 0; }
      .full > img { width: 100%; height: auto; aspect-ratio: 3 / 2; max-height: 440px; object-fit: cover; display: block; background: var(--line); }
      .full .in { padding: 4px 18px 18px; }
      .full h2 { margin: 14px 0 4px; }
      .full .meta { margin: 6px 0 4px; }
      .full h3 { font: 700 17px Georgia, serif; margin: 16px 0 6px; }
      .full ul.ing { margin: 0; padding-left: 20px; }
      .full ul.ing li { margin: 3px 0; }
      .full ol.steps { margin: 0; }
      .full .open { font-size: 14px; color: var(--muted); }
      @media (min-width: 720px) { .full .cols { display: grid; grid-template-columns: 2fr 3fr; gap: 28px; } }
      .menu7 { background: #144547; color: #fffaf2; padding: 22px 18px; margin: 32px 0; }
      .menu7 .kick { margin: 0; font-size: 12px; letter-spacing: .18em; text-transform: uppercase; color: #fdba74; font-weight: 600; }
      .menu7 h2 { margin: 6px 0 8px; color: #fffaf2; font-size: clamp(24px, 4.5vw, 30px); line-height: 1.2; }
      .menu7 h2 i { color: #fdba74; }
      .menu7 > p { margin: 0 0 14px; color: #cfe5e3; }
      .days { display: flex; gap: 8px; margin: 0 -18px 18px; padding: 0 18px 6px; list-style: none; overflow-x: auto; scroll-snap-type: x mandatory; }
      .days li { flex: 0 0 136px; scroll-snap-align: start; }
      @media (min-width: 640px) { .days { display: grid; grid-template-columns: repeat(4, 1fr); overflow: visible; margin: 0 0 18px; padding: 0; } }
      .days li { background: rgba(255,255,255,.07); }
      .days img { width: 100%; height: auto; aspect-ratio: 3 / 2; object-fit: cover; display: block; }
      .days span { display: block; padding: 6px 8px 8px; font-size: 13px; line-height: 1.3; }
      .days b { display: block; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: #fdba74; }
      .menu7 .get { background: #fffaf2; color: var(--ink); padding: 16px; max-width: 460px; }
      .menu7 .get h3 { font: 700 18px Georgia, serif; margin: 0 0 10px; }
      .menu7 form { display: grid; gap: 10px; }
      .menu7 label { font-size: 14px; color: var(--muted); }
      .menu7 input { display: block; width: 100%; margin-top: 4px; font: inherit; padding: 12px; border: 1px solid #d6d3d1; background: #fff; }
      .menu7 button { font: 600 18px system-ui, -apple-system, "Segoe UI", sans-serif; background: var(--accent); color: #fff; border: 0; padding: 14px 18px; cursor: pointer; }
      .menu7 button:hover { background: var(--accent-dark); }
      .menu7 button[disabled] { opacity: .6; cursor: default; }
      .menu7 .note { font-size: 13px; color: var(--muted); margin: 0; }
      .menu7 .err { color: #b91c1c; font-size: 14px; margin: 0; }
      .menu7 #g-btn { min-height: 44px; }
      .menu7 .or { display: flex; align-items: center; gap: 12px; margin: 12px 0 2px; font-size: 13px; color: var(--muted); }
      .menu7 .or::before, .menu7 .or::after { content: ""; flex: 1; height: 1px; background: var(--line); }
      .card { position: relative; }
      .card img { height: auto; }
      .buy { border: 2px solid var(--accent); background: var(--card); margin: 32px 0; display: grid; gap: 18px; padding: 20px 18px; }
      @media (min-width: 640px) { .buy { grid-template-columns: 180px 1fr; align-items: start; } }
      .buy img { width: 120px; height: auto; display: block; box-shadow: 0 6px 18px rgba(0,0,0,.18); }
      @media (min-width: 640px) { .buy img { width: 100%; } }
      .buy h2 { margin: 0 0 8px; }
      .buy ul { margin: 0 0 14px; padding-left: 20px; }
      .buy li { margin: 4px 0; }
      .buy .price { font: 700 30px Georgia, serif; color: var(--ink); margin: 0 0 4px; }
      .buy .price s { font-size: 18px; color: var(--muted); font-weight: 400; margin-left: 6px; }
      .buy button { font: 600 18px system-ui, -apple-system, "Segoe UI", sans-serif; background: var(--accent); color: #fff; border: 0; padding: 14px 22px; cursor: pointer; width: 100%; max-width: 360px; }
      .buy button:hover { background: var(--accent-dark); }
      .buy button[disabled] { opacity: .6; cursor: default; }
      .buy .note { font-size: 13px; color: var(--muted); margin: 8px 0 0; }
      .buy .err { color: #b91c1c; font-size: 14px; margin: 8px 0 0; }`;

function fullRecipe(source, messages) {
  const recipe = localizeRecipe(source, 'bg');
  const minutes = Number(recipe.time) || null;
  const nutrition = source.nutrition;
  return `      <article class="full" id="r-${esc(recipe.id.toLowerCase())}">
        <img src="${esc(photo(recipe.image, PHOTO.hero))}" alt="${esc(recipe.title)}" width="1200" height="800" loading="lazy" />
        <div class="in">
          <h2>${esc(recipe.title)}</h2>
          <div class="meta">
            ${minutes ? `<span>${minutes} ${esc(messages.minutes)}</span>` : ''}
            ${recipe.servings ? `<span>${esc(recipe.servings)} ${esc(messages.servings)}</span>` : ''}
            ${nutrition ? `<span>${esc(fill(messages.kcalPerServing, nutrition))}</span>` : ''}
          </div>
          <div class="cols">
            <div><h3>${esc(messages.ingredients)}</h3>
            <ul class="ing">${(recipe.ingredients || []).map((item) => `<li>${esc(item)}</li>`).join('')}</ul></div>
            <div><h3>${esc(messages.steps)}</h3>
            <ol class="steps">${(recipe.steps || []).map((step) => `<li>${esc(step)}</li>`).join('')}</ol></div>
          </div>
          <a class="open" href="${esc(recipePath(recipe, 'bg'))}">Отвори само тази рецепта</a>
        </div>
      </article>
`;
}

function menuOffer() {
  const week = LENTEN_MENU.weeks[MENU_STARTER_WEEK];
  const days = week.days.map((id, index) => ({ label: MENU_DAYS[index], id }))
    .concat({ label: 'Десерт', id: week.dessert })
    .filter(({ id }) => MENU_CARDS[id]);
  return `      <section class="menu7" id="menyu">
        <p class="kick">Коледни пости · до 24 декември</p>
        <h2>Вземи постно меню <i>за 7 дни</i> до Коледа</h2>
        <p>7 постни вечери и десерт, със списък за пазаруване с количества за цялата седмица. Безплатно, без карта.</p>
        <ul class="days">${days.map(({ label, id }) => `<li><img src="${esc(MENU_CARDS[id].image)}" alt="" width="300" height="200" loading="lazy" /><span><b>${esc(label)}</b>${esc(MENU_CARDS[id].title)}</span></li>`).join('')}</ul>
        <div class="get">
          <h3>Къде да ти го запазим?</h3>
${googleClientId() ? `          <div id="g-sign" data-client="${esc(googleClientId())}" hidden><div id="g-btn"></div><p class="or"><span>или с имейл</span></p></div>
` : ''}          <form id="menu-form" novalidate>
            <label>Имейл<input name="email" type="email" required autocomplete="email" inputmode="email" /></label>
            <label>Парола, за да го отваряш пак (поне 8 знака)<input name="password" type="password" required minlength="8" autocomplete="new-password" /></label>
            <button type="submit">Вземи менюто</button>
            <p class="err" id="menu-err" role="alert" hidden></p>
            <p class="note">Без карта и без плащане. Менюто остава в профила ти, на телефона и на компютъра. Имаш профил? <a href="${MENU_APP}">Влез</a>.</p>
          </form>
        </div>
      </section>
`;
}

// The menu sign-up: account (Google or e-mail), then the app with the menu. No trial here.
// Counts: signup_form_view and signup_submit (plan "menu") and menu_signup (how they signed up).
const MENU_LEAD_SCRIPT = `<script>
(function () {
  var form = document.getElementById('menu-form');
  if (!form) return;
  var err = document.getElementById('menu-err');
  function attribution() { try { return JSON.parse(localStorage.getItem('tm_attribution') || 'null'); } catch (e) { return null; } }
  function ev(name, plan) {
    try { return fetch('/api/events', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name, plan: plan, attribution: attribution() }) }).catch(function () {}); } catch (x) { return Promise.resolve(); }
  }
  if ('IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (entries) {
      if (!entries.some(function (e) { return e.isIntersecting; })) return;
      seen.disconnect();
      try { if (sessionStorage.getItem('tm-menu-seen')) return; sessionStorage.setItem('tm-menu-seen', '1'); } catch (x) {}
      ev('signup_form_view', 'menu');
    });
    seen.observe(form);
  }
  function post(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); });
  }
  function fail(html) { err.innerHTML = html; err.hidden = false; form.querySelector('button').disabled = false; }
  function toMenu(how) {
    var go = function () { location.href = '${MENU_APP}'; };
    var t = setTimeout(go, 1500);
    ev('menu_signup', how).then(function () { clearTimeout(t); go(); });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    ev('signup_submit', 'menu');
    err.hidden = true;
    form.querySelector('button').disabled = true;
    post('/api/auth/register', { email: form.email.value, password: form.password.value, attribution: attribution() }).then(function (reg) {
      if (reg.status === 409) return fail('Вече има профил с този имейл. <a href="${MENU_APP}">Влез оттук</a>.');
      if (!reg.ok) return fail((reg.data.error && reg.data.error.message) || reg.data.message || 'Профилът не можа да бъде създаден. Опитай пак.');
      toMenu('email');
    }).catch(function () { fail('Няма връзка. Опитай пак.'); });
  });
  var g = document.getElementById('g-sign');
  if (g && !window.tmPlay) {
    g.hidden = false;
    var gs = document.createElement('script');
    gs.src = 'https://accounts.google.com/gsi/client';
    gs.async = true;
    gs.onload = function () {
      google.accounts.id.initialize({ client_id: g.getAttribute('data-client'), ux_mode: 'popup', callback: function (r) {
        ev('signup_submit', 'menu');
        err.hidden = true;
        post('/api/auth/session', { credential: r.credential, attribution: attribution() }).then(function (res) {
          if (!res.ok) return fail((res.data.error && res.data.error.message) || res.data.message || 'Входът с Google не успя. Опитай пак.');
          toMenu(res.data.created ? 'google' : 'google_login');
        }).catch(function () { fail('Няма връзка. Опитай пак.'); });
      } });
      var box = document.getElementById('g-btn');
      google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'center', locale: 'bg', width: Math.min(400, box.offsetWidth || 300) });
    };
    document.head.appendChild(gs);
  }
})();
</script>`;

// The one-time purchase (server/menuSale.js): the whole menu as a PDF for 2,99 €.
function buySection() {
  return `      <section class="buy" id="kupi">
        <img src="/postno-menu/p-01.jpg" alt="Корица: Постно меню до Коледа" width="180" height="255" loading="lazy" />
        <div>
          <h2>Цялото постно меню до Коледа</h2>
          <ul>
            <li>4 седмици по 7 постни вечери и десерт</li>
            <li>Списък за пазаруване с количества за всяка седмица</li>
            <li>9 ястия за Бъдни вечер</li>
            <li>PDF за печат и за телефона, веднага след плащането</li>
          </ul>
          <p class="price">${MENU_SALE_PRICE}</p>
          <button type="button" id="buy-menu">Купи менюто за ${MENU_SALE_PRICE}</button>
          <p class="err" id="buy-err" role="alert" hidden></p>
          <p class="note">Еднократно плащане, без абонамент. Плащаш с карта, Apple Pay или Google Pay през Stripe. Разписката идва на имейла ти.</p>
        </div>
      </section>
`;
}

// Counts: signup_form_view with plan "buy" (the box seen), checkout_start on the server,
// then "paid" from the Stripe webhook (with the ad click, for the Google Ads upload).
const BUY_SCRIPT = `<script>
(function () {
  var button = document.getElementById('buy-menu');
  if (!button) return;
  var err = document.getElementById('buy-err');
  function attribution() { try { return JSON.parse(localStorage.getItem('tm_attribution') || 'null'); } catch (e) { return null; } }
  function consent() { try { return localStorage.getItem('tm_consent'); } catch (e) { return null; } }
  if ('IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (entries) {
      if (!entries.some(function (e) { return e.isIntersecting; })) return;
      seen.disconnect();
      try { if (sessionStorage.getItem('tm-buy-seen')) return; sessionStorage.setItem('tm-buy-seen', '1'); } catch (x) {}
      try { fetch('/api/events', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'signup_form_view', plan: 'buy', attribution: attribution() }) }); } catch (x) {}
    });
    seen.observe(button);
  }
  button.addEventListener('click', function () {
    button.disabled = true;
    err.hidden = true;
    fetch('/api/billing/checkout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product: '${MENU_SALE.product}', attribution: attribution(), consent: consent() }) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (r) {
        if (r.ok && r.data.url) { location.href = r.data.url; return; }
        throw new Error('checkout');
      })
      .catch(function () { err.textContent = 'Плащането не се отвори. Опитай пак.'; err.hidden = false; button.disabled = false; });
  });
})();
</script>`;

function landingBody({ lenten, card, ordered, count, meals, copy, messages }) {
  const byId = (id) => lenten.find((recipe) => recipe.id.toUpperCase() === id);
  const full = LANDING_FULL_IDS.map(byId).filter((recipe) => recipe && !recipe.locked);
  const fullIds = new Set(full.map((recipe) => recipe.id));
  const rest = ordered.filter((recipe) => !fullIds.has(recipe.id));
  const split = Math.min(3, full.length);
  return `      <section class="l-hero">
        <h1>Постни рецепти до Коледа</h1>
        <p class="lead">${full.length} български постни класики, цели, с продукти и стъпки. Без месо, мляко и яйца. Без регистрация, готви още днес.</p>
        <ul class="jump">${full.map((recipe) => `<li><a href="#r-${esc(recipe.id.toLowerCase())}">${esc(localizeRecipe(recipe, 'bg').title)}</a></li>`).join('')}</ul>
        <a class="menu-cta" href="#menyu">Искаш план за цялата седмица? Вземи постно меню за 7 дни ↓</a>
      </section>
${full.slice(0, split).map((recipe) => fullRecipe(recipe, messages)).join('')}${menuOffer()}${full.slice(split).map((recipe) => fullRecipe(recipe, messages)).join('')}${buySection()}${FESTIVE_TEASER}${topicLinks()}      <h2>${esc(copy.all)} (${count})</h2>
      <div class="filters" role="group" aria-label="${esc(copy.filterLabel)}"><button type="button" data-meal="" aria-pressed="true">${esc(copy.filterAll)} · ${count}</button>${meals.map(([key, total]) => `<button type="button" data-meal="${esc(key)}" aria-pressed="false">${esc(MEAL_TYPES[key].bg)} · ${total}</button>`).join('')}</div>
      <div class="grid" id="all">${[...full, ...rest].map(card).join('')}</div>
      <a class="cta" href="#kupi">Цялото меню до Коледа за ${MENU_SALE_PRICE}</a>
${LENTEN_FILTER_SCRIPT}${MENU_LEAD_SCRIPT}${BUY_SCRIPT}`;
}

export function renderLentenPage(recipes, language) {
  const messages = getMessages(language);
  const copy = LENTEN_COPY[language];
  const lenten = recipes.filter((recipe) => recipe.diets?.plantBased && recipe.availableLanguages?.includes(language));
  const byIds = (ids) => ids.map((id) => lenten.find((recipe) => recipe.id.toUpperCase() === id)).filter(Boolean);
  const picks = byIds(LENTEN_PICKS);
  const lead = [...picks, ...byIds(LENTEN_PHOTO_FIRST)];
  const leadIds = new Set(lead.map((recipe) => recipe.id));
  const ordered = [...lead, ...lenten.filter((recipe) => !leadIds.has(recipe.id))];
  const count = lenten.length;
  const free = lenten.filter((recipe) => !recipe.locked).length;
  const mealKey = (recipe) => String(recipe.mealType || '').toLowerCase();
  const mealCounts = new Map();
  for (const recipe of lenten) {
    const key = mealKey(recipe);
    if (MEAL_TYPES[key]) mealCounts.set(key, (mealCounts.get(key) || 0) + 1);
  }
  const meals = [...mealCounts.entries()].sort((a, b) => b[1] - a[1]);

  const card = (source) => {
    const recipe = localizeRecipe(source, language);
    const tag = recipe.locked
      ? `<em class="tag">${esc(copy.locked)}</em>`
      : `<em class="tag free">${esc(copy.free)}</em>`;
    return `<a class="card" data-meal="${esc(mealKey(source))}" href="${esc(recipePath(recipe, language))}">${tag}<img src="${esc(photo(recipe.image, PHOTO.card))}" alt="" loading="lazy" width="400" height="300" /><span>${esc(recipe.title)}</span></a>`;
  };
  const premiumLink = `/?premium=1&lang=${language}`;
  const body = language === 'bg' ? landingBody({ lenten, card, ordered, count, meals, copy, messages }) : `      <h1>${esc(copy.title)}</h1>
      <p class="lead">${esc(fill(copy.lead, { count }))}</p>
      <section class="box">
        <div class="label">Premium</div>
        <h2 style="margin-top:8px">${esc(copy.boxTitle)}</h2>
        <p style="margin:0">${esc(fill(copy.boxCopy, { free }))}</p>
        <a class="cta" href="${esc(premiumLink)}">${esc(messages.trialCta)}</a>
      </section>
${language === 'bg' ? FESTIVE_TEASER + MENU_TEASER : ''}${language === 'bg' ? topicLinks() : ''}      <h2>${esc(copy.picks)}</h2>
      <div class="grid">${picks.map(card).join('')}</div>
      <h2>${esc(copy.all)} (${count})</h2>
      <div class="filters" role="group" aria-label="${esc(copy.filterLabel)}"><button type="button" data-meal="" aria-pressed="true">${esc(copy.filterAll)} · ${count}</button>${meals.map(([key, total]) => `<button type="button" data-meal="${esc(key)}" aria-pressed="false">${esc(MEAL_TYPES[key][language])} · ${total}</button>`).join('')}</div>
      <div class="grid" id="all">${ordered.map(card).join('')}</div>
      <a class="cta" href="${esc(premiumLink)}">${esc(messages.trialCta)}</a>
${LENTEN_FILTER_SCRIPT}`;

  return layout({
    language,
    title: `${copy.title} · TasteMaster365`,
    description: trimText(fill(copy.description, { count }), 160),
    canonical: LENTEN_PATHS[language],
    pathFor: (code) => LENTEN_PATHS[code],
    languages: LENTEN_LANGUAGES,
    extraStyle: language === 'bg' ? `${LENTEN_STYLE}${TOPIC_LINKS_STYLE}${FULL_RECIPE_STYLE}` : LENTEN_STYLE,
    image: language === 'bg' ? lenten.find((recipe) => recipe.id === LENTEN_HERO_ID)?.image : undefined,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: copy.title,
      inLanguage: language,
      url: `${SITE}${LENTEN_PATHS[language]}`,
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: picks.length,
        itemListElement: picks.map((recipe, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: `${SITE}${recipePath(localizeRecipe(recipe, language), language)}`,
        })),
      },
    },
    body,
  });
}

export function renderSitemap(recipes) {
  const urls = [`${SITE}/`, `${SITE}${FESTIVE_PATH}`, `${SITE}${MENU_PATH}`, ...TOPICS.map((topic) => `${SITE}${topicPath(topic)}`), ...LENTEN_LANGUAGES.map((language) => `${SITE}${LENTEN_PATHS[language]}`)];
  for (const language of SEO_LANGUAGES) {
    urls.push(`${SITE}${hubPath(language)}`);
    for (const recipe of recipes.filter(inLanguage(language))) urls.push(`${SITE}${recipePath(localizeRecipe(recipe, language), language)}`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${esc(url)}</loc></url>`).join('\n')}
</urlset>
`;
}

export function renderNotFound(language) {
  const messages = getMessages(language);
  return layout({
    language,
    title: `${messages.noResults} · TasteMaster365`,
    description: messages.noResults,
    canonical: hubPath(language),
    pathFor: hubPath,
    body: `      <h1>${esc(messages.noResults)}</h1>
      <a class="cta" href="${hubPath(language)}">${esc(messages.allRecipes)}</a>`,
  });
}

// ---- "Постно меню до Коледа" (/bg/postno-menu): landing page for the menu inside the app ----

// The menu lives in the app (?menu=postno); the landing page sends visitors to the free trial.
const MENU_APP_LINK = '/?menu=postno&premium=1&lang=bg';
export const menuSaleOn = (now = Date.now()) => promoActive(now);

const MENU_TEASER = `      <a class="menu-teaser" href="${MENU_PATH}"><img src="/postno-menu/p-01.jpg" alt="" width="76" height="108" loading="lazy" /><div><b>Постно меню до Коледа</b><span>4 седмици вечери, списъци за пазаруване и 9 ястия за Бъдни вечер. <em>В приложението, 7 дни безплатно</em></span></div></a>
`;

const MENU_PAGES = [
  { src: '/postno-menu/p-03.jpg', alt: 'Седмица 1: седем постни вечери и десерт' },
  { src: '/postno-menu/p-04.jpg', alt: 'Списък за пазаруване за седмица 1 с количества' },
  { src: '/postno-menu/p-05.jpg', alt: 'Рецепта: кокосов дал от червена леща със спанак' },
  { src: '/postno-menu/p-43.jpg', alt: 'Бъдни вечер: девет постни ястия' },
];

const MENU_STYLE = `
      :root { --bg: #fffaf2; --card: #ffffff; --ink: #144547; --muted: #5b7476; --line: #e6dccb; --teal: #0e8182; --deep: #144547; }
      main.wrap { max-width: 980px; }
      .m-hero { display: grid; gap: 18px; align-items: center; grid-template-columns: 1fr; margin: 24px 0 8px; }
      .m-cover { width: 100%; max-width: 230px; height: auto; display: block; margin: 0 auto; box-shadow: 0 18px 40px rgba(20,69,71,.28); }
      @media (min-width: 760px) { .m-hero { grid-template-columns: 5fr 6fr; gap: 40px; } .m-cover { max-width: 380px; } }
      .m-kicker { color: var(--teal); font-size: 13px; letter-spacing: .14em; text-transform: uppercase; font-weight: 700; }
      .m-hero h1 { margin: 6px 0 10px; color: var(--deep); }
      .m-hero h1 i { color: var(--accent); }
      .m-lead { font-size: 18px; color: #2f5557; margin: 0 0 18px; }
      .m-price { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; margin: 0 0 12px; }
      .m-price b { font: 700 40px/1 Georgia, serif; color: var(--deep); }
      .m-price s { font-size: 20px; color: var(--muted); }
      .m-price small { display: block; width: 100%; font-size: 14px; color: var(--muted); }
      .m-price span { background: var(--accent); color: #fff; font-size: 13px; font-weight: 700; padding: 3px 10px; letter-spacing: .04em; }
      .m-buy { display: block; text-align: center; background: var(--accent); color: #fff; text-decoration: none; font: 700 21px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif; padding: 18px 20px; border-radius: 12px; box-shadow: 0 8px 20px rgba(234,88,12,.35); }
      .m-buy:hover { background: var(--accent-dark); }
      .m-note { font-size: 14px; color: var(--muted); margin: 10px 0 0; text-align: center; }
      .m-facts { list-style: none; padding: 0; margin: 28px 0; display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
      .m-facts li { background: var(--card); border: 1px solid var(--line); border-left: 4px solid var(--teal); padding: 12px 14px; }
      .m-facts b { display: block; font: 700 20px Georgia, serif; color: var(--deep); }
      .m-pages { display: grid; gap: 14px; grid-template-columns: repeat(2, 1fr); }
      @media (min-width: 760px) { .m-pages { grid-template-columns: repeat(4, 1fr); } }
      .m-pages figure { margin: 0; }
      .m-pages img { width: 100%; height: auto; display: block; border: 1px solid var(--line); box-shadow: 0 6px 16px rgba(20,69,71,.15); background: #fff; }
      .m-pages figcaption { font-size: 13px; color: var(--muted); margin-top: 6px; line-height: 1.35; }
      .m-final { background: var(--deep); color: #fffaf2; padding: 24px 20px; margin: 36px 0 0; text-align: center; }
      .m-final h2 { color: #fffaf2; margin: 0 0 6px; }
      .m-final p { margin: 0 0 16px; color: #cfe5e3; }
      .m-final .m-buy { max-width: 420px; margin: 0 auto; }
      .m-final .m-note { color: #cfe5e3; }
      #menu.sale .only-regular, #menu:not(.sale) .only-sale { display: none; }`;

// The offer switches by date on its own: the server renders today's state and the
// page script re-checks with the visitor's clock (the CDN may hold an older copy).
const MENU_SCRIPT = `<script>
(function () {
  var m = document.getElementById('menu'), now = Date.now();
  m.classList.toggle('sale', ${PROMO_CHECK});
  m.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.m-buy');
    if (!a) return;
    var attribution = null;
    try { attribution = JSON.parse(localStorage.getItem('tm_attribution') || 'null'); } catch (err) {}
    try {
      fetch('/api/events', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'menu_click', plan: m.classList.contains('sale') ? 'trial_promo' : 'trial', attribution: attribution }) });
    } catch (err) {}
  });
})();
</script>`;

const MENU_BUY = `<a class="m-buy" href="${MENU_APP_LINK}">Започни 7 дни безплатно, без карта</a>`;
const MENU_NOTE = '<p class="m-note">Без карта. Ако не добавиш карта, пробата просто спира.</p>';

export function renderMenuPage(now = Date.now()) {
  const sale = menuSaleOn(now);
  const body = `      <div id="menu"${sale ? ' class="sale"' : ''}>
${MENU_SCRIPT}
      <section class="m-hero">
        <img class="m-cover" src="/postno-menu/p-01.jpg" alt="Корица: Постно меню до Коледа" width="1000" height="1415" />
        <div>
          <div class="m-kicker">В приложението TasteMaster365</div>
          <h1>Постно меню <i>до Коледа</i></h1>
          <p class="m-lead">Какво да сготвиш тази вечер, решено за целия пост. Четири седмици постни вечери, готови списъци за пазаруване и трапеза за Бъдни вечер.</p>
          <div class="m-price only-regular"><b>4,99 €</b><small>на месец след 7-те безплатни дни. Или 29,99 € на година.</small></div>
          <div class="m-price only-sale"><b>19,99 €</b><s>29,99 €</s><span>ЧЕРЕН ПЕТЪК 27–30.11</span><small>за цяла година след 7-те безплатни дни, по-малко от 1,70 € на месец. После 29,99 € на година.</small></div>
          ${MENU_BUY}
          ${MENU_NOTE}
        </div>
      </section>
      <h2>Какво има вътре</h2>
      <ul class="m-facts">
        <li><b>4 седмици</b>по 7 постни вечери и един десерт всяка седмица</li>
        <li><b>Списъци за пазаруване</b>за всяка седмица, с точни количества и отметки</li>
        <li><b>9 ястия за Бъдни вечер</b>и списък за трапезата на 24 декември</li>
        <li><b>Снимка, продукти и стъпки</b>за всяка рецепта, направо в телефона</li>
        <li><b>Изцяло постно</b>без месо, мляко, яйца и риба</li>
        <li><b>PDF за печат</b>с всички рецепти, за абонатите</li>
      </ul>
      <h2>Разгледай страниците</h2>
      <div class="m-pages">${MENU_PAGES.map((page) => `<figure><img src="${page.src}" alt="${esc(page.alt)}" width="1000" height="1415" loading="lazy" /><figcaption>${esc(page.alt)}</figcaption></figure>`).join('')}</div>
${topicLinks('Още постни теми')}${FESTIVE_TEASER}      <section class="m-final">
        <h2>Постът е до 24 декември</h2>
        <p>Отвори менюто днес и пазарувай веднъж седмично. Освен него получаваш и всички рецепти в приложението.</p>
        ${MENU_BUY}
        ${MENU_NOTE}
      </section>
      </div>`;

  return layout({
    language: 'bg',
    title: 'Постно меню до Коледа · TasteMaster365',
    description: '4 седмици постни вечери и десерти, списъци за пазаруване с количества и 9 ястия за Бъдни вечер. В приложението TasteMaster365, 7 дни безплатно, без карта.',
    canonical: MENU_PATH,
    image: `${SITE}/postno-menu/og.jpg`,
    pathFor: () => MENU_PATH,
    languages: ['bg'],
    extraStyle: `${MENU_STYLE}${TOPIC_LINKS_STYLE}`,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Постно меню до Коледа',
      description: '4 седмици постни вечери и десерти, списъци за пазаруване и 9 ястия за Бъдни вечер в приложението TasteMaster365.',
      inLanguage: 'bg',
      image: `${SITE}/postno-menu/p-01.jpg`,
      url: `${SITE}${MENU_PATH}`,
    },
    body,
  });
}

// ---- "Празнично меню" (/bg/praznichno-menu): Christmas Eve, Christmas and New Year ----

const FESTIVE_APP_LINK = '/?menu=praznichno&premium=1&lang=bg';
const FESTIVE_BUY = `<a class="m-buy" href="${FESTIVE_APP_LINK}">Започни 7 дни безплатно, без карта</a>`;

// Inline styles, so the same block works on the Lenten, menu and topic pages.
export const FESTIVE_TEASER = `      <a href="${FESTIVE_PATH}" style="display:flex;gap:16px;align-items:center;text-decoration:none;background:#7f1d1d;color:#fffaf2;padding:14px 16px;margin:24px 0"><img src="/praznichno-menu/w300/banica.jpg" alt="" width="76" height="76" loading="lazy" style="width:76px;height:76px;object-fit:cover;flex:none" /><span><b style="display:block;font:700 19px Georgia,serif">Празнично меню за Коледа и Нова година</b><span style="font-size:14px;color:#fde2e2">Бъдни вечер, коледна трапеза и новогодишна вечеря с план по дни и списъци за пазаруване. <em style="font-style:normal;color:#fcd34d;font-weight:600">В приложението, 7 дни безплатно</em></span></span></a>
`;

const FESTIVE_STYLE = `
      .f-cover { width: 100%; height: auto; display: block; aspect-ratio: 3 / 2; object-fit: cover; box-shadow: 0 18px 40px rgba(127,29,29,.25); }
      .f-tab { margin: 36px 0 0; }
      .f-tab h2 { margin-bottom: 4px; }
      .f-date { color: #7f1d1d; font-size: 13px; letter-spacing: .14em; text-transform: uppercase; font-weight: 700; }
      .f-plan { list-style: none; padding: 0; margin: 16px 0 0; display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
      .f-plan li { background: var(--card); border: 1px solid var(--line); border-left: 4px solid #7f1d1d; padding: 10px 14px; font-size: 14px; }
      .f-plan b { display: block; color: #7f1d1d; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; }
      .grid .card small { display: block; padding: 0 10px 10px; color: var(--muted); font-size: 12px; }
      .f-tab .grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
      @media (min-width: 760px) { .f-tab .grid { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); } }`;

function festiveTabs() {
  return FESTIVE_MENU.tabs.map((tab) => (tab.fromLenten
    ? { ...tab, dishes: LENTEN_MENU.badni.dishes.map((id, index) => ({ label: `Ястие ${index + 1}`, id })) }
    : tab));
}

export function renderFestivePage(recipes) {
  const byId = new Map(recipes.map((recipe) => [recipe.id.toUpperCase(), recipe]));
  const card = ({ label, id }) => {
    const source = byId.get(id.toUpperCase());
    if (!source) return '';
    const recipe = localizeRecipe(source, 'bg');
    return `<a class="card" href="${esc(recipePath(recipe, 'bg'))}"><img src="${esc(photo(recipe.image, PHOTO.card))}" alt="" loading="lazy" width="400" height="300" /><span>${esc(recipe.title)}</span><small>${esc(label)}</small></a>`;
  };
  const sections = festiveTabs().map((tab) => `      <section class="f-tab">
        <div class="f-date">${esc(tab.date)}</div>
        <h2>${esc(tab.label)}</h2>
        <p>${esc(tab.intro)}</p>
        <div class="grid">${tab.dishes.map(card).join('')}</div>
${tab.plan ? `        <ol class="f-plan">${tab.plan.map((step) => `<li><b>${esc(step.when)}</b>${step.items.map(esc).join(' ')}</li>`).join('')}</ol>
` : ''}      </section>`).join('\n');

  const body = `      <div id="menu">
${MENU_SCRIPT}
      <section class="m-hero">
        <img class="f-cover" src="/praznichno-menu/banica.jpg" alt="Баница с късмети за Нова година" width="1200" height="800" />
        <div>
          <div class="m-kicker">В приложението TasteMaster365</div>
          <h1>Празнично меню <i>за Коледа и Нова година</i></h1>
          <p class="m-lead">Бъдни вечер, коледна трапеза и новогодишна вечеря за 6 до 8 души. Какво да сготвиш, кога да го приготвиш и какво да купиш, събрано на едно място.</p>
          <div class="m-price only-regular"><b>4,99 €</b><small>на месец след 7-те безплатни дни. Или 29,99 € на година.</small></div>
          <div class="m-price only-sale"><b>19,99 €</b><s>29,99 €</s><span>ЧЕРЕН ПЕТЪК 27–30.11</span><small>за цяла година след 7-те безплатни дни, по-малко от 1,70 € на месец. После 29,99 € на година.</small></div>
          ${FESTIVE_BUY}
          ${MENU_NOTE}
        </div>
      </section>
      <ul class="m-facts">
        <li><b>3 празнични трапези</b>Бъдни вечер, Коледа и Нова година</li>
        <li><b>План по дни</b>какво се прави предния ден и какво в деня на празника</li>
        <li><b>Списъци за пазаруване</b>с количества за 8 души и отметки в телефона</li>
        <li><b>Баница с късмети</b>сарми, пуйка с кисело зеле, руска салата и „Снежанка“</li>
      </ul>
${sections}
      <section class="m-final">
        <h2>Празниците идват бързо</h2>
        <p>Отвори менюто днес и пазарувай спокойно. Освен него получаваш и всички рецепти в приложението.</p>
        ${FESTIVE_BUY}
        ${MENU_NOTE}
      </section>
      </div>`;

  return layout({
    language: 'bg',
    title: 'Празнично меню за Коледа и Нова година · TasteMaster365',
    description: 'Меню за Бъдни вечер, Коледа и Нова година: баница с късмети, сарми, пуйка с кисело зеле, руска салата. План по дни и списъци за пазаруване за 8 души.',
    canonical: FESTIVE_PATH,
    image: `${SITE}/praznichno-menu/banica.jpg`,
    pathFor: () => FESTIVE_PATH,
    languages: ['bg'],
    extraStyle: `${MENU_STYLE}${FESTIVE_STYLE}`,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Празнично меню за Коледа и Нова година',
      description: 'Меню за Бъдни вечер, Коледа и Нова година с план по дни и списъци за пазаруване в приложението TasteMaster365.',
      inLanguage: 'bg',
      image: `${SITE}/praznichno-menu/banica.jpg`,
      url: `${SITE}${FESTIVE_PATH}`,
    },
    body,
  });
}

// ---- Bulgarian topic pages (/bg/postni-supi and the rest, see server/topics.js) ----

const TOPIC_LINKS_STYLE = `
      .topics { margin: 24px 0; }
      .topics h2 { margin: 0 0 10px; }
      .topics ul { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: 8px; }
      .topics a { display: inline-block; border: 1px solid var(--line); background: var(--card); padding: 6px 12px; font-size: 14px; text-decoration: none; border-radius: 999px; }
      .topics a:hover { border-color: var(--accent); color: var(--accent-dark); }`;

function topicLinks(heading = 'Постни рецепти по теми', current = null) {
  const items = TOPICS.filter((topic) => topic.slug !== current)
    .map((topic) => `<li><a href="${topicPath(topic)}">${esc(topic.nav)}</a></li>`).join('');
  return `      <nav class="topics" aria-label="${esc(heading)}"><h2>${esc(heading)}</h2><ul>${items}</ul></nav>
`;
}

const TOPIC_STYLE = `${TOPIC_LINKS_STYLE}
      .crumbs { font-size: 13px; color: var(--muted); margin-top: 18px; }
      .crumbs a { color: var(--muted); }
      .intro p { margin: 0 0 12px; color: #44403c; }
      .card .time { display: block; padding: 0 10px 10px; margin-top: -6px; font-size: 12px; color: var(--muted); }
      .menu-box { display: flex; gap: 16px; align-items: center; text-decoration: none; background: #144547; color: #fffaf2; padding: 14px 16px; margin: 28px 0; }
      .menu-box img { width: 70px; height: auto; flex: none; box-shadow: 0 4px 12px rgba(0,0,0,.3); }
      .menu-box b { display: block; font: 700 19px Georgia, serif; }
      .menu-box span { font-size: 14px; color: #cfe5e3; }
      .menu-box em { font-style: normal; color: #fdba74; font-weight: 600; }`;

const MENU_BOX = `      <a class="menu-box" href="${MENU_PATH}"><img src="/postno-menu/p-01.jpg" alt="" width="70" height="99" loading="lazy" /><div><b>Постно меню до Коледа</b><span>4 седмици вечери, списъци за пазаруване и 9 ястия за Бъдни вечер. <em>7 дни безплатно, без карта</em></span></div></a>
`;

export function renderTopicPage(recipes, slug) {
  const topic = findTopic(slug);
  if (!topic) return null;
  const byId = new Map(recipes.map((recipe) => [recipe.id.toUpperCase(), recipe]));
  const picked = topic.ids.map((id) => byId.get(id)).filter(Boolean).map((recipe) => localizeRecipe(recipe, 'bg'));
  const path = topicPath(topic);
  const card = (recipe) => {
    const minutes = Number(recipe.time) || null;
    return `<a class="card" href="${esc(recipePath(recipe, 'bg'))}"><img src="${esc(photo(recipe.image, PHOTO.card))}" alt="" loading="lazy" width="400" height="300" /><span>${esc(recipe.title)}</span>${minutes ? `<small class="time">${minutes} мин.</small>` : ''}</a>`;
  };
  const body = `      <nav class="crumbs" aria-label="Навигация"><a href="/?lang=bg">Начало</a> › <a href="${LENTEN_PATHS.bg}">Постни рецепти</a> › ${esc(topic.h1)}</nav>
      <h1>${esc(topic.h1)}</h1>
      <div class="intro">${topic.intro.map((paragraph) => `<p>${esc(paragraph)}</p>`).join('')}</div>
${topic.slug === 'badni-vecher' ? FESTIVE_TEASER : ''}${MENU_BOX}      <h2>Рецепти (${picked.length})</h2>
      <div class="grid">${picked.map(card).join('')}</div>
${topicLinks('Още теми', topic.slug)}      <p><a class="cta" href="${LENTEN_PATHS.bg}">Всички постни рецепти</a></p>`;

  return layout({
    language: 'bg',
    title: topic.title,
    description: topic.description,
    canonical: path,
    image: picked[0]?.image,
    pathFor: () => path,
    languages: ['bg'],
    extraStyle: TOPIC_STYLE,
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: topic.h1,
        description: topic.description,
        inLanguage: 'bg',
        url: `${SITE}${path}`,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: picked.length,
          itemListElement: picked.map((recipe, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${SITE}${recipePath(recipe, 'bg')}`,
            name: recipe.title,
          })),
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Начало', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Постни рецепти', item: `${SITE}${LENTEN_PATHS.bg}` },
          { '@type': 'ListItem', position: 3, name: topic.h1, item: `${SITE}${path}` },
        ],
      },
    ],
    body,
  });
}

// ---- /bg/postno-menu/gotovo: after the one-time purchase ----
export function renderMenuThanks(purchase) {
  const paid = Boolean(purchase?.paid);
  const body = paid ? `      <h1>Благодарим! Менюто е твое.</h1>
      <p class="lead">Постно меню до Коледа: 4 седмици вечери, списъци за пазаруване и 9 ястия за Бъдни вечер.</p>
      <a class="cta" href="${esc(MENU_SALE.pdf)}" target="_blank" rel="noopener">Отвори менюто (PDF)</a>
      <p>Запази тази страница или линка към PDF-а. Разписката от Stripe идва на имейла ти.</p>
      <p><a href="/bg/postni-recepti">Обратно към постните рецепти</a></p>`
    : `      <h1>Плащането още не е потвърдено</h1>
      <p class="lead">Ако си платил, опресни страницата след минута. Ако нещо не е наред, пиши ни на имейла от разписката.</p>
      <p><a href="/bg/postni-recepti#kupi">Обратно към менюто</a></p>`;
  return layout({
    language: 'bg',
    title: 'Постно меню до Коледа · TasteMaster365',
    description: 'Постно меню до Коледа: 4 седмици вечери, списъци за пазаруване и 9 ястия за Бъдни вечер.',
    canonical: MENU_SALE.thanksPath,
    pathFor: () => MENU_SALE.thanksPath,
    languages: ['bg'],
    noindex: true,
    body,
  });
}
