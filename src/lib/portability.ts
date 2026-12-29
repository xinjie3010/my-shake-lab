import { z } from 'zod';
import {
  Ingredient,
  JournalEntry,
  PantryBatch,
  Recipe,
  RecipeImage,
  RecipeIngredient,
  RecipeStep,
  RecipeTag,
  ShakeLabDatabaseState,
  Tag,
} from './types';

// Zod schema for validating imported recipe collections
const ImportedRecipeSchema = z.object({
  id: z.string().min(1),
  name_en: z.string().min(1),
  name_zh: z.string().default(''),
  description: z.string().default(''),
  flavour_profile: z.string().default(''),
  category: z.string().default('Custom'),
  preparation_time: z.number().min(0).default(5),
  difficulty: z.enum(['Easy', 'Moderate', 'Artisan']).default('Easy'),
  servings: z.number().positive().default(1),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  is_creative_suggestion: z.boolean().default(false),
  personal_notes: z
    .object({
      tasting_notes: z.string().default(''),
      preparation_tips: z.string().default(''),
      substitutions: z.string().default(''),
      texture_adjustments: z.string().default(''),
      variations: z.string().default(''),
      improve_next_time: z.string().default(''),
    })
    .optional(),
  visual_spec: z
    .object({
      shakeColorHex: z.string().default('#F4E8D4'),
    })
    .passthrough()
    .optional(),
});

export const RecipeCollectionExportSchema = z.object({
  export_type: z.literal('my_shake_lab_recipes'),
  exported_at: z.string(),
  version: z.number(),
  ingredients: z.array(z.any()).default([]),
  tags: z.array(z.any()).default([]),
  recipes: z.array(ImportedRecipeSchema),
  recipe_ingredients: z.array(
    z.object({
      id: z.string(),
      recipe_id: z.string(),
      ingredient_id: z.string(),
      component_type: z.enum([
        'f1_flavour',
        'base',
        'flavouring',
        'bottom_layer',
        'glass_decoration',
        'topping',
      ]),
      quantity: z.number().min(0),
      unit: z.string(),
      sort_order: z.number().default(0),
      notes: z.string().nullable().default(null),
    })
  ),
  recipe_steps: z
    .array(
      z.object({
        id: z.string(),
        recipe_id: z.string(),
        step_number: z.number().int().min(1),
        instruction: z.string(),
        duration_seconds: z.number().nullable().default(null),
        image_url: z.string().nullable().default(null),
      })
    )
    .default([]),
  recipe_tags: z
    .array(z.object({ recipe_id: z.string(), tag_id: z.string() }))
    .default([]),
  recipe_images: z.array(z.any()).default([]),
});

export const FullBackupSchema = z.object({
  export_type: z.literal('my_shake_lab_full_backup'),
  exported_at: z.string(),
  data: z.object({
    schema_version: z.number(),
    profile: z.object({
      id: z.string(),
      display_name: z.string(),
      timezone: z.string(),
      currency: z.string(),
      language: z.enum(['en', 'zh']),
      preferences: z.any(),
      created_at: z.string(),
      updated_at: z.string(),
    }),
    ingredients: z.array(z.any()),
    recipes: z.array(ImportedRecipeSchema),
    recipe_ingredients: z.array(z.any()),
    recipe_steps: z.array(z.any()),
    recipe_images: z.array(z.any()),
    favourites: z.array(z.any()),
    tags: z.array(z.any()),
    recipe_tags: z.array(z.any()),
    flavour_presets: z.array(z.any()),
    flavour_preset_ingredients: z.array(z.any()),
    journal_entries: z.array(z.any()),
    journal_ingredients: z.array(z.any()),
    pantry_batches: z.array(z.any()),
    inventory_transactions: z.array(z.any()),
    meal_plans: z.array(z.any()),
    shopping_items: z.array(z.any()),
  }),
});

export interface RecipeCollectionPayload {
  export_type: 'my_shake_lab_recipes';
  exported_at: string;
  version: number;
  ingredients: Ingredient[];
  tags: Tag[];
  recipes: Recipe[];
  recipe_ingredients: RecipeIngredient[];
  recipe_steps: RecipeStep[];
  recipe_tags: RecipeTag[];
  recipe_images: RecipeImage[];
}

