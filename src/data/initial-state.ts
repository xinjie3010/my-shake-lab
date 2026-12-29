import { ShakeLabDatabaseState } from '../lib/types';
import {
  INITIAL_USER_PROFILE,
  SEED_FLAVOUR_PRESETS,
  SEED_FLAVOUR_PRESET_INGREDIENTS,
  SEED_INGREDIENTS,
  SEED_PANTRY_BATCHES,
  SEED_TAGS,
} from './seed-ingredients';
import { buildInitialRecipesSeed } from './seed-recipes';

export const CURRENT_SCHEMA_VERSION = 1;

/**
 * Builds the pristine initial database state:
 * - 52 Malaysian supermarket & Herbalife ingredients
 * - Owned F1 Vanilla, F1 Café Latte, F3 Protein + everyday fridge staples in Pantry
 * - 5 F1 Flavour Presets
 * - 40 Creative Bilingual Recipes
 * - ZERO fabricated ratings, ZERO fake journal logs, ZERO fake consumption stats
 */
export function createInitialDatabaseState(): ShakeLabDatabaseState {
  const { recipes, recipe_ingredients, recipe_steps, recipe_tags } =
    buildInitialRecipesSeed();

  return {
    schema_version: CURRENT_SCHEMA_VERSION,
    profile: structuredClone(INITIAL_USER_PROFILE),
    ingredients: structuredClone(SEED_INGREDIENTS),
    recipes,
    recipe_ingredients,
    recipe_steps,
    recipe_images: [],
    favourites: [],
    tags: structuredClone(SEED_TAGS),
    recipe_tags,
    flavour_presets: structuredClone(SEED_FLAVOUR_PRESETS),
    flavour_preset_ingredients: structuredClone(SEED_FLAVOUR_PRESET_INGREDIENTS),
    journal_entries: [],
    journal_ingredients: [],
    pantry_batches: structuredClone(SEED_PANTRY_BATCHES),
    inventory_transactions: SEED_PANTRY_BATCHES.map((b) => ({
      id: `tx-init-${b.id}`,
      user_id: b.user_id,
      pantry_batch_id: b.id,
      journal_entry_id: null,
      transaction_type: 'purchase',
      quantity: b.original_quantity,
      unit: b.unit,
      created_at: `${b.purchase_date}T08:00:00.000Z`,
      notes: 'Initial pantry stock setup',
    })),
    meal_plans: [],
    shopping_items: [],
  };
}
