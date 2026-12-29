import { getNetJournalBatchDeductions } from './inventory-engine';
import { decAdd, decDiv, decMul, decSub, decSum, roundCurrency } from './math';
import {
  DerivedRecipeStats,
  Ingredient,
  InventoryTransaction,
  JournalEntry,
  MeasurementUnit,
  PantryBatch,
  RecipeComponentType,
  RecipeIngredient,
} from './types';
import { canonicaliseQuantity, convertUnit } from './units';

export type EstimateCompleteness = 'complete' | 'incomplete' | 'unknown';

export interface MetricEstimate {
  value: number | null; // null when status === 'unknown' (NEVER treat all-missing as 0)
  status: EstimateCompleteness;
  missingIngredients: string[];
}

export interface RecipeEstimates {
  calories: MetricEstimate;
  protein: MetricEstimate;
  carbohydrates: MetricEstimate;
  fat: MetricEstimate;
  fibre: MetricEstimate;
  sugar: MetricEstimate;
  caffeine: MetricEstimate;
  costPerServing: MetricEstimate;
  totalCost: MetricEstimate;
  overallNutritionStatus: EstimateCompleteness;
  missingNutritionNames: string[];
  missingCostNames: string[];
}

export interface IngredientLineInput {
  ingredient_id: string;
  quantity: number;
  unit: MeasurementUnit;
  component_type?: RecipeComponentType;
}

const NUTRITION_KEYS = [
  'calories',
  'protein',
  'carbohydrates',
  'fat',
  'fibre',
  'sugar',
  'caffeine',
] as const;

type NutritionKey = (typeof NUTRITION_KEYS)[number];

/**
 * Resolves unit price in MYR for a desired quantity & unit of an ingredient.
 * Priority 1: Active pantry batches with purchase_price > 0
 * Priority 2: Ingredient reference_price_myr / reference_price_quantity
 * Returns null if cost cannot be determined or unit cannot be converted.
 */
export function resolveIngredientLineCost(
  ingredient: Ingredient | undefined,
  quantity: number,
  unit: MeasurementUnit,
  pantryBatches: PantryBatch[]
): number | null {
  if (!ingredient) return null;
  if (quantity === 0) return 0;

  // Explicit zero-cost items like tap/filtered water
  if (
    ingredient.reference_price_myr === 0 &&
    ingredient.reference_price_quantity &&
    ingredient.reference_price_quantity > 0
  ) {
    return 0;
  }

  // Check pantry batches with valid purchase prices
  const batchesWithPrice = pantryBatches.filter(
    (b) =>
      b.ingredient_id === ingredient.id &&
      b.purchase_price !== null &&
      b.original_quantity > 0
  );

  if (batchesWithPrice.length > 0) {
    // Prefer batches with remaining stock; fallback to historical batches
    const activeBatches = batchesWithPrice.filter((b) => b.remaining_quantity > 0);
    const pool = activeBatches.length > 0 ? activeBatches : batchesWithPrice;

    let totalCostInUnit = 0;
    let matchedCount = 0;

    for (const batch of pool) {
      const convertedQty = convertUnit(quantity, unit, batch.unit, ingredient);
      if (convertedQty !== null && batch.purchase_price !== null) {
        const unitCost = batch.purchase_price / batch.original_quantity;
        totalCostInUnit += convertedQty * unitCost;
        matchedCount += 1;
      }
    }

    if (matchedCount > 0) {
      return decDiv(totalCostInUnit, matchedCount, 4);
    }
  }

  // Fallback to reference price on ingredient
  if (
    ingredient.reference_price_myr !== null &&
    ingredient.reference_price_quantity !== null &&
    ingredient.reference_price_quantity > 0 &&
    ingredient.reference_price_unit !== null
  ) {
    const converted = convertUnit(
      quantity,
      unit,
      ingredient.reference_price_unit,
      ingredient
    );
    if (converted !== null) {
      const unitPrice =
        ingredient.reference_price_myr / ingredient.reference_price_quantity;
      return decMul(converted, unitPrice, 4);
    }
  }

  return null;
}

/**
 * Computes nutrition and MYR cost estimates for any list of ingredient lines.
 * Strictly distinguishes missing nutrition/cost data from zero (Acceptance Test 18).
 */
