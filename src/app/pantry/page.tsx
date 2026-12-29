'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Download,
  Edit3,
  Eye,
  EyeOff,
  PackagePlus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import { QuickAddF1Modal } from '@/components/recipes/QuickAddF1Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IngredientIcon } from '@/components/visuals/IngredientIcon';
import { RecipeVisualMedia } from '@/components/visuals/RecipeVisualMedia';
import { checkRecipePantryAvailability } from '@/lib/calculations';
import { readAndCompressImageFile } from '@/lib/image-utils';
import { decAdd, decDiv, formatCurrency, formatQuantity } from '@/lib/math';
import { buildPantryCsvExport, triggerFileDownload } from '@/lib/portability';
import {
  daysUntilDate,
  formatDateDisplay,
  formatDateTimeDisplay,
  getLocalDateString,
} from '@/lib/timezone';
import {
  Ingredient,
  IngredientCategory,
  MeasurementUnit,
  PantryBatch,
  TransactionType,
} from '@/lib/types';

const ORDERED_CATEGORIES: Array<{
  key: IngredientCategory;
  en: string;
  zh: string;
}> = [
  { key: 'f1_product', en: 'Formula 1 products', zh: 'Formula 1 奶昔粉' },
  { key: 'protein_powder', en: 'Protein powders', zh: '蛋白质粉' },
  { key: 'fruit', en: 'Fruits', zh: '水果' },
  { key: 'vegetable', en: 'Vegetables', zh: '蔬菜与根茎' },
  { key: 'dairy_alternative', en: 'Dairy and alternatives', zh: '乳制品与植物奶' },
  { key: 'grain', en: 'Grains', zh: '谷物与燕麦' },
  { key: 'nut_seed', en: 'Nuts and seeds', zh: '坚果与种子' },
  { key: 'flavouring_powder', en: 'Flavouring powders', zh: '风味粉与香料' },
  { key: 'jelly_bottom', en: 'Jelly and bottom layers', zh: '冻类与杯底小料' },
  { key: 'spread', en: 'Spreads', zh: '抹酱与糖浆' },
  { key: 'topping', en: 'Toppings', zh: '顶部配料' },
  { key: 'other', en: 'Other ingredients', zh: '其他基础配料' },
];

type StockFilterPill = 'all' | 'stock' | 'low' | 'hidden';

function cleanDisplayNameEn(ing: Ingredient): string {
  return ing.name_en
    .replace(/^Herbalife\s+/i, '')
    .replace(/^Ripe\s+/i, '')
    .replace(/^Sweet\s+Pineapple$/i, 'Pineapple')
    .replace(/^White\s+Peach$/i, 'Peach')
    .replace(/^Red\s+Apple$/i, 'Apple')
    .trim();
}

function cleanDisplayNameZh(ing: Ingredient): string {
  if (ing.id === 'ing-f1-vanilla') return '香草 F1';
  if (ing.id === 'ing-f1-latte') return '拿铁 F1';
  if (ing.id === 'ing-f3-protein') return 'F3 蛋白粉';
  return ing.name_zh.replace(/^康宝莱\s*Formula\s*1\s*/i, '').trim();
}

