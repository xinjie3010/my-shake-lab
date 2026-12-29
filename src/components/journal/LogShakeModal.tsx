'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import {
  calculateRecipeNutritionAndCost,
  validateJournalDeduction,
} from '@/lib/calculations';
import { readAndCompressImageFile } from '@/lib/image-utils';
import { decAdd, decMul, decSub, formatCurrency, formatQuantity } from '@/lib/math';
import {
  getLocalDateString,
  getLocalTimeString,
  localDateTimeToISO,
} from '@/lib/timezone';
import {
  FeedbackTag,
  MeasurementUnit,
  RecipeComponentType,
} from '@/lib/types';
import { F1CompositionBar } from '../recipes/F1CompositionBar';

const FEEDBACK_TAGS: FeedbackTag[] = [
  'Perfect',
  'Would make again',
  'Too sweet',
  'Not sweet enough',
  'Too thick',
  'Too watery',
  'Too bitter',
  'Too strong',
  'Too mild',
  'Needs improvement',
];

interface EditableLogLine {
  key: string;
  ingredient_id: string;
  component_type: RecipeComponentType;
  actual_quantity: number;
  unit: MeasurementUnit;
}

export function LogShakeModal() {
  const {
    state,
    quickLogModal,
    closeLogModal,
    ingredientsMap,
    f1Ingredients,
    saveJournalEntry,
    saveModificationAsVariation,
    updateIngredientScoopWeight,
    addIngredientsToShoppingList,
  } = useShakeLab();

  const tz = state.profile.timezone || 'Asia/Kuala_Lumpur';
  const editingEntry = useMemo(
    () =>
      quickLogModal.editingEntryId
        ? state.journal_entries.find((e) => e.id === quickLogModal.editingEntryId) ?? null
        : null,
    [quickLogModal.editingEntryId, state.journal_entries]
  );

  const activeRecipes = useMemo(
    () => state.recipes.filter((r) => r.status !== 'archived'),
    [state.recipes]
  );

  const [selectedRecipeId, setSelectedRecipeId] = useState<string>('');
  const [customTitleEn, setCustomTitleEn] = useState('Freestyle Café Shake');
  const [servings, setServings] = useState<number>(1);

  // Separate Made vs Consumed tracking (Section 11 & Acceptance Tests 6 & 7)
  const [isMade, setIsMade] = useState<boolean>(true);
  const [madeDate, setMadeDate] = useState<string>(() => getLocalDateString(new Date(), tz));
  const [madeTime, setMadeTime] = useState<string>(() => getLocalTimeString(new Date(), tz));

  const [isConsumed, setIsConsumed] = useState<boolean>(true);
  const [consumedDate, setConsumedDate] = useState<string>(() =>
    getLocalDateString(new Date(), tz)
  );
  const [consumedTime, setConsumedTime] = useState<string>(() =>
    getLocalTimeString(new Date(), tz)
  );

  const [lines, setLines] = useState<EditableLogLine[]>([]);
  const [deductPantry, setDeductPantry] = useState<boolean>(true);
  const [showAllIngredients, setShowAllIngredients] = useState<boolean>(false);
  const [extraIngId, setExtraIngId] = useState<string>('');

  // Ratings & Feedback
  const [overallRating, setOverallRating] = useState<number | null>(null);
  const [showDetailedRatings, setShowDetailedRatings] = useState<boolean>(false);
  const [tasteRating, setTasteRating] = useState<number | null>(null);
  const [sweetnessRating, setSweetnessRating] = useState<number | null>(null);
  const [creaminessRating, setCreaminessRating] = useState<number | null>(null);
  const [textureRating, setTextureRating] = useState<number | null>(null);
  const [appearanceRating, setAppearanceRating] = useState<number | null>(null);
  const [satisfactionRating, setSatisfactionRating] = useState<number | null>(null);
  const [selectedTags, setSelectedTags] = useState<FeedbackTag[]>([]);

  // Notes, Cost, Photo & Variation saving
  const [modificationsNotes, setModificationsNotes] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [actualCostInput, setActualCostInput] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [saveAsVariation, setSaveAsVariation] = useState<boolean>(false);
  const [variationNameEn, setVariationNameEn] = useState<string>('');
  const [scoopWeightInputs, setScoopWeightInputs] = useState<Record<string, string>>({});

  // Load recipe lines helper
  const loadLinesFromRecipe = (recipeId: string, mult: number) => {
    const rec = state.recipes.find((r) => r.id === recipeId);
    if (!rec) return;
    const baseServings = rec.servings > 0 ? rec.servings : 1;
    const scale = mult / baseServings;
    const rIngs = state.recipe_ingredients
      .filter((ri) => ri.recipe_id === recipeId)
      .sort((a, b) => a.sort_order - b.sort_order);

    setLines(
      rIngs.map((ri, idx) => ({
        key: `${ri.id}-${idx}`,
        ingredient_id: ri.ingredient_id,
        component_type: ri.component_type,
        actual_quantity: decMul(ri.quantity, scale, 2),
        unit: ri.unit,
      }))
    );
    setVariationNameEn(`${rec.name_en} (My Variation)`);
  };

  // Initialise modal state whenever opened
  useEffect(() => {
    if (!quickLogModal.open) return;

    const now = new Date();
    const todayStr = getLocalDateString(now, tz);
    const timeStr = getLocalTimeString(now, tz);

    if (editingEntry) {
      setSelectedRecipeId(editingEntry.recipe_id ?? '__custom__');
      setCustomTitleEn(editingEntry.recipe_snapshot.name_en);
      setServings(editingEntry.servings);

      const hasPrep = Boolean(editingEntry.prepared_at);
      setIsMade(hasPrep);
      if (editingEntry.prepared_at) {
        const pd = new Date(editingEntry.prepared_at);
        setMadeDate(getLocalDateString(pd, tz));
        setMadeTime(getLocalTimeString(pd, tz));
      } else {
        setMadeDate(todayStr);
        setMadeTime(timeStr);
      }

      const hasCons = Boolean(editingEntry.consumed_at);
      setIsConsumed(hasCons);
      if (editingEntry.consumed_at) {
        const cd = new Date(editingEntry.consumed_at);
        setConsumedDate(getLocalDateString(cd, tz));
        setConsumedTime(getLocalTimeString(cd, tz));
      } else {
        setConsumedDate(todayStr);
        setConsumedTime(timeStr);
      }

      const jIngs = state.journal_ingredients.filter(
        (ji) => ji.journal_entry_id === editingEntry.id && ji.ingredient_id
      );
      setLines(
        jIngs.map((ji, idx) => ({
          key: `edit-${idx}`,
          ingredient_id: ji.ingredient_id!,
          component_type: ji.ingredient_snapshot.component_type,
          actual_quantity: ji.actual_quantity,
          unit: ji.unit,
        }))
      );
      setDeductPantry(editingEntry.inventory_deducted);
      setOverallRating(editingEntry.overall_rating);
      setTasteRating(editingEntry.taste_rating);
      setSweetnessRating(editingEntry.sweetness_rating);
      setCreaminessRating(editingEntry.creaminess_rating);
      setTextureRating(editingEntry.texture_rating);
      setAppearanceRating(editingEntry.appearance_rating);
      setSatisfactionRating(editingEntry.satisfaction_rating);
      setSelectedTags(editingEntry.feedback_tags ?? []);
      setModificationsNotes(editingEntry.modifications_notes ?? '');
      setNotes(editingEntry.notes ?? '');
      setActualCostInput(
        editingEntry.actual_cost !== null ? String(editingEntry.actual_cost) : ''
      );
      setPhotoUrl(editingEntry.photo_url);
      setSaveAsVariation(false);
      return;
    }

    const initialRecId =
      quickLogModal.preselectedRecipeId ?? activeRecipes[0]?.id ?? '__custom__';
    const initialServings = quickLogModal.servingMultiplier ?? 1;

    setSelectedRecipeId(initialRecId);
    setServings(initialServings);
    setIsMade(true);
    setMadeDate(todayStr);
    setMadeTime(timeStr);
    setIsConsumed(true);
    setConsumedDate(todayStr);
    setConsumedTime(timeStr);
    setDeductPantry(true);
    setOverallRating(null);
    setTasteRating(null);
    setSweetnessRating(null);
    setCreaminessRating(null);
    setTextureRating(null);
    setAppearanceRating(null);
    setSatisfactionRating(null);
    setSelectedTags([]);
    setModificationsNotes('');
    setNotes('');
    setActualCostInput('');
    setPhotoUrl(null);
    setSaveAsVariation(false);

    if (initialRecId !== '__custom__') {
      loadLinesFromRecipe(initialRecId, initialServings);
    } else {
      const f1Default = f1Ingredients[0]?.id ?? 'ing-f1-vanilla';
      setLines([
        {
          key: 'custom-f1',
          ingredient_id: f1Default,
          component_type: 'f1_flavour',
          actual_quantity: state.profile.preferences.coachFormula.defaultF1Scoops,
          unit: 'scoop',
        },
        {
          key: 'custom-f3',
          ingredient_id: 'ing-f3-protein',
          component_type: 'base',
          actual_quantity: state.profile.preferences.coachFormula.defaultF3Scoops,
          unit: 'scoop',
        },
        {
          key: 'custom-water',
          ingredient_id: 'ing-water',
          component_type: 'base',
          actual_quantity: state.profile.preferences.coachFormula.defaultWaterMl,
          unit: 'ml',
        },
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickLogModal.open, editingEntry?.id, quickLogModal.preselectedRecipeId]);

  const estimates = useMemo(
    () =>
      calculateRecipeNutritionAndCost(
        lines.map((l) => ({
          ingredient_id: l.ingredient_id,
          quantity: l.actual_quantity,
          unit: l.unit,
          component_type: l.component_type,
        })),
        ingredientsMap,
        state.pantry_batches,
        1,
        servings
      ),
    [lines, ingredientsMap, state.pantry_batches, servings]
  );

  const deductionCheck = useMemo(
    () =>
      validateJournalDeduction(
        editingEntry?.id ?? '__new_entry__',
        lines.map((l) => ({
          ingredient_id: l.ingredient_id,
          quantity: l.actual_quantity,
          unit: l.unit,
          component_type: l.component_type,
        })),
        ingredientsMap,
        state.pantry_batches,
        state.inventory_transactions,
        Boolean(editingEntry)
      ),
    [
      editingEntry,
      lines,
      ingredientsMap,
      state.pantry_batches,
      state.inventory_transactions,
    ]
  );

  if (!quickLogModal.open) return null;

  const f1Lines = lines.filter((l) => l.component_type === 'f1_flavour');
  const otherLines = lines.filter((l) => l.component_type !== 'f1_flavour');

  const handleRecipeSwitch = (newRecId: string) => {
    setSelectedRecipeId(newRecId);
    if (newRecId !== '__custom__') {
      loadLinesFromRecipe(newRecId, servings);
    }
  };

  const handleServingsChange = (newServings: number) => {
    if (newServings <= 0) return;
    const ratio = servings > 0 ? newServings / servings : 1;
    setServings(newServings);
    setLines((prev) =>
      prev.map((l) => ({
        ...l,
        actual_quantity: decMul(l.actual_quantity, ratio, 2),
      }))
    );
  };

  const adjustLineQty = (key: string, delta: number) => {
    setLines((prev) =>
      prev.map((l) =>
        l.key === key
          ? { ...l, actual_quantity: Math.max(0, decAdd(l.actual_quantity, delta, 2)) }
          : l
      )
    );
  };

  const setLineQty = (key: string, val: number) => {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, actual_quantity: Math.max(0, val) } : l))
    );
  };

  const removeLine = (key: string) => {
    setLines((prev) => prev.filter((l) => l.key !== key));
  };

  const addF1FlavourLine = (ingId: string) => {
    if (f1Lines.some((l) => l.ingredient_id === ingId)) return;
    setLines((prev) => [
      {
        key: `f1-${Date.now()}`,
        ingredient_id: ingId,
        component_type: 'f1_flavour',
        actual_quantity: 1,
        unit: 'scoop',
      },
      ...prev,
    ]);
  };

  const addExtraIngredient = () => {
    if (!extraIngId) return;
    const ing = ingredientsMap.get(extraIngId);
    if (!ing) return;
    setLines((prev) => [
      ...prev,
      {
        key: `extra-${Date.now()}`,
        ingredient_id: ing.id,
        component_type: ing.category === 'f1_product' ? 'f1_flavour' : 'flavouring',
        actual_quantity: ing.default_unit === 'scoop' ? 1 : ing.default_unit === 'pc' ? 1 : 20,
        unit: ing.default_unit,
      },
    ]);
    setExtraIngId('');
    setShowAllIngredients(true);
  };

  const toggleFeedbackTag = (tag: FeedbackTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await readAndCompressImageFile(file);
    setPhotoUrl(compressed);
  };

  const hasUnresolvedScoopWeight =
    isMade &&
    deductPantry &&
    deductionCheck.missingScoopWeightIngredients.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMade && !isConsumed) return;
    if (hasUnresolvedScoopWeight) return;

    const preparedAtISO = isMade ? localDateTimeToISO(madeDate, madeTime, tz) : null;
    const consumedAtISO = isConsumed
      ? localDateTimeToISO(consumedDate, consumedTime, tz)
      : null;

    const entryId = saveJournalEntry({
      id: editingEntry?.id,
      recipe_id: selectedRecipeId === '__custom__' ? null : selectedRecipeId,
      custom_recipe_name_en:
        selectedRecipeId === '__custom__' ? customTitleEn : undefined,
      servings,
      prepared_at: preparedAtISO,
      consumed_at: consumedAtISO,
      overall_rating: overallRating,
      taste_rating: tasteRating,
      sweetness_rating: sweetnessRating,
      creaminess_rating: creaminessRating,
      texture_rating: textureRating,
      appearance_rating: appearanceRating,
      satisfaction_rating: satisfactionRating,
      feedback_tags: selectedTags,
      modifications_notes: modificationsNotes,
      notes,
      actual_cost:
        actualCostInput.trim() !== '' ? Number(actualCostInput) : null,
      photo_url: photoUrl,
      deduct_from_pantry: isMade && deductPantry,
      meal_plan_id: quickLogModal.mealPlanId ?? null,
      lines: lines.map((l) => ({
        ingredient_id: l.ingredient_id,
        component_type: l.component_type,
        actual_quantity: l.actual_quantity,
        unit: l.unit,
      })),
    });

    if (saveAsVariation && entryId) {
      saveModificationAsVariation(entryId, variationNameEn, '');
    }

    closeLogModal();
  };

  const unusedF1Flavours = f1Ingredients.filter(
    (ing) => !f1Lines.some((l) => l.ingredient_id === ing.id)
  );

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-shake-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl rounded-t-3xl sm:rounded-3xl bg-white border border-cafe-border shadow-cafe-modal max-h-[92dvh] flex flex-col overflow-hidden animate-cafe-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-cafe-border bg-[#FCF9F5]">
          <div>
            <h2
              id="log-shake-modal-title"
              className="font-serif text-2xl font-semibold text-cafe-text"
            >
              {editingEntry ? 'Edit Breakfast Journal Entry' : 'Make & Log a Shake'}
            </h2>
            <p className="text-xs text-cafe-muted">
              Timezone: {tz} · Saves an immutable historical recipe snapshot
            </p>
          </div>
          <button
            type="button"
            onClick={closeLogModal}
            className="p-2 rounded-full text-cafe-muted hover:bg-cafe-bg"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* 1. Recipe & Servings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-cafe-muted mb-1">
                Recipe
              </label>
              <select
                value={selectedRecipeId}
                onChange={(e) => handleRecipeSwitch(e.target.value)}
                className="w-full rounded-xl border border-cafe-border bg-white px-3.5 py-2.5 text-sm font-medium text-cafe-text focus:outline-none focus:border-cafe-coffee"
              >
                {activeRecipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name_en} {r.name_zh ? `· ${r.name_zh}` : ''}
                  </option>
                ))}
                <option value="__custom__">✨ Custom Freestyle Shake</option>
              </select>
              {selectedRecipeId === '__custom__' && (
                <input
                  type="text"
                  value={customTitleEn}
                  onChange={(e) => setCustomTitleEn(e.target.value)}
                  placeholder="Custom shake name..."
                  className="mt-2 w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-cafe-muted mb-1">
                Servings
              </label>
              <div className="flex items-center gap-1.5">
                {[0.5, 1, 1.5, 2].map((sv) => (
                  <button
                    key={sv}
                    type="button"
                    onClick={() => handleServingsChange(sv)}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                      servings === sv
                        ? 'bg-cafe-coffee text-white border-cafe-coffee'
                        : 'bg-cafe-bg text-cafe-text border-cafe-border hover:bg-cafe-vanilla/50'
                    }`}
                  >
                    {sv}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 2. Separate Made vs Consumed Status & Timestamps */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              className={`rounded-2xl border p-3.5 space-y-2.5 transition-colors ${
                isMade
                  ? 'border-cafe-latte bg-[#FCF9F5]'
                  : 'border-cafe-border bg-gray-50/60'
              }`}
            >
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm font-semibold text-cafe-text">
                  1. Prepared / Made
                </span>
                <input
                  type="checkbox"
                  checked={isMade}
                  onChange={(e) => setIsMade(e.target.checked)}
                  className="w-4 h-4 rounded text-cafe-coffee"
                />
              </label>
              {isMade && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={madeDate}
                    onChange={(e) => {
                      setMadeDate(e.target.value);
                      if (consumedDate === madeDate) setConsumedDate(e.target.value);
                    }}
                    className="rounded-xl border border-cafe-border bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="time"
                    value={madeTime}
                    onChange={(e) => setMadeTime(e.target.value)}
                    className="rounded-xl border border-cafe-border bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              )}
            </div>

            <div
              className={`rounded-2xl border p-3.5 space-y-2.5 transition-colors ${
                isConsumed
                  ? 'border-cafe-matcha bg-[#F8FAF5]'
                  : 'border-cafe-border bg-gray-50/60'
              }`}
            >
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm font-semibold text-cafe-text">
                  2. Consumed
                </span>
                <input
                  type="checkbox"
                  checked={isConsumed}
                  onChange={(e) => setIsConsumed(e.target.checked)}
                  className="w-4 h-4 rounded text-cafe-coffee"
                />
              </label>
              {isConsumed ? (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={consumedDate}
                    onChange={(e) => setConsumedDate(e.target.value)}
                    className="rounded-xl border border-cafe-border bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="time"
                    value={consumedTime}
                    onChange={(e) => setConsumedTime(e.target.value)}
                    className="rounded-xl border border-cafe-border bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              ) : (
                <p className="text-[11px] text-cafe-muted">
                  Chilling in fridge? Leave unchecked and mark consumed later.
                </p>
              )}
            </div>
          </div>

          {!isMade && !isConsumed && (
            <p className="text-xs text-red-600">
              Please mark the shake as Prepared, Consumed, or both.
            </p>
          )}

          {/* 3. Actual F1 Flavour Combination */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-cafe-muted">
                Actual Formula 1 Combination
              </span>
              {unusedF1Flavours.length > 0 && (
                <div className="flex items-center gap-1.5">
                  {unusedF1Flavours.map((ing) => (
                    <button
                      key={ing.id}
                      type="button"
                      onClick={() => addF1FlavourLine(ing.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-cafe-border bg-cafe-bg px-2.5 py-1 text-xs font-medium text-cafe-coffee hover:bg-cafe-vanilla/60"
                    >
                      <Plus className="w-3 h-3" />
                      {ing.flavour || ing.name_en.replace(/^Herbalife Formula 1\s*/i, '')}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              {f1Lines.map((line) => {
                const ing = ingredientsMap.get(line.ingredient_id);
                return (
                  <div
                    key={line.key}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-cafe-border bg-white px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: ing?.accent_color || '#F4E8D4' }}
                      />
                      <span className="text-sm font-medium text-cafe-text truncate">
                        {ing?.name_en ?? 'F1 Flavour'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustLineQty(line.key, -0.5)}
                        className="w-7 h-7 rounded-lg border border-cafe-border flex items-center justify-center hover:bg-cafe-bg"
                        aria-label="Decrease F1 by 0.5 scoop"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={line.actual_quantity}
                        onChange={(e) => setLineQty(line.key, Number(e.target.value))}
                        className="w-16 text-center rounded-lg border border-cafe-border py-1 text-sm font-semibold"
                      />
                      <span className="text-xs text-cafe-muted">scoops</span>
                      <button
                        type="button"
                        onClick={() => adjustLineQty(line.key, 0.5)}
                        className="w-7 h-7 rounded-lg border border-cafe-border flex items-center justify-center hover:bg-cafe-bg"
                        aria-label="Increase F1 by 0.5 scoop"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      {f1Lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLine(line.key)}
                          className="p-1 text-cafe-muted hover:text-red-600"
                          aria-label="Remove F1 flavour"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <F1CompositionBar
              entries={f1Lines.map((l) => ({
                ingredient_id: l.ingredient_id,
                quantity: l.actual_quantity,
                unit: l.unit,
              }))}
              ingredientsMap={ingredientsMap}
              defaultTargetScoops={
                state.profile.preferences.coachFormula.defaultF1Scoops * servings
              }
              showTargetWarning
            />
          </div>

          {/* 4. Actual Base & Layered Ingredients (Collapsible) */}
          <div className="rounded-2xl border border-cafe-border overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAllIngredients(!showAllIngredients)}
              className="w-full flex items-center justify-between px-4 py-3 bg-[#FCF9F5] text-left hover:bg-cafe-vanilla/30 transition-colors"
            >
              <div>
                <span className="text-sm font-semibold text-cafe-text">
                  Actual Base &amp; Layer Quantities ({otherLines.length} items)
                </span>
                <span className="block text-xs text-cafe-muted">
                  Est.{' '}
                  {estimates.calories.value !== null
                    ? `~${estimates.calories.value} kcal`
                    : 'Calories unknown'}{' '}
                  ·{' '}
                  {estimates.protein.value !== null
                    ? `~${estimates.protein.value}g protein`
                    : 'Protein unknown'}{' '}
                  · Est. cost {formatCurrency(estimates.totalCost.value)}
                </span>
              </div>
              {showAllIngredients ? (
                <ChevronUp className="w-4 h-4 text-cafe-muted" />
              ) : (
                <ChevronDown className="w-4 h-4 text-cafe-muted" />
              )}
            </button>

            {showAllIngredients && (
              <div className="p-4 space-y-2.5 bg-white border-t border-cafe-border">
                {otherLines.map((line) => {
                  const ing = ingredientsMap.get(line.ingredient_id);
                  return (
                    <div
                      key={line.key}
                      className="flex items-center justify-between gap-2 text-sm py-1 border-b last:border-b-0 border-cafe-border/50"
                    >
                      <span className="text-cafe-text truncate">
                        {ing?.name_en ?? line.ingredient_id}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={line.actual_quantity}
                          onChange={(e) => setLineQty(line.key, Number(e.target.value))}
                          className="w-20 rounded-lg border border-cafe-border px-2 py-1 text-right text-xs font-semibold"
                        />
                        <span className="text-xs text-cafe-muted w-11">{line.unit}</span>
                        <button
                          type="button"
                          onClick={() => removeLine(line.key)}
                          className="p-1 text-cafe-muted hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="flex items-center gap-2 pt-2">
                  <select
                    value={extraIngId}
                    onChange={(e) => setExtraIngId(e.target.value)}
                    className="flex-1 rounded-xl border border-cafe-border px-3 py-1.5 text-xs"
                  >
                    <option value="">+ Add another ingredient used today...</option>
                    {state.ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name_en} ({ing.default_unit})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addExtraIngredient}
                    disabled={!extraIngId}
                    className="px-3 py-1.5 rounded-xl bg-cafe-vanilla text-cafe-coffee text-xs font-semibold disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 5. Pantry Deduction Offer & Smart Safeguards */}
          {isMade && (
            <div className="rounded-2xl border border-cafe-border bg-[#FCF9F5] p-4 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-cafe-text">
                    Deduct actual ingredient quantities from Pantry
                  </span>
                  <span className="block text-xs text-cafe-muted">
                    Idempotent FIFO batch deduction (reverses automatically if edited/deleted)
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={deductPantry}
                  onChange={(e) => setDeductPantry(e.target.checked)}
                  className="w-4 h-4 rounded text-cafe-coffee"
                />
              </label>

              {/* Scoop weight guard (Section 13) */}
              {deductPantry &&
                deductionCheck.missingScoopWeightIngredients.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>
                        Scoop weight required before deducting grams from Pantry:
                      </span>
                    </div>
                    {deductionCheck.missingScoopWeightIngredients.map((ing) => (
                      <div key={ing.id} className="flex items-center gap-2">
                        <span className="text-xs text-amber-900 flex-1">
                          {ing.name_en}:
                        </span>
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          placeholder="g / scoop"
                          value={scoopWeightInputs[ing.id] ?? ''}
                          onChange={(e) =>
                            setScoopWeightInputs((prev) => ({
                              ...prev,
                              [ing.id]: e.target.value,
                            }))
                          }
                          className="w-24 rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = Number(scoopWeightInputs[ing.id]);
                            if (val > 0) updateIngredientScoopWeight(ing.id, val);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-cafe-coffee text-white text-xs font-semibold"
                        >
                          Save g/scoop
                        </button>
                      </div>
                    ))}
                  </div>
                )}

              {/* Insufficient stock warning (never creates negative stock!) */}
              {deductPantry && deductionCheck.insufficientStockItems.length > 0 && (
                <div className="rounded-xl bg-cafe-vanilla/50 border border-cafe-latte/50 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-cafe-coffee">
                      {deductionCheck.insufficientStockItems.length} item(s) have lower
                      recorded Pantry stock (stock will cap at 0, never negative):
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        addIngredientsToShoppingList(
                          deductionCheck.insufficientStockItems.map((it) => ({
                            ingredient_id: it.ingredient.id,
                            quantity: decSub(it.requested, it.available, 2),
                            unit: it.unit,
                          })),
                          'missing',
                          false
                        )
                      }
                      className="text-[11px] font-semibold text-cafe-coffee underline shrink-0"
                    >
                      + Add shortfall to Shopping List
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {deductionCheck.insufficientStockItems.map((it) => (
                      <span
                        key={`${it.ingredient.id}-${it.unit}`}
                        className="text-[11px] bg-white px-2 py-0.5 rounded-full border border-cafe-border text-cafe-muted"
                      >
                        {it.ingredient.name_en}: {formatQuantity(it.available)} /{' '}
                        {formatQuantity(it.requested)} {it.unit} in pantry
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6. Personal Rating & Feedback Tags */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-cafe-muted">
                Tasting Rating &amp; Quick Feedback (Optional)
              </span>
              <button
                type="button"
                onClick={() => setShowDetailedRatings(!showDetailedRatings)}
                className="text-xs font-medium text-cafe-coffee hover:underline"
              >
                {showDetailedRatings ? 'Hide detailed scorecard' : '+ Detailed tasting scorecard'}
              </button>
            </div>

            {/* Primary Overall Rating Stars */}
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() =>
                    setOverallRating(overallRating === star ? null : star)
                  }
                  className="p-1 transition-transform hover:scale-110"
                  aria-label={`Rate ${star} out of 5`}
                >
                  <Star
                    className={`w-7 h-7 ${
                      overallRating && star <= overallRating
                        ? 'fill-[#E5A93B] text-[#E5A93B]'
                        : 'text-cafe-border hover:text-cafe-latte'
                    }`}
                  />
                </button>
              ))}
              {overallRating && (
                <span className="text-xs font-semibold text-cafe-coffee ml-1">
                  {overallRating}.0 / 5
                </span>
              )}
            </div>

            {/* Detailed Multi-Axis Scorecard */}
            {showDetailedRatings && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 rounded-2xl bg-cafe-bg p-3.5 border border-cafe-border">
                {(
                  [
                    ['Overall Taste', tasteRating, setTasteRating],
                    ['Sweetness', sweetnessRating, setSweetnessRating],
                    ['Creaminess', creaminessRating, setCreaminessRating],
                    ['Texture', textureRating, setTextureRating],
                    ['Appearance', appearanceRating, setAppearanceRating],
                    ['Satisfaction', satisfactionRating, setSatisfactionRating],
                  ] as const
                ).map(([label, val, setter]) => (
                  <div key={label} className="space-y-1">
                    <span className="text-xs font-medium text-cafe-text">{label}</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setter(val === n ? null : n)}
                          className={`w-6 h-6 rounded-lg text-xs font-semibold border ${
                            val && n <= val
                              ? 'bg-cafe-coffee text-white border-cafe-coffee'
                              : 'bg-white text-cafe-muted border-cafe-border'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Feedback Tags */}
            <div className="flex flex-wrap gap-1.5">
              {FEEDBACK_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleFeedbackTag(tag)}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-cafe-coffee text-white border-cafe-coffee'
                        : 'bg-cafe-bg text-cafe-text border-cafe-border hover:bg-cafe-vanilla/50'
                    }`}
                  >
                    {active && <Check className="w-3 h-3 inline mr-1" />}
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7. Notes, Modifications, Cost & Actual Drink Photograph */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-cafe-text mb-1">
                Tasting Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Morning mood, aroma, texture impressions..."
                className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm focus:outline-none focus:border-cafe-coffee"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-cafe-text mb-1">
                Changes Made to Original Recipe
              </label>
              <textarea
                rows={2}
                value={modificationsNotes}
                onChange={(e) => setModificationsNotes(e.target.value)}
                placeholder="e.g. Used frozen mango + 30ml extra cold water..."
                className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm focus:outline-none focus:border-cafe-coffee"
              />
            </div>
          </div>

          {/* Save Modification as New Variation */}
          {!editingEntry && (
            <div className="rounded-2xl border border-cafe-border/80 bg-cafe-vanilla/25 px-4 py-3 space-y-2">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAsVariation}
                  onChange={(e) => setSaveAsVariation(e.target.checked)}
                  className="rounded text-cafe-coffee"
                />
                <Sparkles className="w-4 h-4 text-cafe-coffee" />
                <span className="text-xs font-semibold text-cafe-text">
                  Save today&apos;s modified ratios as a new Recipe Variation in my Library
                </span>
              </label>
              {saveAsVariation && (
                <input
                  type="text"
                  value={variationNameEn}
                  onChange={(e) => setVariationNameEn(e.target.value)}
                  placeholder="New variation recipe name..."
                  className="w-full rounded-xl border border-cafe-border bg-white px-3 py-1.5 text-sm"
                />
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div>
              <label className="block text-xs font-medium text-cafe-text mb-1">
                Actual Cost in RM (Optional · Est:{' '}
                {formatCurrency(estimates.totalCost.value)})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={actualCostInput}
                onChange={(e) => setActualCostInput(e.target.value)}
                placeholder={
                  estimates.totalCost.value !== null
                    ? estimates.totalCost.value.toFixed(2)
                    : 'e.g. 6.80'
                }
                className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-cafe-text mb-1">
                Actual Drink Photograph
              </label>
              <div className="flex items-center gap-3">
                <label className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-cafe-latte bg-cafe-bg px-3 py-2 text-xs font-semibold text-cafe-coffee cursor-pointer hover:bg-cafe-vanilla/50">
                  <Camera className="w-4 h-4" />
                  <span>{photoUrl ? 'Replace Photo' : 'Upload Actual Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
                {photoUrl && (
                  <div className="relative w-11 h-11 rounded-xl overflow-hidden border border-cafe-border shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoUrl}
                      alt="Uploaded drink preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoUrl(null)}
                      className="absolute top-0 right-0 bg-black/60 text-white p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-cafe-border bg-[#FCF9F5] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={closeLogModal}
            className="px-4 py-2.5 rounded-xl border border-cafe-border text-sm font-medium text-cafe-text hover:bg-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={(!isMade && !isConsumed) || hasUnresolvedScoopWeight}
            className="px-6 py-2.5 rounded-xl bg-cafe-coffee text-white text-sm font-semibold hover:bg-[#46342A] disabled:opacity-45 transition-colors shadow-sm"
          >
            {editingEntry ? 'Save Changes' : 'Save to Breakfast Journal'}
          </button>
        </div>
      </form>
    </div>
  );
}