export function calculateRecipeNutritionAndCost(
  lines: IngredientLineInput[],
  ingredientsMap: Map<string, Ingredient>,
  pantryBatches: PantryBatch[],
  servingMultiplier = 1,
  baseServings = 1
): RecipeEstimates {
  const effectiveServings = decMul(baseServings || 1, servingMultiplier || 1, 4) || 1;

  const metricAccum: Record<
    NutritionKey,
    { sum: number; knownCount: number; missing: Set<string> }
  > = {
    calories: { sum: 0, knownCount: 0, missing: new Set() },
    protein: { sum: 0, knownCount: 0, missing: new Set() },
    carbohydrates: { sum: 0, knownCount: 0, missing: new Set() },
    fat: { sum: 0, knownCount: 0, missing: new Set() },
    fibre: { sum: 0, knownCount: 0, missing: new Set() },
    sugar: { sum: 0, knownCount: 0, missing: new Set() },
    caffeine: { sum: 0, knownCount: 0, missing: new Set() },
  };

  let costSum = 0;
  let costKnownCount = 0;
  const missingCostSet = new Set<string>();
  const activeLines = lines.filter((l) => l.quantity > 0);

  for (const line of activeLines) {
    const ing = ingredientsMap.get(line.ingredient_id);
    const scaledQty = decMul(line.quantity, servingMultiplier, 4);
    const label = ing ? ing.name_en : 'Unknown ingredient';

    // Cost evaluation
    const lineCost = resolveIngredientLineCost(ing, scaledQty, line.unit, pantryBatches);
    if (lineCost !== null) {
      costSum = decAdd(costSum, lineCost, 4);
      costKnownCount += 1;
    } else {
      missingCostSet.add(label);
    }

    // Nutrition evaluation
    if (
      !ing ||
      !ing.nutrition_reference_quantity ||
      ing.nutrition_reference_quantity <= 0 ||
      !ing.nutrition_reference_unit
    ) {
      for (const key of NUTRITION_KEYS) {
        metricAccum[key].missing.add(label);
      }
      continue;
    }

    const convertedForNutr = convertUnit(
      scaledQty,
      line.unit,
      ing.nutrition_reference_unit,
      ing
    );

    if (convertedForNutr === null) {
      for (const key of NUTRITION_KEYS) {
        metricAccum[key].missing.add(label);
      }
      continue;
    }

    const ratio = convertedForNutr / ing.nutrition_reference_quantity;

    for (const key of NUTRITION_KEYS) {
      const refVal = ing[key];
      if (refVal === null || refVal === undefined) {
        metricAccum[key].missing.add(label);
      } else {
        metricAccum[key].sum = decAdd(metricAccum[key].sum, decMul(refVal, ratio, 4), 4);
        metricAccum[key].knownCount += 1;
      }
    }
  }

  const buildMetric = (
    knownCount: number,
    sum: number,
    missingSet: Set<string>,
    divideByServings = false,
    roundToCurrency = false
  ): MetricEstimate => {
    const missingIngredients = Array.from(missingSet);
    if (activeLines.length === 0) {
      return { value: 0, status: 'complete', missingIngredients: [] };
    }
    if (knownCount === 0) {
      return { value: null, status: 'unknown', missingIngredients };
    }
    const rawVal = divideByServings ? decDiv(sum, effectiveServings, 4) : sum;
    const finalVal = roundToCurrency
      ? roundCurrency(rawVal)
      : Math.round(rawVal * 10) / 10;
    return {
      value: finalVal,
      status: missingIngredients.length === 0 ? 'complete' : 'incomplete',
      missingIngredients,
    };
  };

  const calories = buildMetric(
    metricAccum.calories.knownCount,
    metricAccum.calories.sum,
    metricAccum.calories.missing
  );
  const protein = buildMetric(
    metricAccum.protein.knownCount,
    metricAccum.protein.sum,
    metricAccum.protein.missing
  );
  const carbohydrates = buildMetric(
    metricAccum.carbohydrates.knownCount,
    metricAccum.carbohydrates.sum,
    metricAccum.carbohydrates.missing
  );
  const fat = buildMetric(
    metricAccum.fat.knownCount,
    metricAccum.fat.sum,
    metricAccum.fat.missing
  );
  const fibre = buildMetric(
    metricAccum.fibre.knownCount,
    metricAccum.fibre.sum,
    metricAccum.fibre.missing
  );
  const sugar = buildMetric(
    metricAccum.sugar.knownCount,
    metricAccum.sugar.sum,
    metricAccum.sugar.missing
  );
  const caffeine = buildMetric(
    metricAccum.caffeine.knownCount,
    metricAccum.caffeine.sum,
    metricAccum.caffeine.missing
  );

  const totalCost = buildMetric(
    costKnownCount,
    costSum,
    missingCostSet,
    false,
    true
  );
  const costPerServing = buildMetric(
    costKnownCount,
    costSum,
    missingCostSet,
    true,
    true
  );

  // Overall nutrition status reflects core macros (calories & protein)
  const coreMissing = new Set<string>([
    ...calories.missingIngredients,
    ...protein.missingIngredients,
  ]);
  const overallNutritionStatus: EstimateCompleteness =
    calories.status === 'unknown' && protein.status === 'unknown'
      ? 'unknown'
      : coreMissing.size > 0
      ? 'incomplete'
      : 'complete';

  return {
    calories,
    protein,
    carbohydrates,
    fat,
    fibre,
    sugar,
    caffeine,
    costPerServing,
    totalCost,
    overallNutritionStatus,
    missingNutritionNames: Array.from(coreMissing),
    missingCostNames: Array.from(missingCostSet),
  };
}

