import { decDiv, decMul } from './math';
import { Ingredient, MeasurementUnit } from './types';

export type UnitDimension = 'mass' | 'volume' | 'scoop' | 'count';

export function getUnitDimension(unit: MeasurementUnit): UnitDimension {
  switch (unit) {
    case 'g':
    case 'kg':
      return 'mass';
    case 'ml':
    case 'L':
    case 'tbsp':
    case 'tsp':
      return 'volume';
    case 'scoop':
      return 'scoop';
    default:
      return 'count';
  }
}

/**
 * Converts a quantity from `fromUnit` to `toUnit`.
 * Returns `null` if conversion is incompatible or requires a missing `grams_per_scoop` value.
 */
export function convertUnit(
  quantity: number,
  fromUnit: MeasurementUnit,
  toUnit: MeasurementUnit,
  ingredient?: Pick<Ingredient, 'grams_per_scoop'> | null
): number | null {
  if (fromUnit === toUnit) return quantity;

  const fromDim = getUnitDimension(fromUnit);
  const toDim = getUnitDimension(toUnit);

  // Mass <-> Mass (base: grams)
  if (fromDim === 'mass' && toDim === 'mass') {
    const inGrams = fromUnit === 'kg' ? decMul(quantity, 1000) : quantity;
    return toUnit === 'kg' ? decDiv(inGrams, 1000, 4) : inGrams;
  }

  // Volume <-> Volume (base: ml)
  if (fromDim === 'volume' && toDim === 'volume') {
    const toMlMap: Record<string, number> = {
      ml: 1,
      L: 1000,
      tbsp: 15,
      tsp: 5,
    };
    const inMl = decMul(quantity, toMlMap[fromUnit] ?? 1);
    return decDiv(inMl, toMlMap[toUnit] ?? 1, 4);
  }

  // Scoop <-> Mass (requires configured grams_per_scoop on ingredient)
  const gps = ingredient?.grams_per_scoop ?? null;
  if (fromUnit === 'scoop' && toDim === 'mass') {
    if (!gps || gps <= 0) return null;
    const inGrams = decMul(quantity, gps);
    return toUnit === 'kg' ? decDiv(inGrams, 1000, 4) : inGrams;
  }

  if (fromDim === 'mass' && toUnit === 'scoop') {
    if (!gps || gps <= 0) return null;
    const inGrams = fromUnit === 'kg' ? decMul(quantity, 1000) : quantity;
    return decDiv(inGrams, gps, 4);
  }

  // For water/milk/yogurt/powders where nutrition reference is in g and usage is tbsp/tsp (approx 1g/ml culinary density only when explicitly converting tbsp/tsp to g for culinary liquids/powders? No — keep strict unless same dimension, except standard tbsp=15g / tsp=5g only if explicitly supported? Wait: keep strict! Define ingredient reference units cleanly so units match.)
  return null;
}

/**
 * Normalises compatible quantities to a canonical unit for shopping list aggregation.
 * - Mass -> 'g' (or displays 'kg' if >= 1000g in UI)
 * - Volume -> 'ml'
 * - Scoop -> 'g' if ingredient has grams_per_scoop and target prefers mass, otherwise keeps 'scoop'
 */
export function canonicaliseQuantity(
  quantity: number,
  unit: MeasurementUnit,
  preferredUnit?: MeasurementUnit,
  ingredient?: Pick<Ingredient, 'grams_per_scoop'> | null
): { quantity: number; unit: MeasurementUnit } {
  if (preferredUnit) {
    const converted = convertUnit(quantity, unit, preferredUnit, ingredient);
    if (converted !== null) {
      return { quantity: converted, unit: preferredUnit };
    }
  }

  const dim = getUnitDimension(unit);
  if (dim === 'mass' && unit === 'kg') {
    return { quantity: decMul(quantity, 1000), unit: 'g' };
  }
  if (dim === 'volume' && unit !== 'ml') {
    const ml = convertUnit(quantity, unit, 'ml', ingredient);
    if (ml !== null) return { quantity: ml, unit: 'ml' };
  }
  return { quantity, unit };
}

export function areUnitsCompatible(
  unitA: MeasurementUnit,
  unitB: MeasurementUnit,
  ingredient?: Pick<Ingredient, 'grams_per_scoop'> | null
): boolean {
  return convertUnit(1, unitA, unitB, ingredient) !== null;
}
