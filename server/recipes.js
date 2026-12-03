import { FREE_RECIPE_IDS, MASTER_SHEET_CSV_URL, MENU_STARTER_WEEK } from './config.js';
import LENTEN_MENU from '../src/data/postno-menu.json' with { type: 'json' };
// The Christmas and New Year recipes (Bulgarian only) live in the repository, not in the
// master sheet, so they go live with a deploy. Same columns as the sheet. Imported (not
// read from disk) so the function bundle includes the file.
import FESTIVE_ROWS from './data/praznichni-recepti.json' with { type: 'json' };
// Calories and macros per serving, estimated from the ingredients (scripts/estimate-nutrition):
// { id: [kcal, protein g, carbs g, fat g] }. Approximate, so the pages say "about".
import NUTRITION from './data/nutrition.json' with { type: 'json' };

function nutritionFor(id) {
  const values = NUTRITION[id];
  if (!values) return undefined;
  const [kcal, protein, carbs, fat] = values;
  return { kcal, protein, carbs, fat };
}

const LANGUAGES = ['bg', 'en', 'de', 'es', 'fr', 'ru'];

const APP_LABELS = {
  Breakfast: 'Brunch',
  Brunch: 'Brunch',
  'Healthy Gut': 'Healthy Gut',
  'Meat Free': 'Vegetarian',
  'Plant Based': 'Vegan',
};

const MEDITERRANEAN_COUNTRIES = new Set([
  'Albania', 'Croatia', 'Cyprus', 'Egypt', 'France', 'Greece', 'Israel', 'Italy',
  'Lebanon', 'Morocco', 'Portugal', 'Spain', 'Tunisia', 'Türkiye', 'Turkey',
]);

const CATALOG_BLOCK_SIZE = 48;

function recipeTimestamp(recipe) {
  const updated = Date.parse(recipe.updatedAt || '');
  const created = Date.parse(recipe.createdAt || '');
  return Math.max(Number.isNaN(updated) ? 0 : updated, Number.isNaN(created) ? 0 : created);
}

function diversifyBlock(block) {
  const remaining = [...block];
  const result = [];
  while (remaining.length) {
    const recent = result.slice(-3);
    let bestIndex = 0;
    let bestScore = Number.NEGATIVE_INFINITY;
    remaining.forEach((candidate, index) => {
      const previous = result.at(-1);
      let score = -index * 0.2;
      if (!previous || candidate.collection !== previous.collection) score += 8;
      if (!recent.some((recipe) => recipe.collection === candidate.collection)) score += 4;
      if (!previous || candidate.countryKey !== previous.countryKey) score += 3;
      if (!previous || candidate.mealType !== previous.mealType) score += 2;
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });
    result.push(remaining.splice(bestIndex, 1)[0]);
  }
  return result;
}

export function orderRecipesForCatalog(recipes) {
  const newestFirst = [...recipes].sort((a, b) => (
    recipeTimestamp(b) - recipeTimestamp(a)
    || (b._sourceOrder || 0) - (a._sourceOrder || 0)
  ));
  const ordered = [];
  for (let index = 0; index < newestFirst.length; index += CATALOG_BLOCK_SIZE) {
    ordered.push(...diversifyBlock(newestFirst.slice(index, index + CATALOG_BLOCK_SIZE)));
  }
  return ordered;
}

