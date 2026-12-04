import { googleClientId } from './google.js';
import { catalogForAccess } from './recipes.js';
import { getMessages, localizeRecipe } from '../src/i18n.js';
import { TOPICS, findTopic, topicPath } from './topics.js';
import { photo, PHOTO } from '../src/photo.js';
import FESTIVE_MENU from '../src/data/praznichno-menu.json' with { type: 'json' };
import LENTEN_MENU from '../src/data/postno-menu.json' with { type: 'json' };
import { MENU_SALE } from './menuSale.js';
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
// cta_click: a button or invitation with data-cta was pressed (its name goes in plan, the page in ref).
const CTA_SCRIPT = "document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-cta]');if(!b)return;try{var a=JSON.parse(localStorage.getItem('tm_attribution')||'null');fetch('/api/events',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'cta_click',plan:b.getAttribute('data-cta'),page:location.pathname,attribution:a})}).catch(function(){});}catch(x){}},true);";
const APP_LINK_SCRIPT = "document.addEventListener('DOMContentLoaded',function(){try{var a=JSON.parse(localStorage.getItem('tm_attribution')||'null');if(!a)return;var q=['gclid','gbraid','wbraid'].filter(function(k){return a[k];}).map(function(k){return k+'='+encodeURIComponent(a[k]);}).join('&');if(!q)return;document.querySelectorAll('a[href^=\"/?\"]').forEach(function(l){l.setAttribute('href',l.getAttribute('href')+'&'+q);});}catch(e){}});";
// Remembers the ad click; a new click (not a reload of the same one) is logged as ad_landing,
// so the funnel shows how many Google Ads clicks reached the site with a click id.
const ATTRIBUTION_SCRIPT = "(function(){try{var p=new URLSearchParams(location.search),k='tm_attribution',f=['gclid','gbraid','wbraid','utm_source','utm_medium','utm_campaign'],o={},n=0;f.forEach(function(x){var v=p.get(x);if(v){o[x]=v.slice(0,200);n++;}});if(!n)return;var s=localStorage.getItem(k),c=o.gclid||o.gbraid||o.wbraid;if(s&&!c)return;if(s&&c){var t=JSON.parse(s);if((t.gclid||t.gbraid||t.wbraid)===c)return;}o.landing=location.pathname.slice(0,200);o.at=new Date().toISOString();localStorage.setItem(k,JSON.stringify(o));if(c)fetch('/api/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'ad_landing',attribution:o}),keepalive:true}).catch(function(){});}catch(e){}})();";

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
    <script>${ATTRIBUTION_SCRIPT}${APP_LINK_SCRIPT}${CTA_SCRIPT}</script>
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
      footer .langs { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-bottom: 10px; }${extraStyle}
    </style>
  </head>
  <body>
    <header><div class="wrap">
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
${signup ? `${saveButton(recipe)}${saveSheet()}` : `      <a class="cta" href="${esc(appLink)}">${esc(messages.openInApp)}</a>`}`;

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
    extraStyle: signup ? SAVE_STYLE : '',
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
  var form = document.getElementById('offer-form');
  if (!form) return;
  // Where people drop off: the box came into view (once per visit) and the button was pressed.
  // The page can say where it is and which menu the new account opens (data-kind, data-menu).
  var kind = form.getAttribute('data-kind') || (location.pathname.indexOf('/recipe/') > 0 ? 'recipe' : 'landing');
  var menu = form.getAttribute('data-menu') || 'postno';
  var appUrl = '/?menu=' + menu + '&lang=bg';
  // "Запази рецептата": the recipe to save (set when the sheet opens) and where to land.
  function recipe() { return form.getAttribute('data-recipe'); }
  function target() { return recipe() ? '/?recipe=' + encodeURIComponent(recipe()) + '&lang=bg' : appUrl; }
  window.tmSaveRecipe = function (id) {
    try { sessionStorage.setItem('tm-saved-recipe', id); } catch (x) {}
    return post('/api/auth/me', { favorite: id }).catch(function () {});
  };
  function saveFirst() { return recipe() ? window.tmSaveRecipe(recipe()) : Promise.resolve(); }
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
      if (reg.status === 409) return fail('Вече има профил с този имейл. <a href="' + (recipe() ? target() : '/?premium=1&menu=' + menu + '&lang=bg') + '">Влез оттук</a>.');
      if (!reg.ok) return fail((reg.data.error && reg.data.error.message) || reg.data.message || 'Профилът не можа да бъде създаден. Опитай пак.');
      return saveFirst().then(function () { return startTrial(reg.data.user, a); });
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
      try { if (!recipe()) sessionStorage.setItem('tm-after-premium', menu); } catch (x) {}
      location.href = c.ok && c.data.url ? c.data.url : target();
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
          return saveFirst().then(function () {
            if (res.data.created) return startTrial(res.data.user, a);
            location.href = target();
          });
        }).catch(function () { fail('Няма връзка. Опитай пак.'); });
      } });
      var box = document.getElementById('g-btn');
      var draw = function () { google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'center', locale: 'bg', width: Math.min(400, box.offsetWidth || 300) }); };
      // A form that opens on a button (/bg/badni-vecher) gets the Google button once it is visible.
      if (box.offsetWidth) draw(); else document.addEventListener('tm-form-open', draw, { once: true });
      // The menu invitation on the recipe pages has its own Google button, in plain view.
      document.querySelectorAll('[data-g-extra]').forEach(function (el) {
        el.hidden = false;
        google.accounts.id.renderButton(el, { theme: 'filled_blue', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'center', locale: 'bg', width: Math.min(400, el.offsetWidth || 300) });
      });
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

// "Запази рецептата" (02.12.2026, Спас: first more people, sales later). Under every free
// recipe a button saves it to the account's Favourites. Without an account it opens a sheet:
// Google in one tap, or email and password. The new account also gets the 7-day trial
// (quietly, no offer), so Google Ads counts every new account. Signed-in visitors save at once.
export const SAVE_STYLE = `${OFFER_STYLE}
      .save-btn { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; max-width: 420px; margin: 18px 0 4px; font: 600 18px system-ui, -apple-system, "Segoe UI", sans-serif; background: var(--accent); color: #fff; border: 0; padding: 14px 18px; cursor: pointer; }
      .save-btn:hover { background: var(--accent-dark); }
      .save-btn svg { width: 20px; height: 20px; }
      .save-sub { font-size: 13px; color: var(--muted); margin: 0 0 14px; max-width: 420px; text-align: center; }
      .sheet { position: fixed; inset: 0; z-index: 50; background: rgba(28,25,23,.5); display: flex; align-items: flex-end; justify-content: center; }
      .sheet[hidden] { display: none; }
      .sheet .offer { position: relative; width: 100%; max-width: 460px; margin: 0; border: 0; border-radius: 16px 16px 0 0; max-height: 92vh; overflow-y: auto; }
      @media (min-width: 720px) { .sheet { align-items: center; } .sheet .offer { border-radius: 12px; } }
      .sheet .x { position: absolute; top: 8px; right: 8px; width: 40px; height: 40px; border: 0; background: none; font-size: 26px; line-height: 1; color: var(--muted); cursor: pointer; padding: 0; }
      .sheet h2 { padding-right: 36px; }`;

const HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6a5 5 0 1 1 7.5 6.6z"/></svg>';

function saveButton(recipe) {
  return `          <button type="button" class="save-btn" data-save-recipe="${esc(recipe.id.toUpperCase())}" data-title="${esc(recipe.title)}" data-cta="save-recipe">${HEART}Запази рецептата</button>
          <p class="save-sub">Безплатно, с Google или имейл</p>
`;
}

function saveSheet() {
  return `      <div class="sheet" id="save-sheet" hidden>
        <section class="offer" role="dialog" aria-modal="true" aria-labelledby="save-title">
          <button type="button" class="x" id="save-x" aria-label="Затвори">×</button>
          <h2 id="save-title">Запази рецептата</h2>
          <p id="save-text">Отива в твоите Любими в TasteMaster365. Профилът е безплатен.</p>
${googleClientId() ? `          <div class="gsign" id="g-sign" data-client="${esc(googleClientId())}" hidden><div id="g-btn"></div><p class="or"><span>или с имейл</span></p></div>
` : ''}          <form id="offer-form" data-kind="save" novalidate>
            <label>Имейл<input name="email" type="email" required autocomplete="email" inputmode="email" /></label>
            <label>Парола, поне 8 знака<input name="password" type="password" required minlength="8" autocomplete="new-password" /></label>
            <button type="submit" id="save-submit">Запази</button>
            <p class="err" id="offer-err" role="alert" hidden></p>
            <p class="note">Имаш профил? <a id="save-login" href="/?lang=bg">Влез</a>.</p>
          </form>
        </section>
      </div>
${SAVE_SCRIPT}`;
}

// A signed-in visitor saves right away; anyone else gets the sheet. The form remembers
// which recipe (data-recipe), and the sign-up script saves it after the account is made.
const SAVE_SCRIPT = `<script>
(function () {
  var sheet = document.getElementById('save-sheet');
  var form = document.getElementById('offer-form');
  var opened = false;
  var signedIn = fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return Boolean(d && d.user); }).catch(function () { return false; });
  // Closed without saving: the next sign-up (say, from the menu invitation) is not for that recipe.
  function close() { sheet.hidden = true; document.body.style.overflow = ''; form.removeAttribute('data-recipe'); }
  function show(title, text, submit, login) {
    document.getElementById('save-title').textContent = title;
    document.getElementById('save-text').textContent = text;
    document.getElementById('save-submit').textContent = submit;
    document.getElementById('save-login').href = login;
    sheet.hidden = false;
    document.body.style.overflow = 'hidden';
    if (!opened) { opened = true; document.dispatchEvent(new Event('tm-form-open')); }
  }
  document.getElementById('save-x').addEventListener('click', close);
  sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) close(); });
  document.querySelectorAll('[data-save-recipe]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.getAttribute('data-save-recipe');
      signedIn.then(function (yes) {
        if (yes) return window.tmSaveRecipe(id).then(function () { location.href = '/?recipe=' + encodeURIComponent(id) + '&lang=bg'; });
        form.setAttribute('data-recipe', id);
        show('Запази „' + b.getAttribute('data-title') + '“', 'Отива в твоите Любими в TasteMaster365. Профилът е безплатен.', 'Запази', '/?recipe=' + encodeURIComponent(id) + '&lang=bg');
      });
    });
  });
  // The menu invitation: the same form, for the Lenten menu (the new account opens it).
  document.querySelectorAll('[data-menu-invite]').forEach(function (b) {
    b.addEventListener('click', function () {
      signedIn.then(function (yes) {
        if (yes) { location.href = '/?menu=postno&lang=bg'; return; }
        form.removeAttribute('data-recipe');
        show('Отвори постното меню', '7 дни безплатно, без карта. Ако не добавиш карта, пробата просто спира.', 'Отвори менюто', '/?menu=postno&premium=1&lang=bg');
      });
    });
  });
})();
</script>`;

// The Lenten menu invitation on the recipe pages (04.12.2026). Until then the only reason
// to make an account was "Запази рецептата", and nobody did: the page already gives the
// recipe. The box offers what the page does not: the whole fast planned, with shopping
// lists. Google in one tap right in the box; email opens the sheet in menu mode.
const MENU_INVITE_STYLE = `
      .invite { background: #134e4a; color: #f0fdfa; padding: 22px 20px; margin: 28px 0; border-radius: 4px; }
      .invite .k { font: 700 12px system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; color: #fcd34d; margin: 0 0 6px; }
      .invite h2 { color: #fff; margin: 0 0 10px; }
      .invite ul { margin: 0 0 16px; padding-left: 20px; }
      .invite li { margin: 4px 0; }
      .invite .g { min-height: 44px; max-width: 400px; margin: 0 0 10px; }
      .invite .g[hidden] { display: none; }
      .invite .mail { display: block; width: 100%; max-width: 400px; font: 600 17px system-ui, -apple-system, "Segoe UI", sans-serif; background: transparent; color: #fff; border: 1px solid #99f6e4; padding: 11px 16px; cursor: pointer; }
      .invite .mail:hover { background: rgba(255,255,255,.08); }
      .invite .n { font-size: 13px; color: #ccfbf1; margin: 10px 0 0; }`;

function menuInvite() {
  return `      <section class="invite" aria-labelledby="invite-title">
        <p class="k">Постно меню до Коледа</p>
        <h2 id="invite-title">Какво да сготвиш до 24 декември, вече е решено</h2>
        <ul>
          <li>4 седмици постни вечери и десерт всяка седмица</li>
          <li>Списък за пазаруване за всяка седмица, с количества</li>
          <li>9 ястия за Бъдни вечер</li>
        </ul>
${googleClientId() ? '        <div class="g" data-g-extra hidden></div>\n' : ''}        <button type="button" class="mail" data-menu-invite data-cta="menu-invite">Продължи с имейл</button>
        <p class="n">7 дни безплатно, без карта. Ако не добавиш карта, пробата просто спира.</p>
      </section>
`;
}

// ---- /bg/postni-recepti for Google Ads (30.11.2026): as simple as it gets ----
// Six whole recipes, no account and no offer; one button to the app's Lenten recipes.
export const LANDING_FULL_IDS = ['XM-C014', 'XM-C013', 'PB-C038', 'PB-C122', 'BR-C018', 'PB-C102'];

const FULL_RECIPE_STYLE = `
      .l-hero { margin: 20px 0 4px; }
      .l-hero h1 { margin: 0 0 8px; }
      .l-hero .lead { margin: 0 0 14px; }
      .jump { display: flex; gap: 8px; margin: 0 -16px 8px; padding: 0 16px 4px; list-style: none; overflow-x: auto; }
      .jump li { flex: none; }
      .jump a { display: inline-block; white-space: nowrap; font-size: 14px; border: 1px solid var(--line); background: var(--card); padding: 4px 12px; border-radius: 999px; text-decoration: none; }
      @media (min-width: 720px) { .jump { flex-wrap: wrap; overflow: visible; margin: 0 0 8px; padding: 0; } }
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
      .more-app { text-align: center; margin: 8px 0 32px; }
      .card { position: relative; }
      .card img { height: auto; }`;

function fullRecipe(source, messages, { save = false } = {}) {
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
${save ? saveButton(recipe) : ''}          <a class="open" href="${esc(recipePath(recipe, 'bg'))}">Отвори само тази рецепта</a>
        </div>
      </article>
`;
}





function landingBody({ lenten, messages }) {
  const byId = (id) => lenten.find((recipe) => recipe.id.toUpperCase() === id);
  const full = LANDING_FULL_IDS.map(byId).filter((recipe) => recipe && !recipe.locked);
  return `      <section class="l-hero">
        <h1>Постни рецепти до Коледа</h1>
        <p class="lead">${full.length} български постни класики, цели, с продукти и стъпки. Без месо, мляко и яйца. Без регистрация, готви още днес.</p>
        <ul class="jump">${full.map((recipe) => `<li><a href="#r-${esc(recipe.id.toLowerCase())}">${esc(localizeRecipe(recipe, 'bg').title)}</a></li>`).join('')}</ul>
      </section>
${full.map((recipe, index) => fullRecipe(recipe, messages, { save: true }) + (index === 0 ? menuInvite() : '')).join('')}${saveSheet()}${LANDING_SCRIPT}`;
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
  const body = language === 'bg' ? landingBody({ lenten, messages }) : `      <h1>${esc(copy.title)}</h1>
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
    extraStyle: language === 'bg' ? `${LENTEN_STYLE}${TOPIC_LINKS_STYLE}${FULL_RECIPE_STYLE}${SAVE_STYLE}${MENU_INVITE_STYLE}` : LENTEN_STYLE,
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

// ---- Sitemaps (03.12.2026): an index at /sitemap.xml, one map for the fixed pages and one
// per language for its recipes (with the language's hub), every address with <lastmod>.
// lastmod is the last change of what the page shows: a recipe's own date from the sheet
// (updated_at / created_at) when it is later, else the day its page last changed for all
// recipes (11.07 the pages, 28.11 calories and macros on every recipe page).
const RECIPE_PAGES_ADDED = '2026-11-07';
const NUTRITION_ADDED = '2026-11-28';
// The fixed pages: the date of their last visible change (git history of server/seo.js).
const PAGE_DATES = {
  [FESTIVE_PATH]: '2026-12-02',
  [MENU_PATH]: '2026-12-02',
  '/bg/postni-recepti': '2026-12-02',
  '/en/lenten-recipes': '2026-11-18',
  '/bg/nikulden': '2026-12-03',
  topic: '2026-11-19',
  'topic:badni-vecher': '2026-12-01',
};
export const SITEMAP_PARTS = ['pages', ...SEO_LANGUAGES];

const day = (value) => {
  const time = Date.parse(value || '');
  return Number.isNaN(time) ? '' : new Date(time).toISOString().slice(0, 10);
};
const latest = (dates) => dates.filter(Boolean).sort().at(-1) || '';

export function recipeLastmod(recipe) {
  return latest([day(recipe.updatedAt), day(recipe.createdAt), recipe.nutrition ? NUTRITION_ADDED : RECIPE_PAGES_ADDED]);
}

export function sitemapEntries(recipes) {
  const parts = Object.fromEntries(SITEMAP_PARTS.map((part) => [part, []]));
  for (const language of SEO_LANGUAGES) {
    const entries = recipes.filter(inLanguage(language))
      .map((recipe) => ({ loc: `${SITE}${recipePath(localizeRecipe(recipe, language), language)}`, lastmod: recipeLastmod(recipe) }));
    parts[language] = [{ loc: `${SITE}${hubPath(language)}`, lastmod: latest(entries.map((entry) => entry.lastmod)) || RECIPE_PAGES_ADDED }, ...entries];
  }
  const everything = latest(SEO_LANGUAGES.flatMap((language) => parts[language].map((entry) => entry.lastmod)));
  parts.pages = [
    { loc: `${SITE}/`, lastmod: latest([everything, ...Object.values(PAGE_DATES)]) },
    { loc: `${SITE}${FESTIVE_PATH}`, lastmod: PAGE_DATES[FESTIVE_PATH] },
    { loc: `${SITE}${MENU_PATH}`, lastmod: PAGE_DATES[MENU_PATH] },
    { loc: `${SITE}/bg/nikulden`, lastmod: PAGE_DATES['/bg/nikulden'] },
    ...TOPICS.map((topic) => ({ loc: `${SITE}${topicPath(topic)}`, lastmod: PAGE_DATES[`topic:${topic.slug}`] || PAGE_DATES.topic })),
    ...LENTEN_LANGUAGES.map((language) => ({ loc: `${SITE}${LENTEN_PATHS[language]}`, lastmod: PAGE_DATES[LENTEN_PATHS[language]] || PAGE_DATES.topic })),
  ];
  return parts;
}

export const sitemapPath = (part) => `/sitemap-${part}.xml`;

// The index (/sitemap.xml) when no part is given, else that part's <urlset>; null for an unknown part.
export function renderSitemap(recipes, part = null) {
  const parts = sitemapEntries(recipes);
  if (!part) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${SITEMAP_PARTS.map((name) => `  <sitemap><loc>${SITE}${sitemapPath(name)}</loc><lastmod>${latest(parts[name].map((entry) => entry.lastmod))}</lastmod></sitemap>`).join('\n')}
</sitemapindex>
`;
  }
  if (!parts[part]) return null;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${parts[part].map((entry) => `  <url><loc>${esc(entry.loc)}</loc><lastmod>${entry.lastmod}</lastmod></url>`).join('\n')}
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
      .m-final .m-note { color: #cfe5e3; }`;

// menu_click: a buy button on the menu pages (it opens the app's trial dialog).
const MENU_SCRIPT = `<script>
(function () {
  var m = document.getElementById('menu');
  m.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.m-buy');
    if (!a) return;
    var attribution = null;
    try { attribution = JSON.parse(localStorage.getItem('tm_attribution') || 'null'); } catch (err) {}
    try {
      fetch('/api/events', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'menu_click', plan: 'trial', attribution: attribution }) });
    } catch (err) {}
  });
})();
</script>`;

const MENU_NOTE = '<p class="m-note">Без карта. Ако не добавиш карта, пробата просто спира.</p>';

// The buy button opens the sign-up right on the page (04.12.2026): Google in one tap, or
// email and password, no name. The account starts the 7-day trial and opens the menu in
// the app. Before, the button went to the app's price dialog and then a 3-field form,
// and nobody got through. Signed-in visitors (and pages without JS) still go to the app.
function menuSheet() {
  return `      <div class="sheet" id="menu-sheet" hidden>
        <section class="offer" role="dialog" aria-modal="true" aria-labelledby="menu-sheet-title">
          <button type="button" class="x" id="menu-sheet-x" aria-label="Затвори">×</button>
          <h2 id="menu-sheet-title">Отвори постното меню</h2>
          <p>7 дни безплатно, без карта. Ако не добавиш карта, пробата просто спира.</p>
${googleClientId() ? `          <div class="gsign" id="g-sign" data-client="${esc(googleClientId())}" hidden><div id="g-btn"></div><p class="or"><span>или с имейл</span></p></div>
` : ''}          <form id="offer-form" data-kind="menu" data-menu="postno" novalidate>
            <label>Имейл<input name="email" type="email" required autocomplete="email" inputmode="email" /></label>
            <label>Парола, поне 8 знака<input name="password" type="password" required minlength="8" autocomplete="new-password" /></label>
            <button type="submit">Отвори менюто</button>
            <p class="err" id="offer-err" role="alert" hidden></p>
            <p class="note">Имаш профил? <a href="${MENU_APP_LINK.replace(/&/g, '&amp;')}">Влез</a>.</p>
          </form>
        </section>
      </div>
${MENU_SHEET_SCRIPT}${LANDING_SCRIPT}`;
}

const MENU_SHEET_SCRIPT = `<script>
(function () {
  var sheet = document.getElementById('menu-sheet');
  if (!sheet) return;
  var opened = false;
  var signedIn = fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return Boolean(d && d.user); }).catch(function () { return false; });
  var known = null;
  signedIn.then(function (yes) { known = yes; });
  function close() { sheet.hidden = true; document.body.style.overflow = ''; }
  document.getElementById('menu-sheet-x').addEventListener('click', close);
  sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) close(); });
  document.querySelectorAll('a.m-buy').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (known === true) return;
      e.preventDefault();
      signedIn.then(function (yes) {
        if (yes) { location.href = a.href; return; }
        sheet.hidden = false;
        document.body.style.overflow = 'hidden';
        if (!opened) { opened = true; document.dispatchEvent(new Event('tm-form-open')); }
      });
    });
  });
})();
</script>`;

// The menu lives in the app (?menu=postno); the page sends visitors to the free trial.
const MENU_APP_LINK = '/?menu=postno&premium=1&lang=bg';
const MENU_BUY = `<a class="m-buy" href="${MENU_APP_LINK}">Започни 7 дни безплатно, без карта</a>`;

export function renderMenuPage() {
  const body = `      <div id="menu">
${MENU_SCRIPT}
      <section class="m-hero">
        <img class="m-cover" src="/postno-menu/w/p-01-460.webp" srcset="/postno-menu/w/p-01-460.webp 460w, /postno-menu/w/p-01-760.webp 760w" sizes="(min-width: 760px) 380px, 230px" alt="Корица: Постно меню до Коледа" width="1000" height="1415" fetchpriority="high" />
        <div>
          <div class="m-kicker">В приложението TasteMaster365</div>
          <h1>Постно меню <i>до Коледа</i></h1>
          <p class="m-lead">Какво да сготвиш тази вечер, решено за целия пост. Четири седмици постни вечери, готови списъци за пазаруване и трапеза за Бъдни вечер.</p>
          <div class="m-price"><b>4,99 €</b><small>на месец след 7-те безплатни дни. Или 29,99 € на година.</small></div>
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
      <div class="m-pages">${MENU_PAGES.map((page) => `<figure><img src="${page.src.replace(/^\/postno-menu\/(p-\d+)\.jpg$/, '/postno-menu/w/$1-480.webp')}" alt="${esc(page.alt)}" width="1000" height="1415" loading="lazy" /><figcaption>${esc(page.alt)}</figcaption></figure>`).join('')}</div>
${topicLinks('Още постни теми')}${FESTIVE_TEASER}      <section class="m-final">
        <h2>Постът е до 24 декември</h2>
        <p>Отвори менюто днес и пазарувай веднъж седмично. Освен него получаваш и всички рецепти в приложението.</p>
        ${MENU_BUY}
        ${MENU_NOTE}
      </section>
${menuSheet()}      </div>`;

  return layout({
    language: 'bg',
    title: 'Постно меню до Коледа · TasteMaster365',
    description: '4 седмици постни вечери и десерти, списъци за пазаруване с количества и 9 ястия за Бъдни вечер. В приложението TasteMaster365, 7 дни безплатно, без карта.',
    canonical: MENU_PATH,
    image: `${SITE}/postno-menu/og.jpg`,
    pathFor: () => MENU_PATH,
    languages: ['bg'],
    extraStyle: `${MENU_STYLE}${TOPIC_LINKS_STYLE}${SAVE_STYLE}`,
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
          <div class="m-price"><b>4,99 €</b><small>на месец след 7-те безплатни дни. Или 29,99 € на година.</small></div>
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
  if (topic.slug === BADNI_SLUG) return renderBadniPage(recipes, topic);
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

// ---- /bg/badni-vecher (01.12.2026): the 11 dishes for Christmas Eve ----
// Each dish with a short description; six of them as whole recipes on the page. One
// button saves the table in the app with a free account (same sign-up as the recipe pages:
// account, trial without a card, the Ads trial conversion, then the festive menu).
const BADNI_SLUG = 'badni-vecher';
export const BADNI_DISHES = [
  { name: 'Обредна питка', text: 'Меси се сутринта от брашно, вода, сол и квас, без мазнина и яйца. Най-възрастният в дома я разчупва, а парчетата се раздават на всички. В нея се слага паричка за късмет.' },
  { name: 'Боб', id: 'XM-C013', text: 'Без боб няма Бъдни вечер: той е за берекет през годината. Сварен с лук, морков, чубрица и джоджен, най-вкусен е запечен в гърне.' },
  { name: 'Постни сарми', id: 'PB-C038', text: 'Зелеви или лозови листа, завити с ориз, лук и подправки. В нашата рецепта има и леща, а сармите се задушават в доматен сос.' },
  { name: 'Пълнени чушки', id: 'PB-C030', text: 'Сушени или пресни чушки, пълнени с ориз или боб. Нашата рецепта е с киноа, леща и тиквички.' },
  { name: 'Бобена разядка', id: 'BR-C054', text: 'Сварен бял боб, намачкан с печени чушки, чесън и орехи. Маже се на питката и стои добре от сутринта до вечерта.' },
  { name: 'Тиквеник', id: 'XM-C014', text: 'Постна баница с тиква, орехи, захар и канела. В някои краища късметите се слагат в тиквеника вместо в питката.' },
  { name: 'Ошав', text: 'Компот от сушени сливи, ябълки, круши и стафиди, сварени с малко захар или мед и канела. Пие се студен, а плодовете се хапват.' },
  { name: 'Варено жито', text: 'Жито, сварено до омекване и подсладено със захар или мед, с натрошени орехи. Слага се за плодородие и за здраве.' },
  { name: 'Туршия', text: 'Кисело зеле, чушки, моркови и карфиол, затворени през есента. Зелето се поднася и само, поръсено с червен пипер и олио.' },
  { name: 'Орехи, мед и сушени плодове', text: 'Орехите се чупят на масата и по тях се гадае за годината: пълният орех е за здраве. Медът е за сладък живот.' },
  { name: 'Ябълки', id: 'FF-C066', text: 'Ябълките са за здраве и се слагат цели на трапезата. Печени с орехи и канела стават лесен топъл десерт.' },
];

const BADNI_COPY = {
  title: '11 ястия за Бъдни вечер: традиционни постни рецепти · TasteMaster365',
  description: '11-те традиционни ястия за Бъдни вечер: боб, сарми, пълнени чушки, тиквеник, ошав, жито и питка. Кратко описание и цели постни рецепти.',
  h1: '11 ястия за Бъдни вечер',
  lead: 'На Бъдни вечер, 24 декември, трапезата е постна, а ястията са нечетен брой: 7, 9 или 11. Ето 11-те традиционни ястия с по няколко думи за всяко. За шест от тях цялата рецепта е по-долу на страницата.',
};

const BADNI_STYLE = `${OFFER_STYLE}
      .crumbs { font-size: 13px; color: var(--muted); margin-top: 18px; }
      .crumbs a { color: var(--muted); }
      .dishes { list-style: none; counter-reset: d; padding: 0; margin: 20px 0; display: grid; gap: 10px; }
      @media (min-width: 720px) { .dishes { grid-template-columns: 1fr 1fr; } }
      .dishes li { counter-increment: d; background: var(--card); border: 1px solid var(--line); padding: 12px 14px 12px 52px; position: relative; }
      .dishes li::before { content: counter(d); position: absolute; left: 12px; top: 12px; width: 28px; height: 28px; border-radius: 50%; background: var(--accent); color: #fff; font: 700 15px/28px system-ui, sans-serif; text-align: center; }
      .dishes b { display: block; font: 700 18px Georgia, serif; margin-bottom: 2px; }
      .dishes p { margin: 0; font-size: 15px; color: #44403c; }
      .dishes a { font-size: 14px; font-weight: 600; }
      .save { text-align: center; }
      .save > p { max-width: 520px; margin-left: auto; margin-right: auto; }
      .save .go { font: 600 18px system-ui, -apple-system, "Segoe UI", sans-serif; background: var(--accent); color: #fff; border: 0; padding: 14px 22px; cursor: pointer; }
      .save .go:hover { background: var(--accent-dark); }
      .save .box { text-align: left; max-width: 420px; margin: 16px auto 0; border: 0; padding: 0; background: none; }
      .save .box[hidden] { display: none; }
      .end { text-align: center; margin: 8px 0 32px; }`;

// The button opens the sign-up form (email or Google) and moves the focus there; the
// button at the end of the page brings the reader back to it.
const BADNI_SCRIPT = `<script>
(function () {
  var box = document.getElementById('save-box');
  function open(e) {
    if (e) e.preventDefault();
    box.hidden = false;
    document.getElementById('zapazi').scrollIntoView({ behavior: 'smooth', block: 'start' });
    var m = box.querySelector('input');
    if (m) setTimeout(function () { m.focus({ preventScroll: true }); }, 300);
    var go = document.getElementById('save-go');
    if (go) go.hidden = true;
    document.dispatchEvent(new Event('tm-form-open'));
  }
  document.querySelectorAll('[data-save]').forEach(function (b) { b.addEventListener('click', open); });
})();
</script>`;

function badniSave() {
  return `      <section class="offer save" id="zapazi">
        <h2>Подреди трапезата си</h2>
        <p>Запази рецептите за Бъдни вечер и списъка за пазаруване в приложението. Профилът е безплатен, с имейл или с Google.</p>
        <button type="button" class="go" id="save-go" data-save>Запази трапезата в приложението</button>
        <div class="box" id="save-box" hidden>
${googleClientId() ? `          <div class="gsign" id="g-sign" data-client="${esc(googleClientId())}" hidden><div id="g-btn"></div><p class="or"><span>или с имейл</span></p></div>
` : ''}          <form id="offer-form" data-kind="badni" data-menu="praznichno" novalidate>
            <label>Имейл<input name="email" type="email" required autocomplete="email" inputmode="email" /></label>
            <label>Парола, поне 8 знака<input name="password" type="password" required minlength="8" autocomplete="new-password" /></label>
            <button type="submit">Създай безплатен профил</button>
            <p class="err" id="offer-err" role="alert" hidden></p>
            <p class="note">Към профила получаваш и 7 дни Premium, без карта. Ако не добавиш карта, пробата просто спира. Имаш профил? <a href="/?premium=1&amp;menu=praznichno&amp;lang=bg">Влез</a>.</p>
          </form>
        </div>
      </section>
`;
}

export function renderBadniPage(recipes, topic = findTopic(BADNI_SLUG)) {
  const messages = getMessages('bg');
  const path = topicPath(topic);
  const byId = new Map(recipes.map((recipe) => [recipe.id.toUpperCase(), recipe]));
  const open = (id) => {
    const recipe = id && byId.get(id);
    return recipe && !recipe.locked ? recipe : null;
  };
  const full = BADNI_DISHES.map((dish) => open(dish.id)).filter(Boolean);
  const items = BADNI_DISHES.map((dish) => {
    const recipe = open(dish.id);
    const link = recipe ? ` <a href="#r-${esc(recipe.id.toLowerCase())}">Виж рецептата</a>` : '';
    return `<li><b>${esc(dish.name)}</b><p>${esc(dish.text)}${link}</p></li>`;
  }).join('\n        ');
  const body = `      <nav class="crumbs" aria-label="Навигация"><a href="/?lang=bg">Начало</a> › <a href="${LENTEN_PATHS.bg}">Постни рецепти</a> › ${esc(BADNI_COPY.h1)}</nav>
      <h1>${esc(BADNI_COPY.h1)}</h1>
      <p class="lead">${esc(BADNI_COPY.lead)}</p>
      <ol class="dishes">
        ${items}
      </ol>
${badniSave()}${full.map((recipe) => fullRecipe(recipe, messages)).join('')}      <p class="end"><a class="cta" href="#zapazi" data-save>Запази трапезата в приложението</a></p>
${BADNI_SCRIPT}${LANDING_SCRIPT}`;

  return layout({
    language: 'bg',
    title: BADNI_COPY.title,
    description: BADNI_COPY.description,
    canonical: path,
    image: full[0]?.image,
    pathFor: () => path,
    languages: ['bg'],
    extraStyle: `${FULL_RECIPE_STYLE}${BADNI_STYLE}`,
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: BADNI_COPY.h1,
        description: BADNI_COPY.description,
        inLanguage: 'bg',
        url: `${SITE}${path}`,
        image: full[0] ? new URL(photo(full[0].image, PHOTO.hero), SITE).href : undefined,
        about: BADNI_DISHES.map((dish) => dish.name),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: BADNI_COPY.h1,
        numberOfItems: full.length,
        itemListElement: full.map((recipe, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: `${SITE}${recipePath(localizeRecipe(recipe, 'bg'), 'bg')}`,
          name: localizeRecipe(recipe, 'bg').title,
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Начало', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Постни рецепти', item: `${SITE}${LENTEN_PATHS.bg}` },
          { '@type': 'ListItem', position: 3, name: BADNI_COPY.h1, item: `${SITE}${path}` },
        ],
      },
    ],
    body,
  });
}

// ---- /bg/nikulden (03.12.2026): fish for St Nicholas Day, 6 December ----
// The traditional dishes in a few words, the five Bulgarian fish recipes in full, each with
// "Запази рецептата" (free account, the recipe goes to Favourites), then fish from the world.
export const NIKULDEN_PATH = '/bg/nikulden';
export const NIKULDEN_IDS = ['XM-C015', 'XM-C016', 'XM-C017', 'XM-C018', 'XM-C019'];
const NIKULDEN_MORE_IDS = ['SEA-C033', 'SEA-C105', 'SEA-C104', 'SEA-C119', 'SEA-C039', 'SEA-C062', 'SEA-C070', 'GF-C018'];

const NIKULDEN_COPY = {
  title: 'Никулден: рецепти за шаран и рибена чорба · TasteMaster365',
  description: 'Какво се готви на Никулден, 6 декември: пълнен шаран с ориз и орехи, пържен шаран, рибена чорба, рибник и пъстърва на фурна. Цели рецепти с количества.',
  h1: 'Никулден: рибата на трапезата',
  lead: 'На 6 декември празнуваме свети Никола, покровителя на моряците и рибарите. На трапезата се слага риба, най-често шаран: пълнен с ориз и орехи, пържен или печен, а до него рибена чорба и рибник. Ето петте ястия с цели рецепти.',
  tradition: 'Шаранът за Никулден се купува цял. Главата му се пази, а костта от главата, във формата на кръстче, се носи за здраве. Рибата се прекадява и се раздава на съседите, а трапезата се вдига чак вечерта. Празникът е в Коледния пост, но рибата е разрешена.',
};

const NIKULDEN_STYLE = `
      .crumbs { font-size: 13px; color: var(--muted); margin-top: 18px; }
      .crumbs a { color: var(--muted); }
      .nik-hero { background: #1c1917; color: #fafaf9; padding: 22px 20px; margin: 16px 0 8px; }
      .nik-hero h1 { color: #fcd34d; margin: 0 0 8px; }
      .nik-hero p { margin: 0 0 10px; color: #e7e5e4; }
      .nik-hero .jump { list-style: none; padding: 0; margin: 14px 0 0; display: flex; flex-wrap: wrap; gap: 8px; }
      .nik-hero .jump a { display: inline-block; border: 1px solid #a8a29e; border-radius: 999px; background: transparent; color: #fafaf9; padding: 6px 10px; font-size: 14px; text-decoration: none; }
      .nik-hero .jump a:hover { border-color: #fcd34d; color: #fcd34d; background: transparent; }
      .nik-note { font-size: 15px; color: #44403c; background: var(--card); border: 1px solid var(--line); padding: 12px 14px; margin: 16px 0 24px; }`;

export function renderNikuldenPage(recipes) {
  const messages = getMessages('bg');
  const byId = new Map(recipes.map((recipe) => [recipe.id.toUpperCase(), recipe]));
  const full = NIKULDEN_IDS.map((id) => byId.get(id)).filter((recipe) => recipe && !recipe.locked);
  const more = NIKULDEN_MORE_IDS.map((id) => byId.get(id)).filter(Boolean).map((recipe) => localizeRecipe(recipe, 'bg'));
  const card = (recipe) => `<a class="card" href="${esc(recipePath(recipe, 'bg'))}"><img src="${esc(photo(recipe.image, PHOTO.card))}" alt="" loading="lazy" width="400" height="300" /><span>${esc(recipe.title)}</span></a>`;
  const body = `      <nav class="crumbs" aria-label="Навигация"><a href="/?lang=bg">Начало</a> › ${esc(NIKULDEN_COPY.h1)}</nav>
      <section class="nik-hero">
        <h1>${esc(NIKULDEN_COPY.h1)}</h1>
        <p>${esc(NIKULDEN_COPY.lead)}</p>
        <ul class="jump">${full.map((recipe) => `<li><a href="#r-${esc(recipe.id.toLowerCase())}">${esc(localizeRecipe(recipe, 'bg').title)}</a></li>`).join('')}</ul>
      </section>
${menuInvite()}      <p class="nik-note">${esc(NIKULDEN_COPY.tradition)}</p>
${full.map((recipe) => fullRecipe(recipe, messages, { save: true })).join('')}${more.length ? `      <h2>Още риба от света</h2>
      <div class="grid">${more.map(card).join('')}</div>
` : ''}${saveSheet()}${LANDING_SCRIPT}`;

  return layout({
    language: 'bg',
    title: NIKULDEN_COPY.title,
    description: NIKULDEN_COPY.description,
    canonical: NIKULDEN_PATH,
    image: full[0]?.image,
    pathFor: () => NIKULDEN_PATH,
    languages: ['bg'],
    extraStyle: `${TOPIC_STYLE}${FULL_RECIPE_STYLE}${SAVE_STYLE}${NIKULDEN_STYLE}${MENU_INVITE_STYLE}`,
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: NIKULDEN_COPY.h1,
        numberOfItems: full.length,
        itemListElement: full.map((recipe, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: `${SITE}${recipePath(localizeRecipe(recipe, 'bg'), 'bg')}`,
          name: localizeRecipe(recipe, 'bg').title,
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Начало', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: NIKULDEN_COPY.h1, item: `${SITE}${NIKULDEN_PATH}` },
        ],
      },
    ],
    body,
  });
}
