import test from 'node:test';
import assert from 'node:assert/strict';
import { recipeIdFromSlug, recipePath, slugify } from '../src/seo-url.js';
import {
  renderLentenPage, renderMenuPage, renderFestivePage, renderRecipePage, renderSitemap,
} from '../server/seo.js';

test('recipe paths transliterate titles and round-trip the id', () => {
  assert.equal(slugify('Шопска салата'), 'shopska-salata');
  assert.equal(slugify('Crème brûlée à l’orange'), 'creme-brulee-a-l-orange');
  const path = recipePath({ id: 'SEA-C128', title: 'Риба тон на скара' }, 'bg');
  assert.equal(path, '/bg/recipe/sea-c128-riba-ton-na-skara');
  assert.equal(recipeIdFromSlug(path.split('/').pop()), 'SEA-C128');
});

test('locked recipe pages expose only the teaser', () => {
  const locked = {
    id: 'BR-C900',
    title: 'Тест',
    image: 'https://example.com/a.jpg',
    diets: { vegetarian: true },
    teaserIngredients: ['1', '2', '3'],
    ingredientCount: 9,
    stepCount: 6,
    translations: { bg: { title: 'Тест', description: 'Описание', teaserIngredients: ['1', '2', '3'] } },
    locked: true,
  };
  const html = renderRecipePage(locked, [locked], 'bg');
  assert.match(html, /"@type":"Recipe"/);
  assert.doesNotMatch(html, /recipeInstructions|recipeIngredient/);
  assert.match(html, /\?recipe=BR-C900&amp;lang=bg/);
});