export function buildRecipesJsonExport(state: ShakeLabDatabaseState): string {
  const activeRecipeIds = new Set(state.recipes.map((r) => r.id));
  const usedIngIds = new Set(
    state.recipe_ingredients
      .filter((ri) => activeRecipeIds.has(ri.recipe_id))
      .map((ri) => ri.ingredient_id)
  );

  const payload: RecipeCollectionPayload = {
    export_type: 'my_shake_lab_recipes',
    exported_at: new Date().toISOString(),
    version: 1,
    ingredients: state.ingredients.filter((i) => usedIngIds.has(i.id)),
    tags: state.tags,
    recipes: state.recipes,
    recipe_ingredients: state.recipe_ingredients.filter((ri) =>
      activeRecipeIds.has(ri.recipe_id)
    ),
    recipe_steps: state.recipe_steps.filter((s) => activeRecipeIds.has(s.recipe_id)),
    recipe_tags: state.recipe_tags.filter((rt) => activeRecipeIds.has(rt.recipe_id)),
    recipe_images: state.recipe_images.filter((img) => activeRecipeIds.has(img.recipe_id)),
  };

  return JSON.stringify(payload, null, 2);
}

export function buildFullBackupJsonExport(state: ShakeLabDatabaseState): string {
  return JSON.stringify(
    {
      export_type: 'my_shake_lab_full_backup',
      exported_at: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildJournalCsvExport(journalEntries: JournalEntry[]): string {
  const headers = [
    'Entry ID',
    'Recipe Name (EN)',
    'Recipe Name (ZH)',
    'F1 Combination',
    'Servings',
    'Prepared At',
    'Consumed At',
    'Overall Rating',
    'Taste Rating',
    'Sweetness Rating',
    'Creaminess Rating',
    'Texture Rating',
    'Appearance Rating',
    'Satisfaction Rating',
    'Feedback Tags',
    'Actual Cost (MYR)',
    'Modifications',
    'Notes',
  ];

  const rows = journalEntries.map((entry) => {
    const f1Text = (entry.recipe_snapshot?.f1_summary ?? [])
      .map((f) => `${f.quantity} ${f.unit} ${f.name_en}`)
      .join(' + ');

    return [
      entry.id,
      entry.recipe_snapshot?.name_en ?? 'Custom Shake',
      entry.recipe_snapshot?.name_zh ?? '',
      f1Text,
      entry.servings,
      entry.prepared_at ?? '',
      entry.consumed_at ?? '',
      entry.overall_rating ?? '',
      entry.taste_rating ?? '',
      entry.sweetness_rating ?? '',
      entry.creaminess_rating ?? '',
      entry.texture_rating ?? '',
      entry.appearance_rating ?? '',
      entry.satisfaction_rating ?? '',
      (entry.feedback_tags ?? []).join('; '),
      entry.actual_cost ?? '',
      entry.modifications_notes ?? '',
      entry.notes ?? '',
    ].map(escapeCsvCell);
  });

  return '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function buildPantryCsvExport(
  pantryBatches: PantryBatch[],
  ingredientsMap: Map<string, Ingredient>
): string {
  const headers = [
    'Batch ID',
    'Ingredient (EN)',
    'Ingredient (ZH)',
    'Category',
    'Brand',
    'Batch Label',
    'Purchase Date',
    'Expiry Date',
    'Original Quantity',
    'Remaining Quantity',
    'Unit',
    'Purchase Price (MYR)',
    'Low Stock Threshold',
    'Grams Per Scoop',
    'Notes',
  ];

  const rows = pantryBatches.map((batch) => {
    const ing = ingredientsMap.get(batch.ingredient_id);
    return [
      batch.id,
      ing?.name_en ?? batch.ingredient_id,
      ing?.name_zh ?? '',
      ing?.category ?? '',
      ing?.brand ?? '',
      batch.batch_label ?? '',
      batch.purchase_date,
      batch.expiry_date ?? '',
      batch.original_quantity,
      batch.remaining_quantity,
      batch.unit,
      batch.purchase_price ?? '',
      batch.low_stock_threshold,
      ing?.grams_per_scoop ?? '',
      batch.notes ?? '',
    ].map(escapeCsvCell);
  });

  return '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