function sectionsFromRow(row, diets) {
  const dishText = [
    row.canonical_name_bg, row.name_en, row.description_bg, row.description_en,
    row.tag, row.tag_en,
  ].filter(Boolean).join(' ').toLowerCase();
  const ingredientText = [
    row.ingredients_bg, row.ingredients_en, row.ingredients_qty_bg, row.ingredients_qty_en,
  ].filter(Boolean).join(' ').toLowerCase();
  const text = `${dishText} ${ingredientText}`;
  const seafood = !diets.plantBased
    && (
      /(риба|сьомга|треска|лаврак|скарид|мид|калмар|октопод|морски дар|fish|salmon|tuna|cod|sea bass|shrimp|prawn|mussel|squid|octopus|seafood)/i.test(dishText)
      || /(риба\s*тон|сьомга|треска|лаврак|скарид|мид(?:и|а|ено)?\b|калмар|октопод|морски дар|salmon|tuna|cod\b|sea bass|shrimp|prawn|mussel|squid|octopus|seafood)/i.test(ingredientText)
    );
  const country = row.country_en || '';
  const mediterranean = MEDITERRANEAN_COUNTRIES.has(country)
    || /средиземномор|mediterranean/i.test(text)
    || /Mediterranean/i.test(country);
  return {
    meat: !diets.meatFree && !seafood,
    seafood,
    mediterranean,
  };
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (quoted) {
      if (char === '"' && next === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else field += char;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') field += char;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim()));
}

const splitList = (value) => String(value || '')
  .split(/\s*(?:;|\n)\s*/)
  .map((item) => item.trim())
  .filter(Boolean);

function splitSteps(value) {
  const normalized = String(value || '').trim();
  if (!normalized) return [];
  const delimited = splitList(normalized);
  if (delimited.length > 1) return delimited;
  return (normalized.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [normalized])
    .map((step) => step.trim())
    .filter(Boolean);
}

const isTrue = (value) => String(value || '').toUpperCase() === 'TRUE';

function hasCompleteTranslation(row, language) {
  if (language === 'bg') {
    return Boolean(
      row.canonical_name_bg?.trim()
      && row.description_bg?.trim()
      && (row.ingredients_qty_bg?.trim() || row.ingredients_bg?.trim())
      && row.steps_bg?.trim(),
    );
  }
  return Boolean(
    row[`name_${language}`]?.trim()
    && row[`description_${language}`]?.trim()
    && (row[`ingredients_qty_${language}`]?.trim() || row[`ingredients_${language}`]?.trim())
    && row[`steps_${language}`]?.trim(),
  );
}

function imageFromRow(row) {
  const match = row.image_url?.match(/\/d\/([^/]+)\//) || row.image_url?.match(/[?&]id=([^&]+)/);
  const fileId = row.image_drive_id || match?.[1];
  return fileId ? `https://drive.google.com/thumbnail?id=${fileId}&sz=w1200` : row.image_url || null;
}

// Corrections on top of the master sheet, kept here so they reach the site without
// editing the sheet: field values by recipe id.
export const ROW_FIXES = {
  'BR-C018': { canonical_name_bg: 'Качамак с гъби, праз и орехи' },
  // The sheet photo looked like an egg topping; this one has baked potatoes on top.
  'PB-C122': { image_drive_id: '', image_url: '/praznichno-menu/musaka-leshta.jpg' },
};

function mapRow(sheetRow, sourceOrder) {
  const row = ROW_FIXES[sheetRow.global_id] ? { ...sheetRow, ...ROW_FIXES[sheetRow.global_id] } : sheetRow;
  const time = Number(row.time_min) || 30;
  const collection = APP_LABELS[row.app_primary] || row.app_primary || row.meal_type || 'Рецепти';
  const diets = {
    breakfast: isTrue(row.is_breakfast),
    healthyGut: isTrue(row.is_healthy_gut),
    glutenFree: isTrue(row.is_gluten_free),
    dairyFree: isTrue(row.is_dairy_free),
    meatFree: isTrue(row.is_meat_free),
    plantBased: isTrue(row.is_plant_based),
  };
  const sections = sectionsFromRow(row, diets);
  diets.vegetarian = diets.meatFree && !sections.seafood;
  const translations = Object.fromEntries(LANGUAGES.map((language) => {
    const isBulgarian = language === 'bg';
    const title = isBulgarian ? row.canonical_name_bg : row[`name_${language}`];
    const description = isBulgarian ? row.description_bg : row[`description_${language}`];
    const ingredients = isBulgarian
      ? row.ingredients_qty_bg || row.ingredients_bg
      : row[`ingredients_qty_${language}`] || row[`ingredients_${language}`];
    const steps = isBulgarian ? row.steps_bg : row[`steps_${language}`];
    const tag = isBulgarian ? row.tag : row[`tag_${language}`];
    const country = isBulgarian ? row.country_bg : row[`country_${language}`];
    return [language, {
      title: title || row.canonical_name_bg,
      description: description || row.description_bg || row.tag || '',
      ingredients: splitList(ingredients || row.ingredients_qty_bg || row.ingredients_bg),
      steps: splitSteps(steps || row.steps_bg),
      tag: tag || row.tag || '',
      country: country || row.country_bg || row.country_en || 'Световна кухня',
    }];
  }));
  const availableLanguages = LANGUAGES.filter((language) => hasCompleteTranslation(row, language));
  return {
    id: row.global_id,
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
    _sourceOrder: sourceOrder,
    title: row.canonical_name_bg,
    category: collection,
    collection,
    mealType: row.meal_type,
    country: row.country_bg || row.country_en || 'Световна кухня',
    countryKey: row.country_en || row.country_bg || 'World cuisine',
    difficulty: time <= 25 ? 'Лесно' : time <= 45 ? 'Средно' : 'Трудно',
    time,
    servings: Number(row.servings) || 2,
    description: row.description_bg || row.tag || '',
    ingredients: splitList(row.ingredients_qty_bg || row.ingredients_bg),
    steps: splitSteps(row.steps_bg),
    image: imageFromRow(row),
    diets,
    sections,
    tag: row.tag,
    allergenNotes: row.allergen_notes,
    nutritionNotes: row.nutrition_notes,
    nutrition: nutritionFor(row.global_id),
    translations,
    availableLanguages,
  };
}

const TEASER_INGREDIENTS = 3;

function lockedPreview(recipe) {
  return {
    id: recipe.id,
    title: recipe.title,
    category: recipe.category,
    collection: recipe.collection,
    mealType: recipe.mealType,
    country: recipe.country,
    countryKey: recipe.countryKey,
    difficulty: recipe.difficulty,
    time: recipe.time,
    image: recipe.image,
    diets: recipe.diets,
    sections: recipe.sections,
    tag: recipe.tag,
    nutrition: recipe.nutrition,
    teaserIngredients: (recipe.ingredients || []).slice(0, TEASER_INGREDIENTS),
    ingredientCount: (recipe.ingredients || []).length,
    stepCount: (recipe.steps || []).length,
    translations: Object.fromEntries(Object.entries(recipe.translations).map(([language, translation]) => (
      [language, {
        title: translation.title,
        description: translation.description,
        tag: translation.tag,
        country: translation.country,
        teaserIngredients: (translation.ingredients || []).slice(0, TEASER_INGREDIENTS),
      }]
    ))),
    availableLanguages: recipe.availableLanguages,
    ...(recipe.pendingLanguages ? { pendingLanguages: recipe.pendingLanguages } : {}),
    locked: true,
  };
}

// The master sheet takes 2 to 9 seconds to download, so the parsed catalog stays in memory.
// After CACHE_FRESH_MS it is still served at once while a fresh copy loads in the background;
// only a cold instance (or a copy older than CACHE_MAX_STALE_MS) waits for the sheet.
const CACHE_FRESH_MS = 5 * 60 * 1000;
const CACHE_MAX_STALE_MS = 6 * 60 * 60 * 1000;
let cache = { loadedAt: 0, recipes: [], rows: new Map(), complete: true };
let pendingLoad = null;

// While Google Sheets recalculates (translation formulas), the CSV export can say
// "Loading..." in hundreds of cells. Such a cell is never shown: try again a few times,
// then fill it from the copy already in memory. A cell with no earlier value stays empty
// and its language is "pending" for that recipe (not missing), so pages answer
// "try again" instead of redirecting, and the catalog is marked stale to load again soon.
const SHEET_LOADING = 'Loading...';
export const SHEET_RETRY_DELAY_MS = { value: 1500 };

async function downloadSheet() {
  let text = '';
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt) await new Promise((resolve) => { setTimeout(resolve, SHEET_RETRY_DELAY_MS.value); });
    const response = await fetch(MASTER_SHEET_CSV_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Master sheet failed: ${response.status}`);
    text = await response.text();
    if (!text.includes(SHEET_LOADING)) return text;
  }
  console.warn('master_sheet_loading', { cached: cache.recipes.length > 0 });
  return text;
}

const languageOfColumn = (header) => LANGUAGES.find((language) => header.endsWith(`_${language}`)) || 'bg';

function fillLoadingCells(row, previous) {
  const pending = new Set();
  const filled = { ...row };
  for (const [header, value] of Object.entries(row)) {
    if (value !== SHEET_LOADING) continue;
    const earlier = previous?.[header];
    if (earlier) filled[header] = earlier;
    else {
      filled[header] = '';
      pending.add(languageOfColumn(header));
    }
  }
  return { row: filled, pending: [...pending] };
}

async function fetchMasterRecipes() {
  const text = await downloadSheet();
  const [headers, ...dataRows] = parseCsv(text);
  let complete = true;
  const rows = new Map();
  const mappedRecipes = dataRows
    .map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index] || ''])))
    .filter((row) => row.global_id && row.global_id !== SHEET_LOADING)
    .map((sheetRow) => {
      const { row, pending } = fillLoadingCells(sheetRow, cache.rows.get(sheetRow.global_id));
      rows.set(row.global_id, row);
      if (pending.length) complete = false;
      return { row, pending };
    })
    .filter(({ row }) => row.canonical_name_bg)
    .filter(({ row }) => row.status === 'ready' && row.recipe_quality === 'curated')
    .map(({ row, pending }, index) => {
      const recipe = mapRow(row, index);
      const pendingLanguages = pending.filter((language) => !recipe.availableLanguages.includes(language));
      return pendingLanguages.length ? { ...recipe, pendingLanguages } : recipe;
    });
  const sheetIds = new Set(mappedRecipes.map((recipe) => recipe.id));
  const festive = FESTIVE_ROWS
    .filter((row) => !sheetIds.has(row.global_id))
    .map((row, index) => mapRow(row, -1 - index));
  const recipes = orderRecipesForCatalog([...mappedRecipes, ...festive]).map((recipe) => {
    const publicRecipe = { ...recipe };
    delete publicRecipe._sourceOrder;
    return publicRecipe;
  });
  if (!complete && cache.complete && cache.recipes.length) {
    // A good catalog is never replaced by one with holes: keep it and try again later.
    throw new Error('Master sheet still loading; keeping the previous catalog');
  }
  cache = { recipes, rows, complete, loadedAt: complete ? Date.now() : Date.now() - CACHE_FRESH_MS };
  return recipes;
}

// False while some translations are only "pending" (the sheet was still loading).
export const catalogIsComplete = () => cache.complete;

function refreshMasterRecipes() {
  if (!pendingLoad) {
    pendingLoad = fetchMasterRecipes().finally(() => { pendingLoad = null; });
  }
  return pendingLoad;
}

export async function loadMasterRecipes() {
  const age = Date.now() - cache.loadedAt;
  if (cache.recipes.length && age < CACHE_FRESH_MS) return cache.recipes;
  if (cache.recipes.length && age < CACHE_MAX_STALE_MS) {
    refreshMasterRecipes().catch((error) => console.error('catalog_refresh_failed', error));
    return cache.recipes;
  }
  return refreshMasterRecipes();
}

export const CATALOG_LANGUAGES = LANGUAGES;

// With a language the app gets only that translation: the full six-language catalog is
// ~3.8 MB of JSON for subscribers, which took over ten seconds on a phone.
function forLanguage(recipe, language) {
  if (!language) return recipe;
  const slim = { ...recipe, translations: { [language]: recipe.translations?.[language] } };
  delete slim.ingredients;
  delete slim.steps;
  return slim;
}

const starterWeek = LENTEN_MENU.weeks[MENU_STARTER_WEEK];
export const MENU_STARTER_IDS = [...starterWeek.days, starterWeek.dessert];

// signedIn: any account (no trial needed) also opens week 1 of the Lenten menu.
export async function catalogForAccess(hasPremium, language = null, { signedIn = false } = {}) {
  const recipes = await loadMasterRecipes();
  if (hasPremium) return recipes.map((recipe) => forLanguage({ ...recipe, locked: false }, language));
  const openIds = [...new Set([...FREE_RECIPE_IDS, ...(signedIn ? MENU_STARTER_IDS : [])])];
  const freeIds = new Set(openIds);
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const freeRecipes = openIds
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((recipe) => forLanguage({ ...recipe, locked: false }, language));
  const premiumPreviews = recipes
    .filter((recipe) => !freeIds.has(recipe.id))
    .map((recipe) => forLanguage(lockedPreview(recipe), language));
  return [...freeRecipes, ...premiumPreviews];
}