export default function PantryPage() {
  const {
    state,
    ingredientsMap,
    addPantryBatch,
    adjustPantryBatch,
    deletePantryBatch,
    upsertIngredient,
    deleteIngredient,
    generateShoppingFromLowStock,
    addIngredientsToShoppingList,
  } = useShakeLab();

  const lang = state.profile.language || 'en';
  const tz = state.profile.timezone || 'Asia/Kuala_Lumpur';
  const todayStr = getLocalDateString(new Date(), tz);

  // Filters matching the reference Pantry list UI
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    IngredientCategory | 'all'
  >('all');
  const [stockFilter, setStockFilter] = useState<StockFilterPill>('all');

  // Modals
  const [inspectedIngredientId, setInspectedIngredientId] = useState<string | null>(
    null
  );
  const [showAddF1Modal, setShowAddF1Modal] = useState(false);
  const [showAddBatchModal, setShowAddBatchModal] = useState(false);
  const [adjustModalBatch, setAdjustModalBatch] = useState<PantryBatch | null>(null);
  const [editIngModal, setEditIngModal] = useState<Ingredient | null>(null);
  const [isCreatingNewIng, setIsCreatingNewIng] = useState(false);
  const [deleteBatchId, setDeleteBatchId] = useState<string | null>(null);
  const [deleteProductTarget, setDeleteProductTarget] = useState<Ingredient | null>(
    null
  );

  // Add Purchase Form State
  const [batchIngId, setBatchIngId] = useState('ing-f1-vanilla');
  const [batchLabel, setBatchLabel] = useState('');
  const [batchPurchaseDate, setBatchPurchaseDate] = useState(todayStr);
  const [batchExpiryDate, setBatchExpiryDate] = useState('');
  const [batchQty, setBatchQty] = useState('550');
  const [batchUnit, setBatchUnit] = useState<MeasurementUnit>('g');
  const [batchPrice, setBatchPrice] = useState('189.00');
  const [batchThreshold, setBatchThreshold] = useState('90');
  const [batchPhoto, setBatchPhoto] = useState<string | null>(null);
  const [batchNotes, setBatchNotes] = useState('');

  // Adjust Stock Form State
  const [adjMode, setAdjMode] = useState<TransactionType>('usage');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjNotes, setAdjNotes] = useState('');

  // Compute stock & alert summaries across all catalogue products
  const productRows = useMemo(() => {
    return state.ingredients.map((ing) => {
      const batches = state.pantry_batches
        .filter((b) => b.ingredient_id === ing.id)
        .sort((a, b) =>
          (a.expiry_date ?? '9999-12-31').localeCompare(
            b.expiry_date ?? '9999-12-31'
          )
        );

      const activeBatches = batches.filter((b) => b.remaining_quantity > 0);
      const primaryUnit =
        activeBatches[0]?.unit ?? batches[0]?.unit ?? ing.default_unit;

      const totalRemaining = activeBatches.reduce(
        (sum, b) =>
          b.unit === primaryUnit ? decAdd(sum, b.remaining_quantity, 2) : sum,
        0
      );

      const maxThreshold = batches.reduce(
        (m, b) => Math.max(m, b.low_stock_threshold),
        0
      );

      const isInStock = totalRemaining > 0;
      const isLowStock =
        batches.length > 0 && maxThreshold > 0 && totalRemaining <= maxThreshold;

      // Estimated shakes left
      let estimatedShakes: number | null = null;
      if (isInStock && ing.grams_per_scoop && ing.grams_per_scoop > 0 && primaryUnit === 'g') {
        const scoopsLeft = totalRemaining / ing.grams_per_scoop;
        const scoopsPerShake =
          ing.category === 'f1_product'
            ? state.profile.preferences.coachFormula.defaultF1Scoops
            : ing.category === 'protein_powder'
            ? state.profile.preferences.coachFormula.defaultF3Scoops
            : 1;
        estimatedShakes = Math.floor(decDiv(scoopsLeft, scoopsPerShake || 1, 2));
      }

      return {
        ingredient: ing,
        displayEn: cleanDisplayNameEn(ing),
        displayZh: cleanDisplayNameZh(ing),
        batches,
        activeBatches,
        primaryUnit,
        totalRemaining,
        maxThreshold,
        isInStock,
        isLowStock,
        estimatedShakes,
      };
    });
  }, [
    state.ingredients,
    state.pantry_batches,
    state.profile.preferences.coachFormula,
  ]);

  // Expiring soon batches (<= 7 days)
  const expiringBatches = useMemo(() => {
    const items: Array<{
      batch: PantryBatch;
      ingredient: Ingredient;
      daysLeft: number;
    }> = [];
    for (const batch of state.pantry_batches) {
      if (batch.remaining_quantity <= 0 || !batch.expiry_date) continue;
      const d = daysUntilDate(batch.expiry_date, todayStr);
      if (d !== null && d <= 7) {
        const ing = ingredientsMap.get(batch.ingredient_id);
        if (ing && !ing.is_hidden) {
          items.push({ batch, ingredient: ing, daysLeft: d });
        }
      }
    }
    return items.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [state.pantry_batches, ingredientsMap, todayStr]);

  const lowStockRows = useMemo(
    () => productRows.filter((r) => !r.ingredient.is_hidden && r.isLowStock),
    [productRows]
  );

  // Filtered product rows according to search, category, and filter pills
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return productRows.filter((row) => {
      const hidden = Boolean(row.ingredient.is_hidden);
      if (stockFilter === 'hidden') {
        if (!hidden) return false;
      } else {
        if (hidden) return false;
        if (stockFilter === 'stock' && !row.isInStock) return false;
        if (stockFilter === 'low' && !row.isLowStock) return false;
      }

      if (
        selectedCategory !== 'all' &&
        row.ingredient.category !== selectedCategory
      ) {
        return false;
      }

      if (q) {
        const hay = `${row.ingredient.name_en} ${row.displayEn} ${
          row.ingredient.name_zh
        } ${row.displayZh} ${row.ingredient.brand ?? ''} ${
          row.ingredient.flavour ?? ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [productRows, searchQuery, selectedCategory, stockFilter]);

  // Smart Pantry Recipe Shelves: Ready to Make & One Ingredient Away
  const smartShelves = useMemo(() => {
    const published = state.recipes.filter((r) => r.status === 'published');
    const readyNow: typeof published = [];
    const oneAway: Array<{
      recipe: (typeof published)[number];
      missingItem: ReturnType<
        typeof checkRecipePantryAvailability
      >['missingItems'][number];
    }> = [];

    for (const rec of published) {
      const rIngs = state.recipe_ingredients.filter((ri) => ri.recipe_id === rec.id);
      const check = checkRecipePantryAvailability(
        rIngs,
        ingredientsMap,
        state.pantry_batches,
        1,
        todayStr
      );
      if (check.canMakeAll) {
        readyNow.push(rec);
      } else if (check.missingCount === 1 && check.missingItems[0]) {
        oneAway.push({ recipe: rec, missingItem: check.missingItems[0] });
      }
    }
    return { readyNow, oneAway };
  }, [
    state.recipes,
    state.recipe_ingredients,
    state.pantry_batches,
    ingredientsMap,
    todayStr,
  ]);

  const inspectedRow = useMemo(
    () =>
      inspectedIngredientId
        ? productRows.find((r) => r.ingredient.id === inspectedIngredientId) ?? null
        : null,
    [inspectedIngredientId, productRows]
  );

  const inspectedTransactions = useMemo(() => {
    if (!inspectedRow) return [];
    const batchIds = new Set(inspectedRow.batches.map((b) => b.id));
    return state.inventory_transactions
      .filter((tx) => batchIds.has(tx.pantry_batch_id))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [inspectedRow, state.inventory_transactions]);

  const handleOpenAddBatch = (preselectedIngId?: string) => {
    const targetId =
      preselectedIngId ?? state.ingredients[0]?.id ?? 'ing-f1-vanilla';
    const ing = ingredientsMap.get(targetId);
    setBatchIngId(targetId);
    setBatchLabel('');
    setBatchPurchaseDate(todayStr);
    setBatchExpiryDate('');
    setBatchUnit(
      ing?.category === 'f1_product' || ing?.category === 'protein_powder'
        ? 'g'
        : ing?.default_unit ?? 'g'
    );
    setBatchQty(String(ing?.reference_price_quantity ?? 250));
    setBatchPrice(
      ing?.reference_price_myr !== null && ing?.reference_price_myr !== undefined
        ? String(ing.reference_price_myr)
        : ''
    );
    setBatchThreshold(
      ing?.category === 'f1_product'
        ? '90'
        : ing?.category === 'protein_powder'
        ? '48'
        : '50'
    );
    setBatchPhoto(null);
    setBatchNotes('');
    setShowAddBatchModal(true);
  };

  const handleOpenNewProduct = () => {
    setIsCreatingNewIng(true);
    setEditIngModal({
      id: '',
      user_id: state.profile.id,
      name_en: '',
      name_zh: '',
      category: 'fruit',
      brand: '',
      flavour: '',
      accent_color: '#F4E8D4',
      default_unit: 'g',
      grams_per_scoop: null,
      reference_price_myr: null,
      reference_price_quantity: 1000,
      reference_price_unit: 'g',
      nutrition_reference_quantity: 100,
      nutrition_reference_unit: 'g',
      calories: null,
      protein: null,
      carbohydrates: null,
      fat: null,
      fibre: null,
      sugar: null,
      caffeine: null,
      image_url: null,
      notes: '',
      is_hidden: false,
    });
  };

  const handleCreateBatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(batchQty);
    if (!batchIngId || qty <= 0) return;

    addPantryBatch({
      ingredient_id: batchIngId,
      batch_label: batchLabel.trim() || null,
      purchase_date: batchPurchaseDate,
      expiry_date: batchExpiryDate || null,
      original_quantity: qty,
      remaining_quantity: qty,
      unit: batchUnit,
      purchase_price: batchPrice.trim() ? Number(batchPrice) : null,
      low_stock_threshold: Number(batchThreshold) || 0,
      product_photo_url: batchPhoto,
      notes: batchNotes.trim() || null,
    });
    setShowAddBatchModal(false);
  };

  return (
    <div className="space-y-6 animate-cafe-in">
      {/* ==================== HEADER ==================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
            {lang === 'zh' ? '食材库' : 'Pantry'}
          </h1>
          <p className="text-sm text-cafe-muted mt-0.5">
            {lang === 'zh'
              ? '家里现有的食材、采购成本与优先使用提醒。'
              : 'What’s in the kitchen, what it cost and what to use first.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenNewProduct}
            className="inline-flex items-center gap-2 rounded-full bg-white border border-cafe-border px-4 py-2.5 text-sm font-medium text-cafe-text hover:bg-cafe-bg transition-colors shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'zh' ? '新增食材' : 'New product'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenAddBatch()}
            className="inline-flex items-center gap-2 rounded-full bg-cafe-coffee text-white px-5 py-2.5 text-sm font-medium hover:bg-[#46342A] transition-colors shadow-sm"
          >
            <PackagePlus className="w-4 h-4" />
            <span>{lang === 'zh' ? '登记采购' : 'Add a purchase'}</span>
          </button>
        </div>
      </div>

      {/* ==================== USE THESE SOON & RUNNING LOW BANNERS ==================== */}
      {expiringBatches.length > 0 && (
        <div className="rounded-2xl bg-cafe-mango/35 border border-cafe-mango/60 p-5">
          <h2 className="font-serif text-xl font-semibold text-cafe-text">
            {lang === 'zh' ? '请尽快使用' : 'Use these soon'}
          </h2>
          <ul className="mt-1.5 divide-y divide-cafe-border/50 text-sm">
            {expiringBatches.map(({ batch, ingredient, daysLeft }) => (
              <li
                key={batch.id}
                className="flex flex-wrap items-center justify-between gap-x-4 py-1.5"
              >
                <button
                  type="button"
                  onClick={() => setInspectedIngredientId(ingredient.id)}
                  className="font-medium text-cafe-text underline-offset-4 hover:underline text-left"
                >
                  {cleanDisplayNameEn(ingredient)}{' '}
                  <span className="text-cafe-muted">
                    {cleanDisplayNameZh(ingredient)}
                  </span>
                  , {formatQuantity(batch.remaining_quantity)} {batch.unit}
                </button>
                <span
                  className={`text-xs ${
                    daysLeft < 0
                      ? 'font-semibold text-red-700'
                      : 'text-cafe-coffee font-medium'
                  }`}
                >
                  {daysLeft < 0
                    ? `Expired ${batch.expiry_date}`
                    : daysLeft === 0
                    ? 'Expires today'
                    : `${daysLeft} days left`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {lowStockRows.length > 0 && (
        <div className="rounded-2xl bg-amber-50/90 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Running low:</strong>{' '}
              {lowStockRows.map((r) => r.displayEn).join(', ')}.
            </span>
          </div>
          <button
            type="button"
            onClick={() => generateShoppingFromLowStock()}
            className="rounded-full bg-cafe-coffee text-white px-3.5 py-1 text-xs font-medium"
          >
            + Add to shopping list
          </button>
        </div>
      )}

      {/* ==================== SEARCH BAR & CATEGORY DROPDOWN ==================== */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 w-[18px] h-[18px] text-cafe-muted"
            />
            <input
              type="search"
              aria-label="Search the pantry"
              placeholder={lang === 'zh' ? '搜索食材库' : 'Search the pantry'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-full bg-white border border-cafe-border pl-11 pr-4 py-2.5 text-sm text-cafe-text placeholder:text-cafe-muted focus:outline-none focus:border-cafe-coffee"
            />
          </div>

          <select
            aria-label="Category"
            value={selectedCategory}
            onChange={(e) =>
              setSelectedCategory(e.target.value as IngredientCategory | 'all')
            }
            className="rounded-full bg-white border border-cafe-border px-4 py-2.5 text-sm text-cafe-text focus:outline-none focus:border-cafe-coffee"
          >
            <option value="all">
              {lang === 'zh' ? '所有分类' : 'All categories'}
            </option>
            {ORDERED_CATEGORIES.map((cat) => (
              <option key={cat.key} value={cat.key}>
                {lang === 'zh' ? cat.zh : cat.en}
              </option>
            ))}
          </select>
        </div>

        {/* Filter Pills + Secondary Utility Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {(
              [
                ['all', lang === 'zh' ? '全部食材' : 'All products'],
                ['stock', lang === 'zh' ? '有库存' : 'In stock'],
                ['low', lang === 'zh' ? '库存偏低' : 'Running low'],
                ['hidden', lang === 'zh' ? '已隐藏' : 'Hidden'],
              ] as const
            ).map(([key, label]) => {
              const active = stockFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStockFilter(key)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-cafe-coffee text-white'
                      : 'bg-white border border-cafe-border text-cafe-text hover:bg-cafe-bg'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddF1Modal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-cafe-vanilla/70 border border-cafe-border px-3.5 py-1.5 text-xs font-medium text-cafe-coffee hover:bg-cafe-vanilla"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>+ New F1 Flavour</span>
            </button>

            <button
              type="button"
              onClick={() =>
                triggerFileDownload(
                  `my-shake-lab-pantry-${todayStr}.csv`,
                  buildPantryCsvExport(state.pantry_batches, ingredientsMap),
                  'text/csv;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-cafe-border px-3.5 py-1.5 text-xs font-medium text-cafe-muted hover:text-cafe-text"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* ==================== CATEGORY-GROUPED CLEAN LIST SECTIONS ==================== */}
      {filteredRows.length === 0 ? (
        <div className="rounded-3xl bg-white border border-cafe-border p-10 text-center space-y-2">
          <p className="font-serif text-2xl font-semibold text-cafe-text">
            {stockFilter === 'hidden'
              ? 'No hidden products'
              : 'Nothing matches your filter'}
          </p>
          <p className="text-sm text-cafe-muted">
            Try clearing your search or add a new product to your kitchen catalogue.
          </p>
        </div>
      ) : (
        <div className="space-y-7">
          {ORDERED_CATEGORIES.filter((cat) =>
            filteredRows.some((r) => r.ingredient.category === cat.key)
          ).map((cat) => {
            const itemsInCat = filteredRows.filter(
              (r) => r.ingredient.category === cat.key
            );

            return (
              <section key={cat.key}>
                <h2 className="font-serif text-xl font-semibold text-cafe-text">
                  {lang === 'zh' ? cat.zh : cat.en}
                </h2>

                <ul className="mt-2.5 rounded-2xl bg-white border border-cafe-border divide-y divide-cafe-border/80 shadow-cafe overflow-hidden">
                  {itemsInCat.map((row) => (
                    <li
                      key={row.ingredient.id}
                      className="flex items-center pr-2.5 hover:bg-cafe-bg/45 transition-colors"
                    >
                      {/* Main Row Clickable Button -> Opens Detail, Batches & History Modal */}
                      <button
                        type="button"
                        onClick={() => setInspectedIngredientId(row.ingredient.id)}
                        className="flex min-h-[62px] min-w-0 flex-1 items-center gap-3.5 px-4 py-2.5 text-left"
                      >
                        <IngredientIcon
                          ingredient={row.ingredient}
                          className="w-11 h-11"
                        />

                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] text-cafe-text">
                            <span className="font-medium">
                              {lang === 'zh' && row.displayZh
                                ? row.displayZh
                                : row.displayEn}
                            </span>{' '}
                            <span className="text-cafe-muted font-normal">
                              {lang === 'zh' && row.displayZh
                                ? row.displayEn
                                : row.displayZh}
                            </span>
                          </span>

                          {row.estimatedShakes !== null && row.estimatedShakes > 0 && (
                            <span className="block text-xs text-cafe-muted mt-0.5">
                              about {row.estimatedShakes} shakes left
                            </span>
                          )}
                        </span>

                        <span
                          className={`text-sm whitespace-nowrap text-right tabular-nums ${
                            !row.isInStock
                              ? 'text-cafe-muted'
                              : row.isLowStock
                              ? 'font-semibold text-red-700'
                              : 'font-medium text-cafe-text'
                          }`}
                        >
                          {row.isInStock
                            ? `${formatQuantity(row.totalRemaining)} ${row.primaryUnit}`
                            : lang === 'zh'
                            ? '无'
                            : 'None'}
                        </span>
                      </button>

                      {/* Right Quick-Action: Add a Purchase Icon Button */}
                      <button
                        type="button"
                        onClick={() => handleOpenAddBatch(row.ingredient.id)}
                        aria-label={`Add a purchase of ${row.displayEn}`}
                        title={`Add a purchase of ${row.displayEn}`}
                        className="p-2.5 rounded-full text-cafe-text hover:bg-cafe-vanilla/60 transition-colors shrink-0"
                      >
                        <PackagePlus className="w-5 h-5 stroke-[1.75]" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {/* ==================== SMART PANTRY RECIPE SHELVES ==================== */}
      {state.pantry_batches.length > 0 && (
        <div className="pt-4 space-y-6">
          <section className="space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-cafe-text">
              {lang === 'zh' ? '现有库存即可制作' : 'Ready to make'}
            </h2>
            {smartShelves.readyNow.length === 0 ? (
              <p className="text-sm text-cafe-muted">
                No recipe is fully covered by your current stock yet.
              </p>
            ) : (
              <div className="flex gap-4 overflow-x-auto pb-2">
                {smartShelves.readyNow.slice(0, 10).map((rec) => (
                  <Link
                    key={rec.id}
                    href={`/recipes/${rec.id}`}
                    className="w-44 shrink-0 rounded-2xl bg-white border border-cafe-border overflow-hidden shadow-cafe hover:shadow-cafe-hover transition-all"
                  >
                    <RecipeVisualMedia
                      recipe={rec}
                      recipeImages={state.recipe_images}
                      showProvenanceBadge={false}
                    />
                    <div className="p-3">
                      <span className="block font-serif text-base font-bold text-cafe-text truncate">
                        {rec.name_en}
                      </span>
                      <span className="block text-xs text-cafe-muted truncate">
                        {rec.name_zh}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-cafe-text">
              {lang === 'zh' ? '仅差一种食材' : 'One ingredient away'}
            </h2>
            {smartShelves.oneAway.length === 0 ? (
              <p className="text-sm text-cafe-muted">None right now.</p>
            ) : (
              <div className="flex gap-4 overflow-x-auto pb-2">
                {smartShelves.oneAway.slice(0, 10).map(({ recipe, missingItem }) => (
                  <div
                    key={recipe.id}
                    className="w-48 shrink-0 rounded-2xl bg-white border border-cafe-border overflow-hidden shadow-cafe flex flex-col justify-between"
                  >
                    <Link href={`/recipes/${recipe.id}`}>
                      <RecipeVisualMedia
                        recipe={recipe}
                        recipeImages={state.recipe_images}
                        showProvenanceBadge={false}
                      />
                    </Link>
                    <div className="p-3 space-y-2">
                      <div>
                        <Link
                          href={`/recipes/${recipe.id}`}
                          className="block font-serif text-base font-bold text-cafe-text truncate hover:text-cafe-coffee"
                        >
                          {recipe.name_en}
                        </Link>
                        <span className="block text-[11px] text-amber-800 truncate">
                          Missing: {cleanDisplayNameEn(missingItem.ingredient)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          addIngredientsToShoppingList(
                            [
                              {
                                ingredient_id: missingItem.ingredient.id,
                                quantity: missingItem.shortfall,
                                unit: missingItem.unit,
                              },
                            ],
                            'missing',
                            false
                          )
                        }
                        className="w-full inline-flex items-center justify-center gap-1 rounded-xl bg-cafe-bg border border-cafe-border py-1.5 text-xs font-semibold text-cafe-coffee hover:bg-cafe-vanilla"
                      >
                        <ShoppingBag className="w-3 h-3" />
                        <span>+ Add missing</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== PRODUCT DETAIL, BATCHES & STOCK HISTORY MODAL ==================== */}
      {inspectedRow && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setInspectedIngredientId(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white border border-cafe-border shadow-cafe-modal max-h-[90dvh] flex flex-col overflow-hidden animate-cafe-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-cafe-border bg-[#FCF9F5] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <IngredientIcon
                  ingredient={inspectedRow.ingredient}
                  className="w-12 h-12"
                />
                <div className="min-w-0">
                  <h3 className="font-serif text-2xl font-bold text-cafe-text truncate">
                    {inspectedRow.ingredient.name_en}{' '}
                    <span className="text-base font-sans font-normal text-cafe-muted">
                      {inspectedRow.ingredient.name_zh}
                    </span>
                  </h3>
                  <p className="text-xs text-cafe-muted truncate">
                    {[
                      inspectedRow.ingredient.brand,
                      ORDERED_CATEGORIES.find(
                        (c) => c.key === inspectedRow.ingredient.category
                      )?.en,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close product details"
                onClick={() => setInspectedIngredientId(null)}
                className="p-2 rounded-full text-cafe-muted hover:bg-cafe-bg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm">
              {/* Product Specs & Nutrition Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl bg-cafe-bg/75 border border-cafe-border p-4 text-xs">
                <dl className="space-y-1.5">
                  <div className="flex justify-between gap-3">
                    <dt className="text-cafe-muted">In stock</dt>
                    <dd className="font-semibold text-cafe-text tabular-nums">
                      {inspectedRow.isInStock
                        ? `${formatQuantity(inspectedRow.totalRemaining)} ${
                            inspectedRow.primaryUnit
                          }`
                        : 'None'}
                    </dd>
                  </div>
                  {(inspectedRow.ingredient.category === 'f1_product' ||
                    inspectedRow.ingredient.category === 'protein_powder' ||
                    inspectedRow.ingredient.grams_per_scoop) && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-cafe-muted">Grams per scoop</dt>
                      <dd className="font-semibold text-cafe-text">
                        {inspectedRow.ingredient.grams_per_scoop
                          ? `${inspectedRow.ingredient.grams_per_scoop} g`
                          : 'Not set'}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3">
                    <dt className="text-cafe-muted">Reference price</dt>
                    <dd className="font-semibold text-cafe-text">
                      {inspectedRow.ingredient.reference_price_myr !== null
                        ? `${formatCurrency(
                            inspectedRow.ingredient.reference_price_myr
                          )} / ${inspectedRow.ingredient.reference_price_quantity} ${
                            inspectedRow.ingredient.reference_price_unit
                          }`
                        : 'Not set'}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-1">
                  <span className="text-cafe-muted block">
                    Nutrition per{' '}
                    {inspectedRow.ingredient.nutrition_reference_quantity ?? 100}{' '}
                    {inspectedRow.ingredient.nutrition_reference_unit ?? 'g'}
                  </span>
                  <p className="text-cafe-text font-medium leading-relaxed">
                    {inspectedRow.ingredient.calories !== null
                      ? `${inspectedRow.ingredient.calories} kcal, ${
                          inspectedRow.ingredient.protein ?? '–'
                        }g protein, ${
                          inspectedRow.ingredient.carbohydrates ?? '–'
                        }g carbs, ${inspectedRow.ingredient.fat ?? '–'}g fat, ${
                          inspectedRow.ingredient.fibre ?? '–'
                        }g fibre`
                      : 'Unknown / unconfigured'}
                  </p>
                </div>
              </div>

              {inspectedRow.ingredient.notes && (
                <p className="text-xs text-cafe-muted italic">
                  {inspectedRow.ingredient.notes}
                </p>
              )}

              {/* Batches */}
              <div className="space-y-2.5">
                <h4 className="font-serif text-xl font-semibold text-cafe-text">
                  Batches
                </h4>
                {inspectedRow.batches.length === 0 ? (
                  <p className="text-xs text-cafe-muted">No purchases recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-cafe-border border-y border-cafe-border/80">
                    {inspectedRow.batches.map((batch) => (
                      <li
                        key={batch.id}
                        className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <span className="font-bold text-cafe-text tabular-nums">
                            {formatQuantity(batch.remaining_quantity)} /{' '}
                            {formatQuantity(batch.original_quantity)} {batch.unit}
                          </span>
                          <span className="block text-cafe-muted">
                            {[
                              batch.batch_label,
                              `bought ${formatDateDisplay(batch.purchase_date)}`,
                              batch.expiry_date
                                ? `expires ${formatDateDisplay(batch.expiry_date)}`
                                : null,
                              batch.purchase_price !== null
                                ? formatCurrency(batch.purchase_price)
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustModalBatch(batch);
                              setAdjMode('usage');
                              setAdjAmount('');
                              setAdjNotes('');
                            }}
                            className="px-3 py-1.5 rounded-full border border-cafe-border text-xs font-medium text-cafe-text hover:bg-cafe-bg"
                          >
                            Adjust
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteBatchId(batch.id)}
                            className="p-1.5 text-cafe-muted hover:text-red-600"
                            title="Delete batch"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Stock History */}
              {inspectedTransactions.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-serif text-xl font-semibold text-cafe-text">
                    Stock history
                  </h4>
                  <ul className="divide-y divide-cafe-border/60 text-xs">
                    {inspectedTransactions.slice(0, 25).map((tx) => (
                      <li
                        key={tx.id}
                        className="py-2 flex items-center justify-between gap-4"
                      >
                        <span className="text-cafe-text">
                          <strong className="capitalize">{tx.transaction_type}</strong>
                          {tx.notes ? (
                            <span className="text-cafe-muted"> · {tx.notes}</span>
                          ) : null}
                        </span>
                        <span className="whitespace-nowrap tabular-nums font-medium">
                          {tx.transaction_type === 'purchase' ||
                          tx.transaction_type === 'reversal'
                            ? '+'
                            : '−'}
                          {formatQuantity(Math.abs(tx.quantity))} {tx.unit}
                          <span className="text-cafe-muted ml-2 font-normal">
                            {formatDateTimeDisplay(tx.created_at, lang, tz)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-cafe-border bg-[#FCF9F5] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    upsertIngredient({
                      ...inspectedRow.ingredient,
                      is_hidden: !inspectedRow.ingredient.is_hidden,
                    });
                    setInspectedIngredientId(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-cafe-border bg-white text-xs font-medium text-cafe-muted hover:text-cafe-text"
                >
                  {inspectedRow.ingredient.is_hidden ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Show again</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setDeleteProductTarget(inspectedRow.ingredient)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectedRow.ingredient;
                    setInspectedIngredientId(null);
                    setIsCreatingNewIng(false);
                    setEditIngModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-cafe-border bg-white text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit product</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const id = inspectedRow.ingredient.id;
                    setInspectedIngredientId(null);
                    handleOpenAddBatch(id);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cafe-coffee text-white text-xs font-semibold hover:bg-[#46342A]"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>Add a purchase</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ADD PURCHASE MODAL ==================== */}
      {showAddBatchModal && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateBatchSubmit}
            className="w-full max-w-lg rounded-3xl bg-white border border-cafe-border shadow-cafe-modal p-6 space-y-4 max-h-[90dvh] overflow-y-auto animate-cafe-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-cafe-text">
                Add a purchase
              </h3>
              <button
                type="button"
                onClick={() => setShowAddBatchModal(false)}
                className="p-1 text-cafe-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Product *</label>
              <select
                value={batchIngId}
                onChange={(e) => {
                  const id = e.target.value;
                  setBatchIngId(id);
                  const ing = ingredientsMap.get(id);
                  if (ing) {
                    setBatchUnit(
                      ing.category === 'f1_product' || ing.category === 'protein_powder'
                        ? 'g'
                        : ing.default_unit
                    );
                    if (ing.reference_price_quantity) {
                      setBatchQty(String(ing.reference_price_quantity));
                    }
                    if (ing.reference_price_myr !== null) {
                      setBatchPrice(String(ing.reference_price_myr));
                    }
                  }
                }}
                className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm bg-white"
              >
                {state.ingredients.map((i) => (
                  <option key={i.id} value={i.id}>
                    {cleanDisplayNameEn(i)} ({cleanDisplayNameZh(i)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Package Quantity *
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  min="0.1"
                  value={batchQty}
                  onChange={(e) => setBatchQty(e.target.value)}
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Unit</label>
                <select
                  value={batchUnit}
                  onChange={(e) => setBatchUnit(e.target.value as MeasurementUnit)}
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm bg-white"
                >
                  {(['g', 'kg', 'ml', 'L', 'pc', 'scoop'] as MeasurementUnit[]).map(
                    (u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Purchase Price (RM)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={batchPrice}
                  onChange={(e) => setBatchPrice(e.target.value)}
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Low-Stock Alert ({batchUnit})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={batchThreshold}
                  onChange={(e) => setBatchThreshold(e.target.value)}
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Purchase Date</label>
                <input
                  type="date"
                  value={batchPurchaseDate}
                  onChange={(e) => setBatchPurchaseDate(e.target.value)}
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Expiry Date (Optional)
                </label>
                <input
                  type="date"
                  value={batchExpiryDate}
                  onChange={(e) => setBatchExpiryDate(e.target.value)}
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Batch Label (Optional)
                </label>
                <input
                  type="text"
                  value={batchLabel}
                  onChange={(e) => setBatchLabel(e.target.value)}
                  placeholder="e.g. Jaya Grocer tub"
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Product Photo (Optional)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setBatchPhoto(await readAndCompressImageFile(f, 600));
                  }}
                  className="w-full text-xs pt-1.5"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddBatchModal(false)}
                className="px-4 py-2 rounded-full border border-cafe-border text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-cafe-coffee text-white text-xs font-semibold"
              >
                Save purchase
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== ADJUST STOCK MODAL ==================== */}
      {adjustModalBatch && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const num = Number(adjAmount);
              if (Number.isNaN(num) || num < 0) return;

              const newRem =
                adjMode === 'adjustment'
                  ? num
                  : Math.max(0, adjustModalBatch.remaining_quantity - num);

              adjustPantryBatch(adjustModalBatch.id, newRem, adjMode, adjNotes);
              setAdjustModalBatch(null);
            }}
            className="w-full max-w-md rounded-3xl bg-white border border-cafe-border shadow-cafe-modal p-6 space-y-4 animate-cafe-in"
          >
            <div>
              <h3 className="font-serif text-xl font-bold text-cafe-text">
                Adjust stock
              </h3>
              <p className="text-xs text-cafe-muted">
                {formatQuantity(adjustModalBatch.remaining_quantity)}{' '}
                {adjustModalBatch.unit} left in this batch.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                What happened?
              </label>
              <select
                value={adjMode}
                onChange={(e) => {
                  const m = e.target.value as TransactionType;
                  setAdjMode(m);
                  if (m === 'adjustment') {
                    setAdjAmount(String(adjustModalBatch.remaining_quantity));
                  } else if (m === 'discarded') {
                    setAdjAmount(String(adjustModalBatch.remaining_quantity));
                  } else {
                    setAdjAmount('');
                  }
                }}
                className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm bg-white"
              >
                <option value="usage">I used some</option>
                <option value="discarded">Discarded or expired</option>
                <option value="adjustment">Correct the amount left</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {adjMode === 'adjustment'
                  ? `Amount actually left (${adjustModalBatch.unit})`
                  : `Amount (${adjustModalBatch.unit})`}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                max={
                  adjMode !== 'adjustment'
                    ? adjustModalBatch.remaining_quantity
                    : undefined
                }
                required
                value={adjAmount}
                onChange={(e) => setAdjAmount(e.target.value)}
                className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Note</label>
              <input
                type="text"
                value={adjNotes}
                onChange={(e) => setAdjNotes(e.target.value)}
                placeholder="Optional note..."
                className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustModalBatch(null)}
                className="px-4 py-2 rounded-full border border-cafe-border text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-cafe-coffee text-white text-xs font-semibold"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== EDIT / CREATE PRODUCT MODAL ==================== */}
      {editIngModal && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              upsertIngredient({
                ...editIngModal,
                id: isCreatingNewIng ? undefined : editIngModal.id,
              });
              setEditIngModal(null);
            }}
            className="w-full max-w-xl rounded-3xl bg-white border border-cafe-border shadow-cafe-modal p-6 space-y-4 max-h-[90dvh] overflow-y-auto animate-cafe-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-cafe-text">
                {isCreatingNewIng
                  ? 'New product'
                  : `Edit product: ${editIngModal.name_en}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditIngModal(null)}
                className="p-1 text-cafe-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  English Name *
                </label>
                <input
                  type="text"
                  required
                  value={editIngModal.name_en}
                  onChange={(e) =>
                    setEditIngModal({ ...editIngModal, name_en: e.target.value })
                  }
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Chinese Name</label>
                <input
                  type="text"
                  value={editIngModal.name_zh}
                  onChange={(e) =>
                    setEditIngModal({ ...editIngModal, name_zh: e.target.value })
                  }
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select
                  value={editIngModal.category}
                  onChange={(e) =>
                    setEditIngModal({
                      ...editIngModal,
                      category: e.target.value as IngredientCategory,
                    })
                  }
                  className="w-full rounded-xl border border-cafe-border px-2 py-2 text-xs bg-white"
                >
                  {ORDERED_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Usual Unit</label>
                <select
                  value={editIngModal.default_unit}
                  onChange={(e) =>
                    setEditIngModal({
                      ...editIngModal,
                      default_unit: e.target.value as MeasurementUnit,
                    })
                  }
                  className="w-full rounded-xl border border-cafe-border px-2 py-2 text-xs bg-white"
                >
                  {(['scoop', 'g', 'ml', 'pc', 'tbsp', 'tsp'] as MeasurementUnit[]).map(
                    (u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Grams / Scoop
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={editIngModal.grams_per_scoop ?? ''}
                  onChange={(e) =>
                    setEditIngModal({
                      ...editIngModal,
                      grams_per_scoop: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  placeholder="e.g. 9.5"
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Usual Price (RM)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editIngModal.reference_price_myr ?? ''}
                  onChange={(e) =>
                    setEditIngModal({
                      ...editIngModal,
                      reference_price_myr: e.target.value
                        ? Number(e.target.value)
                        : null,
                    })
                  }
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Usual Package Qty
                </label>
                <input
                  type="number"
                  step="any"
                  value={editIngModal.reference_price_quantity ?? ''}
                  onChange={(e) =>
                    setEditIngModal({
                      ...editIngModal,
                      reference_price_quantity: e.target.value
                        ? Number(e.target.value)
                        : null,
                    })
                  }
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Icon Colour</label>
                <input
                  type="color"
                  value={editIngModal.accent_color || '#F4E8D4'}
                  onChange={(e) =>
                    setEditIngModal({ ...editIngModal, accent_color: e.target.value })
                  }
                  className="w-full h-9 rounded-xl cursor-pointer"
                />
              </div>
            </div>

            {/* Nutrition per 100g/ml */}
            <div className="rounded-2xl bg-cafe-bg p-3.5 border border-cafe-border space-y-2">
              <span className="block text-xs font-bold text-cafe-coffee">
                Nutrition per {editIngModal.nutrition_reference_quantity ?? 100}{' '}
                {editIngModal.nutrition_reference_unit ?? 'g'} (Leave blank if unknown)
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {(
                  [
                    ['calories', 'Calories (kcal)'],
                    ['protein', 'Protein (g)'],
                    ['carbohydrates', 'Carbs (g)'],
                    ['fat', 'Fat (g)'],
                    ['fibre', 'Fibre (g)'],
                    ['sugar', 'Sugar (g)'],
                    ['caffeine', 'Caffeine (mg)'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key}>
                    <label className="block text-[10px] text-cafe-muted mb-0.5">
                      {label}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={editIngModal[key] ?? ''}
                      onChange={(e) =>
                        setEditIngModal({
                          ...editIngModal,
                          nutrition_reference_quantity:
                            editIngModal.nutrition_reference_quantity ?? 100,
                          nutrition_reference_unit:
                            editIngModal.nutrition_reference_unit ?? 'g',
                          [key]: e.target.value !== '' ? Number(e.target.value) : null,
                        })
                      }
                      className="w-full rounded-lg border border-cafe-border bg-white px-2 py-1 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditIngModal(null)}
                className="px-4 py-2 rounded-full border border-cafe-border text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-cafe-coffee text-white text-xs font-semibold"
              >
                Save product
              </button>
            </div>
          </form>
        </div>
      )}

      <QuickAddF1Modal
        open={showAddF1Modal}
        onClose={() => setShowAddF1Modal(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteBatchId)}
        title="Delete this batch?"
        description="Its stock history is deleted too. To record waste or expired stock, click Adjust and choose Discarded instead."
        confirmLabel="Delete batch"
        onConfirm={() => {
          if (deleteBatchId) deletePantryBatch(deleteBatchId);
          setDeleteBatchId(null);
        }}
        onCancel={() => setDeleteBatchId(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteProductTarget)}
        title={
          deleteProductTarget
            ? `Delete ${deleteProductTarget.name_en}?`
            : 'Delete product?'
        }
        description="Products currently used in recipes cannot be deleted (you can Hide them instead)."
        confirmLabel="Delete product"
        onConfirm={() => {
          if (deleteProductTarget) {
            const ok = deleteIngredient(deleteProductTarget.id);
            if (ok) setInspectedIngredientId(null);
          }
          setDeleteProductTarget(null);
        }}
        onCancel={() => setDeleteProductTarget(null)}
      />
    </div>
  );
}
