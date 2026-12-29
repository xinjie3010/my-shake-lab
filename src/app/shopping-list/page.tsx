'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRightToLine,
  Check,
  Copy,
  Download,
  PackagePlus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import { IngredientIcon } from '@/components/visuals/IngredientIcon';
import { CATEGORY_LABELS, tText } from '@/lib/i18n';
import { decSum, formatCurrency, formatQuantity } from '@/lib/math';
import { triggerFileDownload } from '@/lib/portability';
import { getLocalDateString } from '@/lib/timezone';
import { IngredientCategory, MeasurementUnit, ShoppingItem } from '@/lib/types';

export default function ShoppingListPage() {
  const {
    state,
    ingredientsMap,
    addCustomShoppingItem,
    updateShoppingItem,
    toggleShoppingItemPurchased,
    deleteShoppingItem,
    clearPurchasedShoppingItems,
    movePurchasedItemsToPantry,
    generateShoppingFromLowStock,
    addIngredientsToShoppingList,
    addToast,
  } = useShakeLab();

  const lang = state.profile.language || 'en';
  const todayStr = getLocalDateString(new Date(), state.profile.timezone);

  // Add Manual Item State
  const [customName, setCustomName] = useState('');
  const [customIngId, setCustomIngId] = useState('');
  const [customCategory, setCustomCategory] =
    useState<IngredientCategory>('fruit');
  const [customQty, setCustomQty] = useState('1');
  const [customUnit, setCustomUnit] = useState<MeasurementUnit>('pc');
  const [customCost, setCustomCost] = useState('');

  // Quick Add from Single Recipe selector
  const [quickRecipeId, setQuickRecipeId] = useState('');

  // Explicit Move-Purchased-To-Pantry Modal (Checking off NEVER auto-adds to Pantry!)
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [moveDrafts, setMoveDrafts] = useState<
    Record<string, { price: string; expiry: string; qty: string }>
  >({});

  const groupedByCategory = useMemo(() => {
    const map = new Map<IngredientCategory, ShoppingItem[]>();
    for (const item of state.shopping_items) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [state.shopping_items]);

  const unmovedPurchasedItems = useMemo(
    () => state.shopping_items.filter((s) => s.purchased && !s.moved_to_pantry),
    [state.shopping_items]
  );

  const totalEstimatedPendingMyr = useMemo(
    () =>
      decSum(
        state.shopping_items
          .filter((s) => !s.purchased && s.estimated_cost !== null)
          .map((s) => s.estimated_cost!)
      ),
    [state.shopping_items]
  );

  const buildPlainTextShoppingList = () => {
    const lines: string[] = [`My Shake Lab — Shopping List (${todayStr})`, ''];
    for (const [cat, items] of groupedByCategory) {
      lines.push(`[${CATEGORY_LABELS[cat].en}]`);
      for (const it of items) {
        const ing = it.ingredient_id ? ingredientsMap.get(it.ingredient_id) : null;
        const label = ing ? `${ing.name_en} (${ing.name_zh})` : it.custom_name;
        const check = it.purchased ? '[x]' : '[ ]';
        const priceStr =
          it.estimated_cost !== null ? ` (~${formatCurrency(it.estimated_cost)})` : '';
        lines.push(`${check} ${label}: ${formatQuantity(it.quantity)} ${it.unit}${priceStr}`);
      }
      lines.push('');
    }
    return lines.join('\n');
  };

  const openMoveToPantryModal = () => {
    const drafts: Record<string, { price: string; expiry: string; qty: string }> = {};
    for (const item of unmovedPurchasedItems) {
      drafts[item.id] = {
        price: item.estimated_cost !== null ? item.estimated_cost.toFixed(2) : '',
        expiry: '',
        qty: String(item.quantity),
      };
    }
    setMoveDrafts(drafts);
    setShowMoveModal(true);
  };

  return (
    <div className="space-y-6 animate-cafe-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
            {tText(lang, 'Smart Shopping List', '智能超市采购清单')}
          </h1>
          <p className="text-sm text-cafe-muted">
            Combines compatible units &amp; subtracts available Pantry stock · Est.
            remaining: <strong>{formatCurrency(totalEstimatedPendingMyr)}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => generateShoppingFromLowStock()}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-cafe-border bg-white px-3.5 py-2.5 text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
          >
            <Sparkles className="w-3.5 h-3.5 text-cafe-latte" />
            <span>+ Low-Stock Items</span>
          </button>

          <button
            type="button"
            disabled={state.shopping_items.length === 0}
            onClick={() => {
              navigator.clipboard.writeText(buildPlainTextShoppingList());
              addToast('Shopping list copied to clipboard!');
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-cafe-border bg-white px-3.5 py-2.5 text-xs font-semibold text-cafe-text hover:bg-cafe-bg disabled:opacity-40"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy List</span>
          </button>

          <button
            type="button"
            disabled={state.shopping_items.length === 0}
            onClick={() =>
              triggerFileDownload(
                `my-shake-lab-shopping-${todayStr}.txt`,
                buildPlainTextShoppingList(),
                'text/plain;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-2xl border border-cafe-border bg-white px-3.5 py-2.5 text-xs font-semibold text-cafe-text hover:bg-cafe-bg disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>

          {unmovedPurchasedItems.length > 0 && (
            <button
              type="button"
              onClick={openMoveToPantryModal}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-cafe-coffee text-white px-4 py-2.5 text-xs font-semibold hover:bg-[#46342A] shadow-sm"
            >
              <PackagePlus className="w-4 h-4" />
              <span>Move {unmovedPurchasedItems.length} Purchased to Pantry</span>
            </button>
          )}
        </div>
      </div>

      {/* Add From Recipe or Manual Custom Item */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const ing = customIngId ? ingredientsMap.get(customIngId) : null;
            const label = ing ? ing.name_en : customName.trim();
            if (!label) return;

            addCustomShoppingItem({
              custom_name: label,
              ingredient_id: ing?.id ?? null,
              category: ing?.category ?? customCategory,
              quantity: Math.max(0.1, Number(customQty) || 1),
              unit: customUnit,
              estimated_cost: customCost.trim() ? Number(customCost) : null,
            });
            setCustomName('');
            setCustomIngId('');
            setCustomCost('');
          }}
          className="lg:col-span-8 rounded-3xl bg-white border border-cafe-border p-4 shadow-cafe flex flex-wrap items-end gap-2.5"
        >
          <div className="flex-1 min-w-[170px]">
            <label className="block text-[11px] font-semibold text-cafe-muted mb-1">
              Add Manual or Catalogue Item
            </label>
            <input
              type="text"
              value={customName}
              onChange={(e) => {
                setCustomName(e.target.value);
                setCustomIngId('');
              }}
              placeholder="e.g. Cameron Strawberries / Paper Straws..."
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
            />
          </div>

          <div className="w-36">
            <label className="block text-[11px] font-semibold text-cafe-muted mb-1">
              Category
            </label>
            <select
              value={customCategory}
              onChange={(e) =>
                setCustomCategory(e.target.value as IngredientCategory)
              }
              className="w-full rounded-xl border border-cafe-border px-2 py-2 text-xs bg-white"
            >
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.en}
                </option>
              ))}
            </select>
          </div>

          <div className="w-20">
            <label className="block text-[11px] font-semibold text-cafe-muted mb-1">
              Qty
            </label>
            <input
              type="number"
              step="any"
              min="0.1"
              value={customQty}
              onChange={(e) => setCustomQty(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-2.5 py-2 text-xs"
            />
          </div>

          <div className="w-20">
            <label className="block text-[11px] font-semibold text-cafe-muted mb-1">
              Unit
            </label>
            <select
              value={customUnit}
              onChange={(e) => setCustomUnit(e.target.value as MeasurementUnit)}
              className="w-full rounded-xl border border-cafe-border px-2 py-2 text-xs bg-white"
            >
              {(['g', 'kg', 'ml', 'L', 'pc', 'scoop'] as MeasurementUnit[]).map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div className="w-24">
            <label className="block text-[11px] font-semibold text-cafe-muted mb-1">
              Est. RM
            </label>
            <input
              type="number"
              step="0.01"
              value={customCost}
              onChange={(e) => setCustomCost(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-xl border border-cafe-border px-2.5 py-2 text-xs"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-cafe-coffee text-white px-4 py-2 text-xs font-semibold hover:bg-[#46342A]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </form>

        <div className="lg:col-span-4 rounded-3xl bg-white border border-cafe-border p-4 shadow-cafe flex items-end gap-2">
          <div className="flex-1">
            <label className="block text-[11px] font-semibold text-cafe-muted mb-1">
              Generate Missing from Recipe
            </label>
            <select
              value={quickRecipeId}
              onChange={(e) => setQuickRecipeId(e.target.value)}
              className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs bg-white"
            >
              <option value="">Choose a recipe...</option>
              {state.recipes
                .filter((r) => r.status === 'published')
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name_en} ({r.name_zh})
                  </option>
                ))}
            </select>
          </div>
          <button
            type="button"
            disabled={!quickRecipeId}
            onClick={() => {
              const rIngs = state.recipe_ingredients.filter(
                (ri) => ri.recipe_id === quickRecipeId
              );
              addIngredientsToShoppingList(
                rIngs.map((ri) => ({
                  ingredient_id: ri.ingredient_id,
                  quantity: ri.quantity,
                  unit: ri.unit,
                })),
                'recipe',
                true
              );
              setQuickRecipeId('');
            }}
            className="rounded-xl bg-cafe-vanilla text-cafe-coffee px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
          >
            + Add
          </button>
        </div>
      </div>

      {/* Grouped Shopping Items */}
      {groupedByCategory.length === 0 ? (
        <div className="rounded-3xl bg-white border border-cafe-border p-12 text-center space-y-3">
          <ShoppingBag className="w-8 h-8 text-cafe-latte mx-auto" />
          <h3 className="font-serif text-2xl font-bold text-cafe-text">
            Your Shopping List is clear
          </h3>
          <p className="text-sm text-cafe-muted max-w-md mx-auto">
            Generate items from your Weekly Meal Plan, missing recipe ingredients, low
            pantry stock, or add custom items above.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByCategory.map(([category, items]) => (
            <section
              key={category}
              className="rounded-3xl bg-white border border-cafe-border overflow-hidden shadow-cafe"
            >
              <div className="px-5 py-3 bg-[#FCF9F5] border-b border-cafe-border flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-cafe-coffee">
                  {CATEGORY_LABELS[category][lang]} ({items.length})
                </h2>
              </div>

              <div className="divide-y divide-cafe-border/60">
                {items.map((item) => {
                  const ing = item.ingredient_id
                    ? ingredientsMap.get(item.ingredient_id)
                    : null;

                  return (
                    <div
                      key={item.id}
                      className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        item.purchased ? 'bg-cafe-bg/45' : ''
                      }`}
                    >
                      <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={item.purchased}
                          onChange={() => toggleShoppingItemPurchased(item.id)}
                          className="w-4 h-4 rounded text-cafe-coffee shrink-0"
                        />
                        <IngredientIcon
                          ingredient={
                            ing ?? {
                              id: item.id,
                              name_en: item.custom_name ?? 'Item',
                              category: item.category,
                              accent_color: '#F4E8D4',
                              image_url: null,
                            }
                          }
                          className="w-10 h-10"
                        />
                        <div className="min-w-0">
                          <span
                            className={`text-sm font-semibold block truncate ${
                              item.purchased
                                ? 'line-through text-cafe-muted'
                                : 'text-cafe-text'
                            }`}
                          >
                            {ing ? ing.name_en : item.custom_name}
                            {ing?.name_zh ? (
                              <span className="text-xs font-normal text-cafe-muted ml-1.5">
                                {ing.name_zh}
                              </span>
                            ) : null}
                          </span>
                          <span className="block text-[11px] text-cafe-muted">
                            Required: {formatQuantity(item.required_quantity)} {item.unit}{' '}
                            · In Pantry: {formatQuantity(item.available_quantity)}{' '}
                            {item.unit} · Source: {item.source}
                            {item.moved_to_pantry ? ' · ✓ Added to Pantry' : ''}
                          </span>
                        </div>
                      </label>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] text-cafe-muted">Buy:</span>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={item.quantity}
                            onChange={(e) =>
                              updateShoppingItem(item.id, {
                                quantity: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="w-20 rounded-lg border border-cafe-border px-2 py-1 text-right text-xs font-bold text-cafe-coffee bg-white"
                          />
                          <span className="text-xs text-cafe-muted">{item.unit}</span>
                        </div>

                        <span className="text-xs font-semibold text-cafe-text min-w-[4.5rem] text-right">
                          {item.estimated_cost !== null
                            ? `~${formatCurrency(item.estimated_cost)}`
                            : '—'}
                        </span>

                        <button
                          type="button"
                          onClick={() => deleteShoppingItem(item.id)}
                          className="p-1.5 text-cafe-muted hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          {state.shopping_items.some((s) => s.purchased) && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-cafe-muted">
                Checking off items marks them purchased without silently modifying your
                Pantry. Click <strong>Move Purchased to Pantry</strong> when ready to log
                actual package sizes &amp; expiry dates.
              </p>
              <button
                type="button"
                onClick={clearPurchasedShoppingItems}
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                Clear Checked Items
              </button>
            </div>
          )}
        </div>
      )}

      {/* Explicit Move Purchased Items to Pantry Modal */}
      {showMoveModal && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              movePurchasedItemsToPantry(
                unmovedPurchasedItems.map((item) => {
                  const d = moveDrafts[item.id];
                  return {
                    shopping_item_id: item.id,
                    quantity: Math.max(0.1, Number(d?.qty) || item.quantity),
                    unit: item.unit,
                    purchase_price: d?.price ? Number(d.price) : null,
                    expiry_date: d?.expiry || null,
                  };
                })
              );
              setShowMoveModal(false);
            }}
            className="w-full max-w-2xl rounded-3xl bg-white border border-cafe-border shadow-cafe-modal p-6 space-y-4 max-h-[90dvh] overflow-y-auto animate-cafe-in"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif text-xl font-bold text-cafe-text">
                  Transfer Purchased Groceries into Pantry
                </h3>
                <p className="text-xs text-cafe-muted">
                  Confirm actual package quantity bought, MYR price paid, and optional
                  expiry date
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMoveModal(false)}
                className="p-1 text-cafe-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {unmovedPurchasedItems.map((item) => {
                const ing = item.ingredient_id
                  ? ingredientsMap.get(item.ingredient_id)
                  : null;
                const d = moveDrafts[item.id] ?? {
                  qty: String(item.quantity),
                  price: '',
                  expiry: '',
                };

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-cafe-bg p-3 border border-cafe-border grid grid-cols-1 sm:grid-cols-4 gap-2 items-center"
                  >
                    <span className="text-xs font-semibold text-cafe-text truncate">
                      {ing ? ing.name_en : item.custom_name}
                    </span>
                    <div>
                      <label className="block text-[10px] text-cafe-muted">
                        Package Qty ({item.unit})
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0.1"
                        value={d.qty}
                        onChange={(e) =>
                          setMoveDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...d, qty: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-cafe-border bg-white px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-cafe-muted">
                        Actual Price (RM)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={d.price}
                        onChange={(e) =>
                          setMoveDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...d, price: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-cafe-border bg-white px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-cafe-muted">
                        Expiry Date
                      </label>
                      <input
                        type="date"
                        value={d.expiry}
                        onChange={(e) =>
                          setMoveDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...d, expiry: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-cafe-border bg-white px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowMoveModal(false)}
                className="px-4 py-2 rounded-xl border border-cafe-border text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold"
              >
                <ArrowRightToLine className="w-3.5 h-3.5" />
                <span>Create Pantry Batches</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
