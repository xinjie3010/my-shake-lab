import { decAdd, decMul, decSub } from './math';
import { IngredientLineInput } from './calculations';
import {
  Ingredient,
  InventoryTransaction,
  PantryBatch,
} from './types';
import { convertUnit } from './units';

/**
 * Computes net active deducted quantity per pantry_batch_id for a given journal_entry_id.
 * Net active = sum(usage) - sum(reversal).
 */
export function getNetJournalBatchDeductions(
  journalEntryId: string,
  transactions: InventoryTransaction[]
): Map<string, { netQuantity: number; unit: PantryBatch['unit'] }> {
  const map = new Map<string, { netQuantity: number; unit: PantryBatch['unit'] }>();

  for (const tx of transactions) {
    if (tx.journal_entry_id !== journalEntryId) continue;
    if (tx.transaction_type !== 'usage' && tx.transaction_type !== 'reversal') continue;

    const current = map.get(tx.pantry_batch_id) ?? {
      netQuantity: 0,
      unit: tx.unit,
    };

    const mag = Math.abs(tx.quantity);
    const updated =
      tx.transaction_type === 'usage'
        ? decAdd(current.netQuantity, mag, 4)
        : decSub(current.netQuantity, mag, 4);

    map.set(tx.pantry_batch_id, {
      netQuantity: Math.max(0, updated),
      unit: current.unit,
    });
  }

  // Prune zeroed entries
  for (const [batchId, val] of map.entries()) {
    if (val.netQuantity <= 0) {
      map.delete(batchId);
    }
  }

  return map;
}

export function hasActiveJournalDeduction(
  journalEntryId: string,
  transactions: InventoryTransaction[]
): boolean {
  return getNetJournalBatchDeductions(journalEntryId, transactions).size > 0;
}

/**
 * Reverses all active usage deductions for `journalEntryId`, restoring exact quantities
 * to their respective `pantry_batches` and appending `reversal` ledger transactions.
 */