/**
 * Derives personal recipe statistics directly from journal entries.
 */
export function computeAllRecipeStatistics(
  journalEntries: JournalEntry[]
): Map<string, DerivedRecipeStats> {
  const map = new Map<string, DerivedRecipeStats>();

  const grouped = new Map<string, JournalEntry[]>();
  for (const entry of journalEntries) {
    const rid = entry.recipe_id ?? entry.recipe_snapshot?.recipe_id;
    if (!rid) continue;
    const list = grouped.get(rid) ?? [];
    list.push(entry);
    grouped.set(rid, list);
  }

  for (const [recipe_id, entries] of grouped.entries()) {
    const madeDates = entries
      .map((e) => e.prepared_at)
      .filter((d): d is string => Boolean(d))
      .sort();
    const consumedDates = entries
      .map((e) => e.consumed_at)
      .filter((d): d is string => Boolean(d))
      .sort();
    const ratings = entries
      .map((e) => e.overall_rating)
      .filter((r): r is number => r !== null && r !== undefined && r > 0);
    const costs = entries
      .map((e) => e.actual_cost)
      .filter((c): c is number => c !== null && c !== undefined && c >= 0);

    map.set(recipe_id, {
      recipe_id,
      times_made: madeDates.length,
      times_consumed: consumedDates.length,
      first_made_at: madeDates[0] ?? null,
      last_made_at: madeDates[madeDates.length - 1] ?? null,
      last_consumed_at: consumedDates[consumedDates.length - 1] ?? null,
      average_rating:
        ratings.length > 0
          ? Math.round((decSum(ratings) / ratings.length) * 10) / 10
          : null,
      rating_count: ratings.length,
      average_actual_cost:
        costs.length > 0 ? roundCurrency(decSum(costs) / costs.length) : null,
    });
  }

  return map;
}

export function getEmptyRecipeStats(recipe_id: string): DerivedRecipeStats {
  return {
    recipe_id,
    times_made: 0,
    times_consumed: 0,
    first_made_at: null,
    last_made_at: null,
    last_consumed_at: null,
    average_rating: null,
    rating_count: 0,
    average_actual_cost: null,
  };
}

/**
 * Computes available stock for an ingredient in a target unit across active pantry batches.
 */
export function getAvailablePantryQuantity(
  ingredient: Ingredient,
  targetUnit: MeasurementUnit,
  pantryBatches: PantryBatch[],
  todayDateStr?: string
): {
  available: number;
  needsScoopWeight: boolean;
  activeBatchCount: number;
} {
  // Tap/filtered water is always available at home
  if (ingredient.id === 'ing-water' || ingredient.name_en.toLowerCase() === 'cold water') {
    return { available: 999999, needsScoopWeight: false, activeBatchCount: 1 };
  }

  const batches = pantryBatches.filter(
    (b) =>
      b.ingredient_id === ingredient.id &&
      b.remaining_quantity > 0 &&
      (!todayDateStr || !b.expiry_date || b.expiry_date >= todayDateStr)
  );

  let total = 0;
  let needsScoopWeight = false;

  for (const batch of batches) {
    const converted = convertUnit(
      batch.remaining_quantity,
      batch.unit,
      targetUnit,
      ingredient
    );
    if (converted !== null) {
      total = decAdd(total, converted, 4);
    } else if (
      (targetUnit === 'scoop' || batch.unit === 'scoop') &&
      (!ingredient.grams_per_scoop || ingredient.grams_per_scoop <= 0)
    ) {
      needsScoopWeight = true;
    }
  }

  return {
    available: total,
    needsScoopWeight,
    activeBatchCount: batches.length,
  };
}

/**
 * Evaluates which ingredients in a recipe are available or missing from the pantry.
 */
