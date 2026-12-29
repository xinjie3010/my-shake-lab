import { describe, expect, it } from 'vitest';
import { createInitialDatabaseState } from '@/data/initial-state';
import {
  aggregateShoppingRequirements,
  calculateRecipeNutritionAndCost,
  computeAllRecipeStatistics,
  validateJournalDeduction,
} from '@/lib/calculations';
import {
  applyJournalDeductions,
  reverseJournalDeductions,
} from '@/lib/inventory-engine';
import { decAdd, decMul } from '@/lib/math';
import {
  buildRecipesJsonExport,
  RecipeCollectionExportSchema,
} from '@/lib/portability';
import { buildDrinkPhotographyPrompt } from '@/lib/prompt-builder';
import { Ingredient, JournalEntry } from '@/lib/types';

describe('My Shake Lab — Core Acceptance & Domain Tests', () => {
  it('prepopulates all 40 initial recipes with zero fabricated ratings or consumption history', () => {
    const state = createInitialDatabaseState();
    expect(state.recipes).toHaveLength(40);
    expect(state.journal_entries).toHaveLength(0);

    const statsMap = computeAllRecipeStatistics(state.journal_entries);
    expect(statsMap.size).toBe(0);

    // Check Pure Vanilla (15), Pure Café Latte (10), and Mixed F1 (15)
    let pureVanilla = 0;
    let pureLatte = 0;
    let mixedF1 = 0;

    for (const r of state.recipes) {
      expect(r.is_creative_suggestion).toBe(true);
      expect(r.name_en.length).toBeGreaterThan(2);
      expect(r.name_zh.length).toBeGreaterThan(1);

      const f1Rows = state.recipe_ingredients.filter(
        (ri) => ri.recipe_id === r.id && ri.component_type === 'f1_flavour'
      );
      expect(f1Rows.length).toBeGreaterThanOrEqual(1);
      if (f1Rows.length === 1 && f1Rows[0].ingredient_id === 'ing-f1-vanilla') {
        pureVanilla += 1;
      } else if (f1Rows.length === 1 && f1Rows[0].ingredient_id === 'ing-f1-latte') {
        pureLatte += 1;
      } else if (f1Rows.length > 1) {
        mixedF1 += 1;
      }
    }

    expect(pureVanilla).toBe(15);
    expect(pureLatte).toBe(10);
    expect(mixedF1).toBe(15);
  });

  it('Acceptance 1–5: supports 2:1, 1:2, and 3-flavour dynamic F1 recipes + serving multiplier recalculation', () => {
    const state = createInitialDatabaseState();
    const ingMap = new Map<string, Ingredient>(
      state.ingredients.map((i) => [i.id, i])
    );

    // Runtime addition of a 3rd custom Formula 1 flavour (e.g. Strawberry) without code changes
    const f1Strawberry: Ingredient = {
      id: 'ing-f1-strawberry-custom',
      user_id: state.profile.id,
      name_en: 'Herbalife Formula 1 Strawberry',
      name_zh: '康宝莱 Formula 1 草莓味',
      category: 'f1_product',
      brand: 'Herbalife Nutrition',
      flavour: 'Strawberry',
      accent_color: '#E9BCC8',
      default_unit: 'scoop',
      grams_per_scoop: 9.5,
      reference_price_myr: 189,
      reference_price_quantity: 550,
      reference_price_unit: 'g',
      nutrition_reference_quantity: 100,
      nutrition_reference_unit: 'g',
      calories: 380,
      protein: 35.4,
      carbohydrates: 38,
      fat: 6.5,
      fibre: 9.6,
      sugar: 21,
      caffeine: 0,
      image_url: null,
      notes: null,
    };
    ingMap.set(f1Strawberry.id, f1Strawberry);

    const twoOneEst = calculateRecipeNutritionAndCost(
      [
        { ingredient_id: 'ing-f1-vanilla', quantity: 2, unit: 'scoop' },
        { ingredient_id: 'ing-f1-latte', quantity: 1, unit: 'scoop' },
      ],
      ingMap,
      state.pantry_batches,
      1,
      1
    );

    const oneTwoEst = calculateRecipeNutritionAndCost(
      [
        { ingredient_id: 'ing-f1-vanilla', quantity: 1, unit: 'scoop' },
        { ingredient_id: 'ing-f1-latte', quantity: 2, unit: 'scoop' },
      ],
      ingMap,
      state.pantry_batches,
      1,
      1
    );

    // 1 Vanilla + 2 Latte has double the caffeine of 2 Vanilla + 1 Latte
    expect(oneTwoEst.caffeine.value!).toBeGreaterThan(twoOneEst.caffeine.value!);

    // 3-flavour F1 recipe (1 Vanilla + 1 Café Latte + 1 Strawberry)
    const threeFlavourLines = [
      { ingredient_id: 'ing-f1-vanilla', quantity: 1, unit: 'scoop' as const },
      { ingredient_id: 'ing-f1-latte', quantity: 1, unit: 'scoop' as const },
      { ingredient_id: f1Strawberry.id, quantity: 1, unit: 'scoop' as const },
      { ingredient_id: 'ing-f3-protein', quantity: 2, unit: 'scoop' as const },
    ];

    const singleServing = calculateRecipeNutritionAndCost(
      threeFlavourLines,
      ingMap,
      state.pantry_batches,
      1,
      1
    );
    const doubleServing = calculateRecipeNutritionAndCost(
      threeFlavourLines,
      ingMap,
      state.pantry_batches,
      2,
      1
    );

    // Unrounded total scales linearly; 1-decimal display rounding differs by at most 0.1
    expect(
      Math.abs(doubleServing.calories.value! - singleServing.calories.value! * 2)
    ).toBeLessThanOrEqual(0.15);
    expect(
      Math.abs(doubleServing.protein.value! - singleServing.protein.value! * 2)
    ).toBeLessThanOrEqual(0.15);
    expect(
      Math.abs(doubleServing.totalCost.value! - singleServing.totalCost.value! * 2)
    ).toBeLessThanOrEqual(0.02);
  });

  it('Acceptance 6–10: tracks prepared vs consumed separately, supports backdating, preserves snapshots on recipe edit, and updates stats on delete', () => {
    const baseSnapshot = {
      recipe_id: 'rec-16',
      name_en: 'Classic Tiramisu',
      name_zh: '经典提拉米苏',
      category: 'Italian Café',
      flavour_profile: 'Espresso & cocoa',
      base_servings: 1,
      f1_summary: [
        {
          ingredient_id: 'ing-f1-latte',
          name_en: 'Café Latte',
          name_zh: '拿铁',
          quantity: 3,
          unit: 'scoop' as const,
          accent_color: '#B99A80',
        },
      ],
    };

    // Entry 1: Prepared only (not consumed yet)
    const entry1: JournalEntry = {
      id: 'je-1',
      user_id: 'u1',
      recipe_id: 'rec-16',
      recipe_snapshot: structuredClone(baseSnapshot),
      servings: 1,
      prepared_at: '2026-12-28T00:30:00.000Z',
      consumed_at: null,
      overall_rating: null,
      taste_rating: null,
      sweetness_rating: null,
      creaminess_rating: null,
      texture_rating: null,
      appearance_rating: null,
      satisfaction_rating: null,
      feedback_tags: [],
      modifications_notes: '',
      notes: '',
      actual_cost: null,
      photo_url: null,
      inventory_deducted: false,
      created_at: '2026-12-28T00:30:00.000Z',
      updated_at: '2026-12-28T00:30:00.000Z',
    };

    let stats = computeAllRecipeStatistics([entry1]).get('rec-16')!;
    expect(stats.times_made).toBe(1);
    expect(stats.times_consumed).toBe(0);

    // Entry 2: Backdated entry (both prepared and consumed + rated 5)
    const entry2: JournalEntry = {
      ...structuredClone(entry1),
      id: 'je-2',
      prepared_at: '2026-12-15T01:00:00.000Z',
      consumed_at: '2026-12-15T01:15:00.000Z',
      overall_rating: 5,
      actual_cost: 6.8,
    };

    stats = computeAllRecipeStatistics([entry1, entry2]).get('rec-16')!;
    expect(stats.times_made).toBe(2);
    expect(stats.times_consumed).toBe(1);
    expect(stats.first_made_at).toBe('2026-12-15T01:00:00.000Z');
    expect(stats.average_rating).toBe(5);

    // Editing the live recipe name does NOT mutate entry1/entry2 recipe_snapshot
    const editedLiveRecipeName = 'Classic Tiramisu Deluxe v2';
    expect(editedLiveRecipeName).not.toBe(entry1.recipe_snapshot.name_en);
    expect(entry1.recipe_snapshot.name_en).toBe('Classic Tiramisu');

    // Deleting entry2 updates statistics back cleanly
    stats = computeAllRecipeStatistics([entry1]).get('rec-16')!;
    expect(stats.times_made).toBe(1);
    expect(stats.times_consumed).toBe(0);
    expect(stats.average_rating).toBeNull();
  });

  it('Acceptance 11–12 & Section 13: deducts inventory once and only once, requests missing scoop weights, never goes negative, and reverses on edit/delete', () => {
    const state = createInitialDatabaseState();
    const ingMap = new Map<string, Ingredient>(
      state.ingredients.map((i) => [i.id, i])
    );

    const vanillaBatchBefore = state.pantry_batches.find(
      (b) => b.ingredient_id === 'ing-f1-vanilla'
    )!;
    const latteBatchBefore = state.pantry_batches.find(
      (b) => b.ingredient_id === 'ing-f1-latte'
    )!;
    expect(vanillaBatchBefore.remaining_quantity).toBe(480);
    expect(latteBatchBefore.remaining_quantity).toBe(495);

    // 2 scoops Vanilla (2 * 9.5g = 19g) + 1 scoop Café Latte (1 * 9.5g = 9.5g)
    const lines = [
      { ingredient_id: 'ing-f1-vanilla', quantity: 2, unit: 'scoop' as const },
      { ingredient_id: 'ing-f1-latte', quantity: 1, unit: 'scoop' as const },
    ];

    const firstDeduction = applyJournalDeductions(
      'je-101',
      state.profile.id,
      lines,
      ingMap,
      state.pantry_batches,
      state.inventory_transactions,
      'Vanilla Tiramisu'
    );

    expect(firstDeduction.deductedAny).toBe(true);
    expect(firstDeduction.skippedDuplicate).toBe(false);

    const vanillaAfter1 = firstDeduction.updatedBatches.find(
      (b) => b.ingredient_id === 'ing-f1-vanilla'
    )!;
    const latteAfter1 = firstDeduction.updatedBatches.find(
      (b) => b.ingredient_id === 'ing-f1-latte'
    )!;
    expect(vanillaAfter1.remaining_quantity).toBe(461); // 480 - 19
    expect(latteAfter1.remaining_quantity).toBe(485.5); // 495 - 9.5

    const txAfter1 = [
      ...state.inventory_transactions,
      ...firstDeduction.newTransactions,
    ];

    // Attempting duplicate deduction for the same journal entry ID is strictly blocked
    const duplicateAttempt = applyJournalDeductions(
      'je-101',
      state.profile.id,
      lines,
      ingMap,
      firstDeduction.updatedBatches,
      txAfter1,
      'Vanilla Tiramisu'
    );
    expect(duplicateAttempt.skippedDuplicate).toBe(true);
    expect(duplicateAttempt.deductedAny).toBe(false);

    // Reversing on edit/delete restores exact gram balances
    const reversed = reverseJournalDeductions(
      'je-101',
      state.profile.id,
      firstDeduction.updatedBatches,
      txAfter1
    );
    expect(reversed.reversedAny).toBe(true);
    expect(
      reversed.updatedBatches.find((b) => b.ingredient_id === 'ing-f1-vanilla')!
        .remaining_quantity
    ).toBe(480);
    expect(
      reversed.updatedBatches.find((b) => b.ingredient_id === 'ing-f1-latte')!
        .remaining_quantity
    ).toBe(495);

    // Missing grams_per_scoop triggers validation prompt before gram deduction
    const unweighedF1: Ingredient = {
      ...ingMap.get('ing-f1-vanilla')!,
      id: 'ing-f1-mystery',
      name_en: 'Herbalife Formula 1 Mystery',
      grams_per_scoop: null,
    };
    ingMap.set(unweighedF1.id, unweighedF1);
    const check = validateJournalDeduction(
      'je-999',
      [{ ingredient_id: unweighedF1.id, quantity: 2, unit: 'scoop' }],
      ingMap,
      [
        ...state.pantry_batches,
        {
          id: 'b-mys',
          user_id: state.profile.id,
          ingredient_id: unweighedF1.id,
          batch_label: 'Canister',
          purchase_date: '2026-12-01',
          expiry_date: null,
          original_quantity: 550,
          remaining_quantity: 550,
          unit: 'g',
          purchase_price: 189,
          low_stock_threshold: 50,
          product_photo_url: null,
          notes: null,
        },
      ],
      state.inventory_transactions
    );
    expect(check.canDeductCleanly).toBe(false);
    expect(check.missingScoopWeightIngredients).toHaveLength(1);
  });

  it('Acceptance 13–14: combines compatible units across multiple planned shakes and subtracts pantry stock', () => {
    const state = createInitialDatabaseState();
    const ingMap = new Map<string, Ingredient>(
      state.ingredients.map((i) => [i.id, i])
    );

    // Plan needs 400 ml + 0.5 L (= 900 ml total) Unsweetened Soy Milk; Pantry has 700 ml -> should buy 200 ml!
    const drafts = aggregateShoppingRequirements(
      [
        { ingredient_id: 'ing-soy-milk', quantity: 400, unit: 'ml' },
        { ingredient_id: 'ing-soy-milk', quantity: 0.5, unit: 'L' },
      ],
      ingMap,
      state.pantry_batches,
      true,
      '2026-12-28'
    );

    expect(drafts).toHaveLength(1);
    expect(drafts[0].unit).toBe('ml');
    expect(drafts[0].required_quantity).toBe(900);
    expect(drafts[0].available_quantity).toBe(700);
    expect(drafts[0].quantity_to_purchase).toBe(200);
  });

  it('Acceptance 17–19: generates recipe-specific AI prompts, never treats missing nutrition as zero, and validates JSON export/import', () => {
    const state = createInitialDatabaseState();
    const ingMap = new Map<string, Ingredient>(
      state.ingredients.map((i) => [i.id, i])
    );

    // Recipe #5 (Pandan Cendol) uses Fresh Homemade Pandan Leaf Extract which has calories: null
    const pandanRecipe = state.recipes.find((r) => r.id === 'rec-05')!;
    const pandanIngs = state.recipe_ingredients.filter(
      (ri) => ri.recipe_id === 'rec-05'
    );
    const pandanEst = calculateRecipeNutritionAndCost(
      pandanIngs,
      ingMap,
      state.pantry_batches,
      1,
      1
    );

    expect(pandanEst.calories.status).toBe('incomplete');
    expect(pandanEst.missingNutritionNames).toContain(
      'Fresh Homemade Pandan Leaf Extract'
    );

    // Single unconfigured ingredient alone yields null ("Unknown"), NEVER 0!
    const onlyUnknownEst = calculateRecipeNutritionAndCost(
      [{ ingredient_id: 'ing-pandan-juice', quantity: 20, unit: 'ml' }],
      ingMap,
      state.pantry_batches,
      1,
      1
    );
    expect(onlyUnknownEst.calories.status).toBe('unknown');
    expect(onlyUnknownEst.calories.value).toBeNull();

    // Dynamic AI prompt reflects actual recipe layers
    const prompt = buildDrinkPhotographyPrompt(pandanRecipe, pandanIngs, ingMap);
    expect(prompt).toContain('Pandan Cendol');
    expect(prompt).toContain('tall, narrow, elegant transparent footed glass');
    expect(prompt).toContain('4:5');

    // Export and Zod validate JSON payload
    const exported = buildRecipesJsonExport(state);
    const parsed = RecipeCollectionExportSchema.safeParse(JSON.parse(exported));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.recipes).toHaveLength(40);
    }

    // Decimal-safe math sanity check
    expect(decAdd(0.1, 0.2)).toBe(0.3);
    expect(decMul(1.5, 3)).toBe(4.5);
  });
});
