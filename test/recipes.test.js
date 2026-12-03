import test from 'node:test';
import assert from 'node:assert/strict';
import { FREE_RECIPE_IDS } from '../server/config.js';

const headers = [
  'global_id', 'canonical_name_bg', 'app_primary', 'meal_type', 'time_min', 'tag',
  'description_bg', 'ingredients_bg', 'steps_bg', 'image_url', 'image_drive_id',
  'image_status', 'status', 'recipe_quality', 'is_breakfast', 'is_healthy_gut',
  'is_gluten_free', 'is_dairy_free', 'is_meat_free', 'is_plant_based',
  'country_en', 'servings', 'ingredients_qty_bg',
  'created_at', 'updated_at',
];

function row(index, id, createdAt = '') {
  return [
    id, `Рецепта ${index}`, 'Brunch', 'закуска', '20', 'тест',
    `Описание ${index}`, 'яйца; сол', 'Смеси. Изпечи.', '', '', 'ready',
    'ready', 'curated', 'TRUE', 'FALSE', 'FALSE', 'FALSE', 'TRUE', 'FALSE',
    'Bulgaria', '2', '2 яйца; 1 щипка сол', createdAt, createdAt,
  ].map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',');
}

global.fetch = async () => ({
  ok: true,
  text: async () => [
    headers.join(','),
    row(1, 'LOCKED-FIRST'),
    // Free festive recipes (XM-) come from server/data, not from the sheet.
    ...FREE_RECIPE_IDS.filter((id) => !id.startsWith('XM-')).map((id, index) => row(index + 2, id)),
    row(14, 'LOCKED-LAST'),
  ].join('\n'),
});

test('free catalog exposes full details for the free recipes only', async () => {
  const { catalogForAccess } = await import('../server/recipes.js');
  const catalog = await catalogForAccess(false);
  // 18 sheet rows plus the 19 festive and Nikulden recipes from server/data.
  assert.equal(catalog.length, 37);
  assert.equal(catalog.filter((recipe) => !recipe.locked).length, FREE_RECIPE_IDS.length);
  assert.deepEqual(catalog[0].ingredients, ['2 яйца', '1 щипка сол']);
  assert.deepEqual(catalog.filter((recipe) => !recipe.locked).map((recipe) => recipe.id), FREE_RECIPE_IDS);
  assert.equal(catalog[FREE_RECIPE_IDS.length].locked, true);
  assert.equal('ingredients' in catalog[FREE_RECIPE_IDS.length], false);
  assert.equal('steps' in catalog[FREE_RECIPE_IDS.length], false);
  assert.equal(catalog[FREE_RECIPE_IDS.length].teaserIngredients.length <= 3, true);
  assert.equal(catalog[FREE_RECIPE_IDS.length].stepCount > 0, true);
  assert.equal(Object.values(catalog[FREE_RECIPE_IDS.length].translations).every((t) => !('steps' in t) && !('ingredients' in t)), true);
});

test('premium catalog exposes every recipe', async () => {
  const { catalogForAccess } = await import('../server/recipes.js');
  const catalog = await catalogForAccess(true);
  assert.equal(catalog.length, 37);
  const festive = catalog.filter((recipe) => recipe.id.startsWith('XM-'));
  assert.equal(festive.length, 19);
  assert.equal(festive.every((recipe) => recipe.availableLanguages.join() === 'bg' && recipe.collection === 'Празнично'), true);
  assert.equal(festive.every((recipe) => recipe.image.startsWith('/praznichno-menu/')), true);
  assert.equal(catalog.every((recipe) => recipe.locked === false), true);
  assert.equal(catalog.every((recipe) => recipe.ingredients.length > 0), true);
});

test('catalog ordering keeps newer blocks first and mixes adjacent collections', async () => {
  const { orderRecipesForCatalog } = await import('../server/recipes.js');
  const recipes = Array.from({ length: 52 }, (_, index) => ({
    id: `R-${index}`,
    collection: index % 2 ? 'Vegan' : 'Brunch',
    countryKey: index % 3 ? 'Bulgaria' : 'Italy',
    mealType: index % 2 ? 'dinner' : 'breakfast',
    createdAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
    _sourceOrder: index,
  }));
  const ordered = orderRecipesForCatalog(recipes);
  const firstBlockIds = new Set(recipes.slice(4).map((recipe) => recipe.id));
  assert.equal(ordered.slice(0, 48).every((recipe) => firstBlockIds.has(recipe.id)), true);
  assert.equal(ordered.slice(0, 12).every((recipe, index, list) => (
    index === 0 || recipe.collection !== list[index - 1].collection
  )), true);
});

test('a signed-in account without Premium also opens week 1 of the Lenten menu', async () => {
  const { catalogForAccess, MENU_STARTER_IDS } = await import('../server/recipes.js');
  assert.equal(MENU_STARTER_IDS.length, 8);
  const guest = await catalogForAccess(false, null);
  const signedIn = await catalogForAccess(false, null, { signedIn: true });
  const open = (catalog) => catalog.filter((recipe) => !recipe.locked).map((recipe) => recipe.id);
  assert.deepEqual(open(guest), FREE_RECIPE_IDS);
  // Only the starter recipes that exist in this test sheet are added.
  assert.deepEqual(open(signedIn).slice(0, FREE_RECIPE_IDS.length), FREE_RECIPE_IDS);
  assert.equal(open(signedIn).every((id) => FREE_RECIPE_IDS.includes(id) || MENU_STARTER_IDS.includes(id)), true);
});