export function checkRecipePantryAvailability(
  recipeIngredients: RecipeIngredient[],
  ingredientsMap: Map<string, Ingredient>,
  pantryBatches: PantryBatch[],
  servingMultiplier = 1,
  todayDateStr?: string
): {
  canMakeAll: boolean;
  missingCount: number;
  missingItems: Array<{
    ingredient: Ingredient;
    required: number;
    available: number;
    shortfall: number;
    unit: MeasurementUnit;
    needsScoopWeight: boolean;
  }>;
} {
  // Aggregate same ingredient + compatible units within the recipe first
  const grouped = new Map<
    string,
    { ingredient: Ingredient; required: number; unit: MeasurementUnit }
  >();

  for (const ri of recipeIngredients) {
    const ing = ingredientsMap.get(ri.ingredient_id);
    if (!ing) continue;
    if (ing.id === 'ing-water' || ing.name_en.toLowerCase() === 'cold water' || ing.name_en.toLowerCase() === 'ice cubes') {
      continue;
    }
    const scaled = decMul(ri.quantity, servingMultiplier, 4);
    const existing = grouped.get(ing.id);
    if (!existing) {
      grouped.set(ing.id, { ingredient: ing, required: scaled, unit: ri.unit });
    } else {
      const conv = convertUnit(scaled, ri.unit, existing.unit, ing);
      if (conv !== null) {
        existing.required = decAdd(existing.required, conv, 4);
      }
    }
  }

  const missingItems: Array<{
    ingredient: Ingredient;
    required: number;
    available: number;
    shortfall: number;
    unit: MeasurementUnit;
    needsScoopWeight: boolean;
  }> = [];

  for (const item of grouped.values()) {
    const stock = getAvailablePantryQuantity(
      item.ingredient,
      item.unit,
      pantryBatches,
      todayDateStr
    );
    if (stock.available < item.required) {
      missingItems.push({
        ingredient: item.ingredient,
        required: item.required,
        available: stock.available,
        shortfall: decSub(item.required, stock.available, 4),
        unit: item.unit,
        needsScoopWeight: stock.needsScoopWeight,
      });
    }
  }

  return {
    canMakeAll: missingItems.length === 0,
    missingCount: missingItems.length,
    missingItems,
  };
}

export interface PantryDeductionCheck {
  canDeductCleanly: boolean;
  alreadyDeducted: boolean;
  missingScoopWeightIngredients: Ingredient[];
  insufficientStockItems: Array<{
    ingredient: Ingredient;
    requested: number;
    available: number;
    unit: MeasurementUnit;
  }>;
}

/**
 * Validates a proposed journal inventory deduction BEFORE mutating batches.
 * - Prevents duplicate deductions (Acceptance Test 11)
 * - Requests scoop weight when scoop<->gram conversion lacks grams_per_scoop (Section 13)
 * - Reports insufficient stock so negative stock is never silently created (Section 13)
 */