export function reverseJournalDeductions(
  journalEntryId: string,
  userId: string,
  pantryBatches: PantryBatch[],
  transactions: InventoryTransaction[],
  reason = 'Journal entry updated or deleted'
): {
  updatedBatches: PantryBatch[];
  newTransactions: InventoryTransaction[];
  reversedAny: boolean;
} {
  const netByBatch = getNetJournalBatchDeductions(journalEntryId, transactions);
  if (netByBatch.size === 0) {
    return {
      updatedBatches: pantryBatches,
      newTransactions: [],
      reversedAny: false,
    };
  }

  const now = new Date().toISOString();
  const newTransactions: InventoryTransaction[] = [];

  const updatedBatches = pantryBatches.map((batch) => {
    const net = netByBatch.get(batch.id);
    if (!net || net.netQuantity <= 0) return batch;

    newTransactions.push({
      id: `tx-rev-${journalEntryId}-${batch.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: userId,
      pantry_batch_id: batch.id,
      journal_entry_id: journalEntryId,
      transaction_type: 'reversal',
      quantity: net.netQuantity,
      unit: batch.unit,
      created_at: now,
      notes: reason,
    });

    return {
      ...batch,
      remaining_quantity: decAdd(batch.remaining_quantity, net.netQuantity, 4),
    };
  });

  return {
    updatedBatches,
    newTransactions,
    reversedAny: newTransactions.length > 0,
  };
}

/**
 * Deducts ingredient lines across active pantry batches in FEFO/FIFO order (earliest expiry first).
 * - Idempotent: refuses duplicate deduction if `journalEntryId` already has active net deductions.
 * - Non-negative: caps deduction at available stock (`remaining_quantity >= 0` always).
 * - Tracks each Formula 1 flavour and ingredient independently using configured `grams_per_scoop`.
 */
export function applyJournalDeductions(
  journalEntryId: string,
  userId: string,
  lines: IngredientLineInput[],
  ingredientsMap: Map<string, Ingredient>,
  pantryBatches: PantryBatch[],
  existingTransactions: InventoryTransaction[],
  recipeName = 'Shake'
): {
  updatedBatches: PantryBatch[];
  newTransactions: InventoryTransaction[];
  deductedAny: boolean;
  skippedDuplicate: boolean;
  shortfalls: Array<{ ingredientName: string; shortfall: number; unit: string }>;
} {
  if (hasActiveJournalDeduction(journalEntryId, existingTransactions)) {
    return {
      updatedBatches: pantryBatches,
      newTransactions: [],
      deductedAny: false,
      skippedDuplicate: true,
      shortfalls: [],
    };
  }

  const workingBatches = pantryBatches.map((b) => ({ ...b }));
  const newTransactions: InventoryTransaction[] = [];
  const shortfalls: Array<{ ingredientName: string; shortfall: number; unit: string }> = [];
  const now = new Date().toISOString();

  // Merge identical ingredients with compatible units in this log first
  const mergedLines: IngredientLineInput[] = [];
  for (const line of lines) {
    if (line.quantity <= 0) continue;
    const ing = ingredientsMap.get(line.ingredient_id);
    if (!ing) continue;
    if (
      ing.id === 'ing-water' ||
      ing.name_en.toLowerCase() === 'cold water' ||
      ing.name_en.toLowerCase() === 'ice cubes'
    ) {
      continue;
    }

    const existing = mergedLines.find((m) => m.ingredient_id === line.ingredient_id);
    if (existing) {
      const conv = convertUnit(line.quantity, line.unit, existing.unit, ing);
      if (conv !== null) {
        existing.quantity = decAdd(existing.quantity, conv, 4);
        continue;
      }
    }
    mergedLines.push({ ...line });
  }

  for (const line of mergedLines) {
    const ing = ingredientsMap.get(line.ingredient_id);
    if (!ing) continue;

    // Sort matching batches with stock > 0 by earliest expiry_date, then purchase_date (FEFO/FIFO)
    const candidateBatches = workingBatches
      .filter((b) => b.ingredient_id === ing.id && b.remaining_quantity > 0)
      .sort((a, b) => {
        const expA = a.expiry_date ?? '9999-12-31';
        const expB = b.expiry_date ?? '9999-12-31';
        if (expA !== expB) return expA.localeCompare(expB);
        return a.purchase_date.localeCompare(b.purchase_date);
      });

    let remainingNeedInLineUnit = line.quantity;

    for (const batch of candidateBatches) {
      if (remainingNeedInLineUnit <= 0) break;

      const needInBatchUnit = convertUnit(
        remainingNeedInLineUnit,
        line.unit,
        batch.unit,
        ing
      );
      if (needInBatchUnit === null || needInBatchUnit <= 0) continue;

      const takeInBatchUnit = Math.min(batch.remaining_quantity, needInBatchUnit);
      if (takeInBatchUnit <= 0) continue;

      batch.remaining_quantity = Math.max(
        0,
        decSub(batch.remaining_quantity, takeInBatchUnit, 4)
      );

      const satisfiedInLineUnit = convertUnit(
        takeInBatchUnit,
        batch.unit,
        line.unit,
        ing
      );
      if (satisfiedInLineUnit !== null) {
        remainingNeedInLineUnit = Math.max(
          0,
          decSub(remainingNeedInLineUnit, satisfiedInLineUnit, 4)
        );
      } else {
        remainingNeedInLineUnit = 0;
      }

      newTransactions.push({
        id: `tx-use-${journalEntryId}-${batch.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: userId,
        pantry_batch_id: batch.id,
        journal_entry_id: journalEntryId,
        transaction_type: 'usage',
        quantity: takeInBatchUnit,
        unit: batch.unit,
        created_at: now,
        notes: `Used for ${recipeName}`,
      });
    }

    if (remainingNeedInLineUnit > 0.001) {
      shortfalls.push({
        ingredientName: ing.name_en,
        shortfall: decMul(remainingNeedInLineUnit, 1, 2),
        unit: line.unit,
      });
    }
  }

  return {
    updatedBatches: workingBatches,
    newTransactions,
    deductedAny: newTransactions.length > 0,
    skippedDuplicate: false,
    shortfalls,
  };
}