test('sitemap and canonical links use the primary domain', () => {
  const recipe = {
    id: 'BR-C901', title: 'Тест', image: 'https://example.com/a.jpg', translations: { bg: { title: 'Тест' } }, locked: true,
  };
  const urls = [...renderSitemap([recipe]).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.equal(urls.every((url) => url.startsWith('https://tastemaster365.com/')), true);
  assert.match(renderRecipePage(recipe, [recipe], 'bg'), /rel="canonical" href="https:\/\/tastemaster365\.com\//);
});

test('recipe pages declare a localized category', () => {
  const recipe = {
    id: 'BR-C902', title: 'Тест', image: 'https://example.com/a.jpg', mealType: 'вечеря', translations: { en: { title: 'Test' } }, locked: true,
  };
  assert.match(renderRecipePage(recipe, [recipe], 'en'), /"recipeCategory":"Dinner"/);
});

test('lenten pages list only plant-based recipes; the Bulgarian one is six recipes and one button', () => {
  const make = (id, plantBased, locked, mealType = 'обяд') => ({
    id, title: id, image: 'https://example.com/a.jpg', mealType, diets: { plantBased }, availableLanguages: ['bg', 'en'],
    translations: { bg: { title: `Рецепта ${id}` } }, locked,
  });
  const recipes = [make('PB-C900', true, false), make('BR-C001', false, false), make('PB-C128', true, true, 'вечеря')];
  const html = renderLentenPage(recipes, 'bg');
  assert.match(html, /<h1>Постни рецепти до Коледа<\/h1>/);
  assert.match(html, /href="\/\?diet=plantBased&lang=bg">Още постни рецепти в приложението</);
  assert.match(html, /rel="canonical" href="https:\/\/tastemaster365\.com\/bg\/postni-recepti"/);
  assert.match(html, /hreflang="en" href="https:\/\/tastemaster365\.com\/en\/lenten-recipes"/);
  assert.doesNotMatch(html, /hreflang="de"/);
  const en = renderLentenPage(recipes, 'en');
  assert.match(en, /\?premium=1&amp;lang=en/);
  assert.doesNotMatch(en, /BR-C001/i);
  assert.match(en, /All Lenten recipes \(2\)/);
  const urls = [...renderSitemap(recipes).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.ok(urls.includes('https://tastemaster365.com/bg/postni-recepti'));
  assert.ok(urls.includes('https://tastemaster365.com/en/lenten-recipes'));
});

test('the Lenten menu page sends visitors to the trial and shows the Black Friday offer by Sofia date', () => {
  const regular = renderMenuPage(Date.UTC(2026, 10, 26, 21, 59)); // 26.11 23:59 Sofia
  const sale = renderMenuPage(Date.UTC(2026, 10, 27, 10, 0));
  const after = renderMenuPage(Date.UTC(2026, 10, 30, 22, 0)); // 1.12 00:00 Sofia
  assert.match(regular, /<div id="menu">/);
  assert.match(sale, /<div id="menu" class="sale">/);
  assert.match(after, /<div id="menu">/);
  assert.doesNotMatch(regular, /buy\.stripe\.com/);
  assert.match(regular, /href="\/\?menu=postno&premium=1&lang=bg">Започни 7 дни безплатно, без карта/);
  assert.match(regular, /<b>19,99 €<\/b><s>29,99 €<\/s>/);
  assert.match(regular, /id="bf" hidden/);
  assert.match(regular, /rel="canonical" href="https:\/\/tastemaster365\.com\/bg\/postno-menu"/);
  assert.match(renderSitemap([]), /<loc>https:\/\/tastemaster365\.com\/bg\/postno-menu<\/loc>/);
});

test('the Bulgarian topic pages are complete, linked and in the sitemap', async () => {
  const { TOPICS } = await import('../server/topics.js');
  const { renderTopicPage } = await import('../server/seo.js');
  const { readFileSync } = await import('node:fs');
  const vercel = readFileSync(new URL('../vercel.json', import.meta.url), 'utf8');
  const sitemap = renderSitemap([]);
  assert.equal(TOPICS.length, 10);
  for (const topic of TOPICS) {
    assert.ok(topic.title.length <= 60, topic.slug);
    assert.ok(topic.description.length <= 155, topic.slug);
    const words = topic.intro.join(' ').split(/\s+/).length;
    assert.ok(words >= 150 && words <= 250, `${topic.slug}: ${words} words`);
    assert.ok(topic.ids.length >= 12 && topic.ids.length <= 24, topic.slug);
    assert.ok(!/—/.test(JSON.stringify(topic)), topic.slug);
    assert.match(vercel, new RegExp(`[(|]${topic.slug}[|)]`));
    assert.match(sitemap, new RegExp(`<loc>https://tastemaster365\\.com/bg/${topic.slug}</loc>`));
  }
  const recipes = TOPICS[1].ids.map((id) => ({
    id, title: `Супа ${id}`, image: 'https://example.com/a.jpg', time: '30', translations: { bg: { title: `Супа ${id}` } },
  }));
  const html = renderTopicPage(recipes, 'postni-supi');
  assert.match(html, /<h1>Постни супи<\/h1>/);
  assert.match(html, /"@type":"BreadcrumbList"/);
  assert.match(html, /"@type":"ItemList","numberOfItems":19/);
  assert.match(html, /rel="canonical" href="https:\/\/tastemaster365\.com\/bg\/postni-supi"/);
  assert.match(html, /href="\/bg\/postno-menu"/);
  assert.match(html, /href="\/bg\/badni-vecher"/);
  assert.doesNotMatch(html, /<li><a href="\/bg\/postni-supi">/);
  assert.equal(renderTopicPage(recipes, 'nyama-takava'), null);
  assert.match(renderMenuPage(), /href="\/bg\/postni-supi"/);
});

test('the festive menu page lists all three holidays and links to the trial', () => {
  const recipes = [
    { id: 'XM-C001', title: 'Баница с късмети', image: '/praznichno-menu/banica.jpg', time: 60, availableLanguages: ['bg'], translations: { bg: { title: 'Баница с късмети' } } },
    { id: 'XM-C013', title: 'Тава с чушки', image: 'https://drive.google.com/thumbnail?id=abc&sz=w1200', time: 55, translations: { bg: { title: 'Тава с чушки' } } },
  ];
  const html = renderFestivePage(recipes);
  for (const text of ['Бъдни вечер', 'Коледа', 'Нова година', 'Баница с късмети', 'Тава с чушки']) assert.match(html, new RegExp(text));
  assert.match(html, /href="\/\?menu=praznichno&premium=1&lang=bg"/);
  assert.match(html, /src="\/praznichno-menu\/w600\/banica\.jpg"/);
  assert.match(html, /rel="canonical" href="https:\/\/tastemaster365\.com\/bg\/praznichno-menu"/);
  assert.match(html, /og:image" content="https:\/\/tastemaster365\.com\/praznichno-menu\/banica\.jpg"/);
});

test('a Bulgarian-only recipe is in the sitemap only in Bulgarian', () => {
  const xml = renderSitemap([{ id: 'XM-C001', title: 'Баница с късмети', availableLanguages: ['bg'], translations: { bg: { title: 'Баница с късмети' } } }]);
  assert.match(xml, /\/bg\/recipe\/[^<]*xm-c001/i);
  assert.doesNotMatch(xml, /\/en\/recipe\/[^<]*xm-c001/i);
  assert.match(xml, /\/bg\/praznichno-menu</);
});

test('the Bulgarian Lenten page shows the classics in full, with no menu, offer or sign-up', () => {
  const make = (id, locked) => ({
    id, title: id, image: 'https://example.com/a.jpg', mealType: 'вечеря', diets: { plantBased: true }, availableLanguages: ['bg'],
    servings: 4, time: 30, nutrition: { kcal: 400, protein: 10, carbs: 50, fat: 12 },
    ...(locked ? {} : { ingredients: ['500 г боб'], steps: ['Свари боба.'] }),
    translations: { bg: { title: `Рецепта ${id}`, ...(locked ? {} : { ingredients: ['500 г боб'], steps: ['Свари боба.'] }) } }, locked,
  });
  const recipes = [make('PB-C140', true), make('PB-C122', false), make('XM-C013', false), make('XM-C014', false), make('PB-C038', false)];
  const html = renderLentenPage(recipes, 'bg');
  const full = [...html.matchAll(/<article class="full" id="r-([a-z0-9-]+)"/g)].map((match) => match[1]);
  assert.deepEqual(full, ['xm-c013', 'pb-c038', 'pb-c122', 'xm-c014']);
  assert.match(html, /<li>500 г боб<\/li>/);
  assert.match(html, /<li>Свари боба\.<\/li>/);
  assert.doesNotMatch(html, /menyu|kupi|меню|<form|billing\/checkout|RVtTCIHNzbYdENrR7YtE/i);
  assert.doesNotMatch(html, /—/);
});

test('a Lenten recipe suggests only Lenten recipes', () => {
  const make = (id, plantBased) => ({
    id, title: id, image: 'https://example.com/a.jpg', countryKey: 'bg', collection: 'c', diets: { plantBased }, locked: true,
  });
  const recipes = [make('PB-C901', true), make('PB-C902', true), make('SEA-C901', false)];
  const more = renderRecipePage(recipes[0], recipes, 'bg').split('<article>')[1].split('</article>')[1];
  assert.match(more, /pb-c902/);
  assert.doesNotMatch(more, /sea-c901/);
});

test('a free Bulgarian recipe ends with the sign-up box and logs the open', () => {
  const free = {
    id: 'BR-C902', title: 'Тест', image: 'https://example.com/a.jpg', ingredients: ['1'], steps: ['a'],
    translations: { bg: { title: 'Тест', ingredients: ['1'], steps: ['a'] }, en: { title: 'Test', ingredients: ['1'], steps: ['a'] } },
  };
  const locked = { id: 'BR-C903', title: 'Друго', image: 'https://example.com/b.jpg', translations: { bg: { title: 'Друго' } }, locked: true };
  const html = renderRecipePage(free, [free, locked], 'bg');
  assert.match(html, /id="offer-form"/);
  assert.match(html, /Още 1 рецепти/);
  assert.match(html, /"free_recipe_open",plan:"BR-C902"|name:'free_recipe_open',plan:"BR-C902"/);
  assert.match(html, /signup_form_view/);
  assert.doesNotMatch(renderRecipePage(locked, [free, locked], 'bg'), /offer-form|free_recipe_open/);
  assert.doesNotMatch(renderRecipePage(free, [free, locked], 'en'), /offer-form/);
});

test('server pages load Google Analytics only outside the Play app, and the Black Friday bar sends ad visitors to the trial', () => {
  const recipe = { id: 'BR-C904', title: 'Тест', image: 'https://example.com/a.jpg', translations: { bg: { title: 'Тест' } }, locked: true };
  const html = renderRecipePage(recipe, [recipe], 'bg');
  assert.doesNotMatch(html, /<script async src="https:\/\/www\.googletagmanager\.com/);
  assert.match(html, /android-app:\/\//);
  assert.match(html, /if\(!tmPlay\)\{/);
  assert.match(html, /Започни безплатно/);
  assert.match(html, /getElementById\('proba'\)/);
  assert.match(html, /\|\|tmPlay\)return/);
});

test('recipe pages show calories per serving and declare them for Google', () => {
  const recipe = {
    id: 'XM-C012', title: 'Шкембе чорба', image: 'https://example.com/a.jpg', servings: 6, locked: true,
    nutrition: { kcal: 298, protein: 24, carbs: 9, fat: 18 }, translations: { bg: { title: 'Шкембе чорба' }, en: { title: 'Tripe soup' } },
  };
  const html = renderRecipePage(recipe, [recipe], 'bg');
  assert.match(html, /около 298 ккал на порция/);
  assert.match(html, /белтъчини 24 г · въглехидрати 9 г · мазнини 18 г/);
  assert.match(html, /"nutrition":\{"@type":"NutritionInformation","calories":"298 calories"/);
  assert.match(renderRecipePage(recipe, [recipe], 'en'), /about 298 kcal per serving/);
});

test('landing pages carry the Google Ads tag; free recipe pages report the trial before leaving', () => {
  const recipes = [{ id: 'PB-C900', title: 'x', image: 'https://example.com/a.jpg', diets: { plantBased: true }, translations: { bg: { title: 'x' } }, locked: true }];
  const html = renderLentenPage(recipes, 'bg');
  assert.match(html, /gtag\('config','AW-18278475994'\)/);
  assert.match(html, /gtag\/js\?id=AW-18278475994/);
  const free = {
    id: 'BR-C902', title: 'Тест', image: 'https://example.com/a.jpg', ingredients: ['1'], steps: ['a'],
    translations: { bg: { title: 'Тест', ingredients: ['1'], steps: ['a'] } },
  };
  assert.match(renderRecipePage(free, [free], 'bg'), /send_to: 'AW-18278475994\/RVtTCIHNzbYdENrR7YtE'/);
});

test('the thank-you page shows the PDF only for a paid menu and is not indexed', async () => {
  const { renderMenuThanks } = await import('../server/seo.js');
  const paid = renderMenuThanks({ paid: true });
  assert.match(paid, /Отвори менюто \(PDF\)/);
  assert.match(paid, /name="robots" content="noindex"/);
  const unpaid = renderMenuThanks(null);
  assert.doesNotMatch(unpaid, /drive\.google\.com/);
  assert.match(unpaid, /още не е потвърдено/);
});

test('the Christmas Eve page lists the 11 dishes, opens the free ones in full and saves the table with a free account', async () => {
  const { renderTopicPage: render, BADNI_DISHES } = await import('../server/seo.js');
  assert.equal(BADNI_DISHES.length, 11);
  const withRecipe = BADNI_DISHES.filter((dish) => dish.id);
  const recipes = withRecipe.map((dish, index) => ({
    id: dish.id,
    title: dish.name,
    image: 'https://example.com/a.jpg',
    time: '30',
    // One of them locked: it keeps its description but is not shown in full.
    locked: index === 0,
    ingredients: ['1 бр.'],
    steps: ['Свари.'],
    translations: { bg: { title: dish.name, ingredients: ['1 бр.'], steps: ['Свари.'] } },
  }));
  const html = render(recipes, 'badni-vecher');
  assert.match(html, /<h1>11 ястия за Бъдни вечер<\/h1>/);
  assert.match(html, /<title>11 ястия за Бъдни вечер/);
  assert.equal((html.match(/<ol class="dishes">[\s\S]*?<\/ol>/)[0].match(/<li>/g) || []).length, 11);
  assert.equal((html.match(/<article class="full"/g) || []).length, withRecipe.length - 1);
  assert.match(html, /Запази трапезата в приложението/);
  assert.match(html, /id="offer-form" data-kind="badni" data-menu="praznichno"/);
  assert.match(html, /send_to: 'AW-18278475994\/RVtTCIHNzbYdENrR7YtE'/);
  assert.match(html, /rel="canonical" href="https:\/\/tastemaster365\.com\/bg\/badni-vecher"/);
  assert.doesNotMatch(html, /—|postno-menu|kupi/);
});