export function validateJournalDeduction(
  journalEntryId: string,
  lines: IngredientLineInput[],
  ingredientsMap: Map<string, Ingredient>,
  pantryBatches: PantryBatch[],
  existingTransactions: InventoryTransaction[],
  allowReversalForEdit = false
): PantryDeductionCheck {
  const netDeductions = getNetJournalBatchDeductions(
    journalEntryId,
    existingTransactions
  );

  if (netDeductions.size > 0 && !allowReversalForEdit) {
    return {
      canDeductCleanly: false,
      alreadyDeducted: true,
      missingScoopWeightIngredients: [],
      insufficientStockItems: [],
    };
  }

  // Simulate virtual batches if reversing prior edit transactions first
  const virtualBatches = pantryBatches.map((b) => ({ ...b }));
  if (allowReversalForEdit && netDeductions.size > 0) {
    for (const [batchId, net] of netDeductions.entries()) {
      const batch = virtualBatches.find((b) => b.id === batchId);
      if (batch) {
        batch.remaining_quantity = decAdd(batch.remaining_quantity, net.netQuantity, 4);
      }
    }
  }

  const missingScoopMap = new Map<string, Ingredient>();
  const insufficientStockItems: PantryDeductionCheck['insufficientStockItems'] = [];

  // Combine lines that use the same ingredient + unit (e.g. Oreo in both the
  // bottom layer and the topping) so stock is checked against the total amount.
  const combinedLines = new Map<string, IngredientLineInput>();
  for (const line of lines) {
    if (line.quantity <= 0) continue;
    const key = `${line.ingredient_id}::${line.unit}`;
    const existing = combinedLines.get(key);
    if (existing) {
      existing.quantity = decAdd(existing.quantity, line.quantity, 4);
    } else {
      combinedLines.set(key, { ...line });
    }
  }

  for (const line of combinedLines.values()) {
    const ing = ingredientsMap.get(line.ingredient_id);
    if (!ing) continue;
    if (ing.id === 'ing-water' || ing.name_en.toLowerCase() === 'cold water' || ing.name_en.toLowerCase() === 'ice cubes') {
      continue;
    }

    const ingBatches = virtualBatches.filter(
      (b) => b.ingredient_id === ing.id && b.remaining_quantity > 0
    );

    // Check if scoop weight is missing when converting between scoop and mass batches
    const hasMassBatch = ingBatches.some((b) => b.unit === 'g' || b.unit === 'kg');
    const hasScoopBatch = ingBatches.some((b) => b.unit === 'scoop');
    if (
      ((line.unit === 'scoop' && (hasMassBatch || ing.default_unit === 'g')) ||
        ((line.unit === 'g' || line.unit === 'kg') && hasScoopBatch)) &&
      (!ing.grams_per_scoop || ing.grams_per_scoop <= 0)
    ) {
      missingScoopMap.set(ing.id, ing);
      continue;
    }

    const stock = getAvailablePantryQuantity(ing, line.unit, virtualBatches);
    if (stock.needsScoopWeight) {
      missingScoopMap.set(ing.id, ing);
      continue;
    }

    if (stock.available < line.quantity) {
      insufficientStockItems.push({
        ingredient: ing,
        requested: line.quantity,
        available: stock.available,
        unit: line.unit,
      });
    }
  }

  const missingScoopWeightIngredients = Array.from(missingScoopMap.values());

  return {
    canDeductCleanly:
      missingScoopWeightIngredients.length === 0 && insufficientStockItems.length === 0,
    alreadyDeducted: false,
    missingScoopWeightIngredients,
    insufficientStockItems,
  };
}

export interface AggregatedShoppingDraft {
  ingredient_id: string;
  ingredient: Ingredient;
  required_quantity: number;
  available_quantity: number;
  quantity_to_purchase: number;
  unit: MeasurementUnit;
  estimated_cost: number | null;
}

/**
 * Combines compatible ingredient quantities across multiple recipes/servings
 * and subtracts available pantry stock (Acceptance Tests 13 & 14).
 */
export function aggregateShoppingRequirements(
  lines: IngredientLineInput[],
  ingredientsMap: Map<string, Ingredient>,
  pantryBatches: PantryBatch[],
  subtractPantry = true,
  todayDateStr?: string
): AggregatedShoppingDraft[] {
  // Key by `${ingredient_id}::${canonical_unit}` so incompatible units stay separate instead of corrupting
  const buckets = new Map<
    string,
    { ingredient: Ingredient; required: number; unit: MeasurementUnit }
  >();

  for (const line of lines) {
    if (line.quantity <= 0) continue;
    const ing = ingredientsMap.get(line.ingredient_id);
    if (!ing) continue;
    if (ing.id === 'ing-water' || ing.name_en.toLowerCase() === 'cold water' || ing.name_en.toLowerCase() === 'ice cubes') {
      continue;
    }

    const canonical = canonicaliseQuantity(
      line.quantity,
      line.unit,
      ing.default_unit,
      ing
    );
    const key = `${ing.id}::${canonical.unit}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.required = decAdd(existing.required, canonical.quantity, 4);
    } else {
      buckets.set(key, {
        ingredient: ing,
        required: canonical.quantity,
        unit: canonical.unit,
      });
    }
  }

  const drafts: AggregatedShoppingDraft[] = [];

  for (const bucket of buckets.values()) {
    const stock = subtractPantry
      ? getAvailablePantryQuantity(
          bucket.ingredient,
          bucket.unit,
          pantryBatches,
          todayDateStr
        )
      : { available: 0 };

    const availableUsed = Math.min(bucket.required, stock.available);
    const toPurchase = decSub(bucket.required, availableUsed, 4);

    if (toPurchase > 0) {
      const rawCost = resolveIngredientLineCost(
        bucket.ingredient,
        toPurchase,
        bucket.unit,
        pantryBatches
      );
      drafts.push({
        ingredient_id: bucket.ingredient.id,
        ingredient: bucket.ingredient,
        required_quantity: bucket.required,
        available_quantity: stock.available,
        quantity_to_purchase: toPurchase,
        unit: bucket.unit,
        estimated_cost: rawCost !== null ? roundCurrency(rawCost) : null,
      });
    }
  }

  return drafts;
}
