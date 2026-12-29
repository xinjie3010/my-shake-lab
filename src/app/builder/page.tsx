'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Camera,
  Check,
  Copy,
  FlaskConical,
  Heart,
  Image as ImageIcon,
  Minus,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import { F1CompositionBar } from '@/components/recipes/F1CompositionBar';
import { QuickAddF1Modal } from '@/components/recipes/QuickAddF1Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IllustratedCafeGlass } from '@/components/visuals/IllustratedCafeGlass';
import { calculateRecipeNutritionAndCost } from '@/lib/calculations';
import { CATEGORY_LABELS } from '@/lib/i18n';
import { readAndCompressImageFile } from '@/lib/image-utils';
import { decAdd, decDiv, decSum, formatCurrency, formatQuantity } from '@/lib/math';
import { buildDrinkPhotographyPrompt } from '@/lib/prompt-builder';
import {
  DifficultyLevel,
  GlassVisualSpec,
  IngredientCategory,
  MeasurementUnit,
  RecipeComponentType,
  RecipeImageType,
} from '@/lib/types';

interface BuilderIngredientRow {
  uid: string;
  ingredient_id: string;
  component_type: RecipeComponentType;
  quantity: number;
  unit: MeasurementUnit;
  notes: string;
}

interface BuilderStepRow {
  uid: string;
  instruction: string;
  duration_seconds: number | null;
}

interface BuilderImageRow {
  id: string;
  image_url: string;
  image_type: RecipeImageType;
  generation_prompt: string | null;
  caption: string | null;
}

const STEP_TABS = [
  { num: 1, title: '1. Identity' },
  { num: 2, title: '2. F1 Mixer' },
  { num: 3, title: '3. Shake Base' },
  { num: 4, title: '4. Layers' },
  { num: 5, title: '5. Prep Steps' },
  { num: 6, title: '6. Nutrition & RM' },
  { num: 7, title: '7. Photography' },
  { num: 8, title: '8. Preview & Save' },
];

function blendHexColours(items: Array<{ hex: string; weight: number }>): string {
  const valid = items.filter((i) => i.weight > 0 && /^#[0-9A-Fa-f]{6}$/.test(i.hex));
  if (valid.length === 0) return '#F4E8D4';
  const totalWeight = valid.reduce((s, i) => s + i.weight, 0);
  if (totalWeight <= 0) return valid[0].hex;

  let r = 0;
  let g = 0;
  let b = 0;
  for (const item of valid) {
    const share = item.weight / totalWeight;
    const raw = item.hex.slice(1);
    r += parseInt(raw.slice(0, 2), 16) * share;
    g += parseInt(raw.slice(2, 4), 16) * share;
    b += parseInt(raw.slice(4, 6), 16) * share;
  }

  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function ShakeLabBuilderWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('edit');
  const duplicateSourceId = searchParams.get('duplicate');

  const {
    state,
    ingredientsMap,
    f1Ingredients,
    upsertRecipe,
    upsertIngredient,
    createTag,
    saveFlavourPreset,
    deleteFlavourPreset,
    addToast,
  } = useShakeLab();

  const coachBaseline = state.profile.preferences.coachFormula;

  const [activeStep, setActiveStep] = useState<number>(1);
  const [showAddF1Modal, setShowAddF1Modal] = useState(false);
  const [showNewIngModal, setShowNewIngModal] = useState(false);
  const [newIngTargetLayer, setNewIngTargetLayer] =
    useState<RecipeComponentType>('flavouring');

  // Step 1: Identity
  const [nameEn, setNameEn] = useState('');
  const [nameZh, setNameZh] = useState('');
  const [description, setDescription] = useState('');
  const [flavourProfile, setFlavourProfile] = useState('');
  const [category, setCategory] = useState('House Signature');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Easy');
  const [prepTime, setPrepTime] = useState<number>(6);
  const [servings, setServings] = useState<number>(1);

  // Steps 2, 3, 4: All recipe ingredient rows
  const [rows, setRows] = useState<BuilderIngredientRow[]>(() => [
    {
      uid: 'init-f1-1',
      ingredient_id: 'ing-f1-vanilla',
      component_type: 'f1_flavour',
      quantity: 2,
      unit: 'scoop',
      notes: '',
    },
    {
      uid: 'init-f1-2',
      ingredient_id: 'ing-f1-latte',
      component_type: 'f1_flavour',
      quantity: 1,
      unit: 'scoop',
      notes: '',
    },
    {
      uid: 'init-base-f3',
      ingredient_id: 'ing-f3-protein',
      component_type: 'base',
      quantity: coachBaseline.defaultF3Scoops,
      unit: 'scoop',
      notes: 'Coach formula baseline',
    },
    {
      uid: 'init-base-water',
      ingredient_id: 'ing-water',
      component_type: 'base',
      quantity: coachBaseline.defaultWaterMl,
      unit: 'ml',
      notes: 'Cold filtered water',
    },
    {
      uid: 'init-base-soy',
      ingredient_id: 'ing-soy-milk',
      component_type: 'base',
      quantity: coachBaseline.defaultSoyMilkMl,
      unit: 'ml',
      notes: 'Optional unsweetened soy milk',
    },
    {
      uid: 'init-base-ice',
      ingredient_id: 'ing-ice',
      component_type: 'base',
      quantity: 70,
      unit: 'g',
      notes: '4–5 ice cubes',
    },
  ]);

  const [newPresetName, setNewPresetName] = useState('');
  const [addF1SelectId, setAddF1SelectId] = useState('');

  // Layer quick-add selectors
  const [layerAddId, setLayerAddId] = useState<Record<RecipeComponentType, string>>({
    f1_flavour: '',
    base: '',
    flavouring: '',
    bottom_layer: '',
    glass_decoration: '',
    topping: '',
  });

  // Visual glass preview spec (auto-blends unless user customises)
  const [customShakeHex, setCustomShakeHex] = useState<string | null>(null);
  const [bottomTexture, setBottomTexture] =
    useState<NonNullable<GlassVisualSpec['bottomLayerTexture']>>('jelly');
  const [bottomColorHex, setBottomColorHex] = useState<string>('#ECEAE4');
  const [swirlStyle, setSwirlStyle] =
    useState<NonNullable<GlassVisualSpec['swirlStyle']>>('yogurt_marble');
  const [swirlColorHex, setSwirlColorHex] = useState<string>('#FFFFFF');
  const [toppingTokens, setToppingTokens] = useState<
    NonNullable<GlassVisualSpec['toppingTokens']>
  >(['cornflakes']);

  // Step 5: Preparation Steps
  const [steps, setSteps] = useState<BuilderStepRow[]>([
    {
      uid: 'st-1',
      instruction:
        'Measure Formula 1 scoops, F3 Protein Powder, chilled liquids, and fresh layer ingredients. Chill a tall 450 ml footed glass.',
      duration_seconds: 60,
    },
    {
      uid: 'st-2',
      instruction:
        'Spoon the bottom layer neatly into the base of the glass without touching upper walls.',
      duration_seconds: 30,
    },
    {
      uid: 'st-3',
      instruction:
        'Decorate the interior glass wall with Greek yogurt swirls, nut butter ribbons, or thin pressed fruit slices.',
      duration_seconds: 40,
    },
    {
      uid: 'st-4',
      instruction:
        'Add water and milk to the blender first, followed by Formula 1, F3, flavouring ingredients, and ice. Blend until thick and creamy.',
      duration_seconds: 40,
    },
    {
      uid: 'st-5',
      instruction:
        'Pour slowly down the centre of the glass to preserve distinct café layers.',
      duration_seconds: 20,
    },
    {
      uid: 'st-6',
      instruction: 'Crown with toppings right before serving and enjoy immediately.',
      duration_seconds: 20,
    },
  ]);

  // Step 7: Photography
  const [images, setImages] = useState<BuilderImageRow[]>([]);
  const [coverImageId, setCoverImageId] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<{
    configured: boolean;
    provider: string | null;
    estimatedCostMyr: number;
  } | null>(null);
  const [confirmAiOpen, setConfirmAiOpen] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  // New catalogue ingredient quick-creator fields
  const [quickIngEn, setQuickIngEn] = useState('');
  const [quickIngZh, setQuickIngZh] = useState('');
  const [quickIngCategory, setQuickIngCategory] =
    useState<IngredientCategory>('fruit');
  const [quickIngUnit, setQuickIngUnit] = useState<MeasurementUnit>('g');
  const [quickIngPrice, setQuickIngPrice] = useState('');
  const [quickIngPriceQty, setQuickIngPriceQty] = useState('1000');
  const [quickIngCal, setQuickIngCal] = useState('');
  const [quickIngProt, setQuickIngProt] = useState('');

  // Load existing recipe when ?edit= or ?duplicate= is passed
  useEffect(() => {
    const sourceId = editId || duplicateSourceId;
    if (!sourceId) return;
    const rec = state.recipes.find((r) => r.id === sourceId);
    if (!rec) return;

    setNameEn(duplicateSourceId ? `${rec.name_en} (Copy)` : rec.name_en);
    setNameZh(
      duplicateSourceId && rec.name_zh ? `${rec.name_zh} (副本)` : rec.name_zh
    );
    setDescription(rec.description);
    setFlavourProfile(rec.flavour_profile);
    setCategory(rec.category);
    setDifficulty(rec.difficulty);
    setPrepTime(rec.preparation_time);
    setServings(rec.servings);

    const rTags = state.recipe_tags
      .filter((rt) => rt.recipe_id === sourceId)
      .map((rt) => rt.tag_id);
    setSelectedTagIds(rTags);

    const rIngs = state.recipe_ingredients
      .filter((ri) => ri.recipe_id === sourceId)
      .sort((a, b) => a.sort_order - b.sort_order);
    if (rIngs.length > 0) {
      setRows(
        rIngs.map((ri) => ({
          uid: ri.id,
          ingredient_id: ri.ingredient_id,
          component_type: ri.component_type,
          quantity: ri.quantity,
          unit: ri.unit,
          notes: ri.notes ?? '',
        }))
      );
    }

    const rSteps = state.recipe_steps
      .filter((s) => s.recipe_id === sourceId)
      .sort((a, b) => a.step_number - b.step_number);
    if (rSteps.length > 0) {
      setSteps(
        rSteps.map((s) => ({
          uid: s.id,
          instruction: s.instruction,
          duration_seconds: s.duration_seconds,
        }))
      );
    }

    const rImgs = state.recipe_images.filter((img) => img.recipe_id === sourceId);
    setImages(
      rImgs.map((img) => ({
        id: img.id,
        image_url: img.image_url,
        image_type: img.image_type,
        generation_prompt: img.generation_prompt,
        caption: img.caption,
      }))
    );
    setCoverImageId(rec.cover_image_id);

    setCustomShakeHex(rec.visual_spec.shakeColorHex);
    setBottomTexture(rec.visual_spec.bottomLayerTexture ?? 'none');
    setBottomColorHex(rec.visual_spec.bottomLayerColorHex ?? '#ECEAE4');
    setSwirlStyle(rec.visual_spec.swirlStyle ?? 'yogurt_marble');
    setSwirlColorHex(rec.visual_spec.swirlColorHex ?? '#FFFFFF');
    setToppingTokens(rec.visual_spec.toppingTokens ?? []);
  }, [
    editId,
    duplicateSourceId,
    state.recipes,
    state.recipe_tags,
    state.recipe_ingredients,
    state.recipe_steps,
    state.recipe_images,
  ]);

  useEffect(() => {
    fetch('/api/generate-image')
      .then((r) => r.json())
      .then((d) => setAiStatus(d))
      .catch(() =>
        setAiStatus({ configured: false, provider: null, estimatedCostMyr: 0.18 })
      );
  }, []);

  const f1Rows = useMemo(
    () => rows.filter((r) => r.component_type === 'f1_flavour'),
    [rows]
  );

  // Auto-computed shake hex from F1 blend + blended flavourings
  const autoBlendedShakeHex = useMemo(() => {
    const colorWeights: Array<{ hex: string; weight: number }> = [];
    for (const r of rows) {
      if (r.component_type === 'f1_flavour' || r.component_type === 'flavouring') {
        const ing = ingredientsMap.get(r.ingredient_id);
        if (ing?.accent_color) {
          const w =
            r.component_type === 'f1_flavour'
              ? r.quantity * 12
              : Math.min(r.quantity, 60) * 0.65;
          colorWeights.push({ hex: ing.accent_color, weight: w });
        }
      }
    }
    return blendHexColours(colorWeights);
  }, [rows, ingredientsMap]);

  const visualSpec: GlassVisualSpec = useMemo(() => {
    const hasBottom = rows.some(
      (r) => r.component_type === 'bottom_layer' && r.quantity > 0
    );
    const hasDeco = rows.some(
      (r) => r.component_type === 'glass_decoration' && r.quantity > 0
    );
    return {
      shakeColorHex: customShakeHex ?? autoBlendedShakeHex,
      bottomLayerColorHex: bottomColorHex,
      bottomLayerTexture: hasBottom ? bottomTexture : 'none',
      swirlColorHex,
      swirlStyle: hasDeco ? swirlStyle : 'none',
      toppingTokens,
    };
  }, [
    customShakeHex,
    autoBlendedShakeHex,
    bottomColorHex,
    bottomTexture,
    swirlColorHex,
    swirlStyle,
    toppingTokens,
    rows,
  ]);

  const estimates = useMemo(
    () =>
      calculateRecipeNutritionAndCost(
        rows.map((r) => ({
          ingredient_id: r.ingredient_id,
          quantity: r.quantity,
          unit: r.unit,
          component_type: r.component_type,
        })),
        ingredientsMap,
        state.pantry_batches,
        1,
        servings
      ),
    [rows, ingredientsMap, state.pantry_batches, servings]
  );

  const dynamicPrompt = useMemo(
    () =>
      buildDrinkPhotographyPrompt(
        {
          name_en: nameEn || 'Signature Café Nutritional Shake',
          name_zh: nameZh,
          flavour_profile: flavourProfile,
          visual_spec: visualSpec,
        },
        rows.map((r, idx) => ({
          id: r.uid,
          recipe_id: 'draft',
          ingredient_id: r.ingredient_id,
          component_type: r.component_type,
          quantity: r.quantity,
          unit: r.unit,
          sort_order: idx + 1,
          notes: r.notes || null,
        })),
        ingredientsMap
      ),
    [nameEn, nameZh, flavourProfile, visualSpec, rows, ingredientsMap]
  );

  // Row Helpers
  const updateRowQty = (uid: string, qty: number) => {
    setRows((prev) =>
      prev.map((r) => (r.uid === uid ? { ...r, quantity: Math.max(0, qty) } : r))
    );
  };

  const adjustRowQty = (uid: string, delta: number) => {
    setRows((prev) =>
      prev.map((r) =>
        r.uid === uid
          ? { ...r, quantity: Math.max(0, decAdd(r.quantity, delta, 2)) }
          : r
      )
    );
  };

  const updateRowUnit = (uid: string, unit: MeasurementUnit) => {
    setRows((prev) => prev.map((r) => (r.uid === uid ? { ...r, unit } : r)));
  };

  const updateRowNotes = (uid: string, notes: string) => {
    setRows((prev) => prev.map((r) => (r.uid === uid ? { ...r, notes } : r)));
  };

  const removeRow = (uid: string) => {
    setRows((prev) => prev.filter((r) => r.uid !== uid));
  };

  const addIngredientToLayer = (
    ingId: string,
    componentType: RecipeComponentType,
    defaultQty?: number
  ) => {
    const ing = ingredientsMap.get(ingId);
    if (!ing) return;

    const fallbackQty =
      defaultQty ??
      (ing.default_unit === 'scoop'
        ? 1
        : ing.default_unit === 'pc'
        ? 1
        : ing.default_unit === 'ml'
        ? 30
        : 20);

    setRows((prev) => [
      ...prev,
      {
        uid: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ingredient_id: ing.id,
        component_type: componentType,
        quantity: fallbackQty,
        unit: componentType === 'f1_flavour' ? 'scoop' : ing.default_unit,
        notes: '',
      },
    ]);

    // Auto-hint visual glass tokens when adding bottom/decoration/topping
    if (componentType === 'bottom_layer' && ing.accent_color) {
      setBottomColorHex(ing.accent_color);
      if (ing.id.includes('bean')) setBottomTexture('beans');
      else if (ing.id.includes('chia')) setBottomTexture('chia');
      else if (ing.id.includes('jelly')) setBottomTexture('jelly');
      else setBottomTexture('fruit_cubes');
    }
    if (componentType === 'glass_decoration' && ing.accent_color) {
      setSwirlColorHex(ing.accent_color);
      if (ing.id.includes('yogurt')) setSwirlStyle('yogurt_marble');
      else if (ing.id.includes('orange')) setSwirlStyle('fruit_slice');
      else setSwirlStyle('caramel_ring');
    }
  };

  const applyFlavourPreset = (presetId: string) => {
    const pIngs = state.flavour_preset_ingredients.filter(
      (pi) => pi.preset_id === presetId
    );
    if (pIngs.length === 0) return;
    setCustomShakeHex(null);
    setRows((prev) => [
      ...pIngs.map((pi, idx) => ({
        uid: `preset-${presetId}-${idx}-${Date.now()}`,
        ingredient_id: pi.ingredient_id,
        component_type: 'f1_flavour' as const,
        quantity: pi.quantity,
        unit: pi.unit,
        notes: '',
      })),
      ...prev.filter((r) => r.component_type !== 'f1_flavour'),
    ]);
  };

  const totalF1Scoops = decSum(f1Rows.map((r) => r.quantity));

  const handleSaveRecipe = (
    status: 'draft' | 'published',
    markFavourite = false
  ) => {
    if (!nameEn.trim()) {
      addToast('Please give your shake recipe an English name in Step 1', 'warning');
      setActiveStep(1);
      return;
    }
    if (f1Rows.length === 0 || totalF1Scoops <= 0) {
      addToast('Please select at least one Formula 1 flavour in Step 2', 'warning');
      setActiveStep(2);
      return;
    }

    const savedId = upsertRecipe({
      id: editId ?? undefined,
      name_en: nameEn,
      name_zh: nameZh,
      description:
        description ||
        `Custom ${f1Rows
          .map((f) => ingredientsMap.get(f.ingredient_id)?.flavour ?? 'F1')
          .join(' + ')} café shake.`,
      flavour_profile: flavourProfile,
      category,
      preparation_time: prepTime,
      difficulty,
      servings,
      status,
      is_creative_suggestion: false,
      visual_spec: visualSpec,
      tag_ids: selectedTagIds,
      ingredients: rows.map((r) => ({
        ingredient_id: r.ingredient_id,
        component_type: r.component_type,
        quantity: r.quantity,
        unit: r.unit,
        notes: r.notes || null,
      })),
      steps: steps.map((s) => ({
        instruction: s.instruction,
        duration_seconds: s.duration_seconds,
      })),
      images: images.map((img) => ({
        id: img.id,
        image_url: img.image_url,
        image_type: img.image_type,
        generation_prompt: img.generation_prompt,
        caption: img.caption,
      })),
      cover_image_id: coverImageId,
      markFavourite,
    });

    router.push(`/recipes/${savedId}`);
  };

  const handleUploadBuilderImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    imageType: RecipeImageType
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readAndCompressImageFile(file);
    const id = `bimg-${Date.now()}`;
    setImages((prev) => [
      {
        id,
        image_url: dataUrl,
        image_type: imageType,
        generation_prompt: null,
        caption:
          imageType === 'actual_photo'
            ? 'My Actual Drink Photo'
            : 'Uploaded Reference',
      },
      ...prev,
    ]);
    setCoverImageId(id);
  };

  const handleGenerateAiInBuilder = async () => {
    setConfirmAiOpen(false);
    setIsGeneratingAi(true);
    try {
      const res = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: dynamicPrompt }),
      });
      const data = await res.json();
      if (!res.ok || !data.imageUrl) {
        addToast(data.error || 'AI generation unavailable', 'error');
      } else {
        const id = `bimg-ai-${Date.now()}`;
        setImages((prev) => [
          {
            id,
            image_url: data.imageUrl,
            image_type: 'ai_generated',
            generation_prompt: dynamicPrompt,
            caption: 'AI Visual Inspiration',
          },
          ...prev,
        ]);
        setCoverImageId(id);
        addToast('AI drink photograph added!');
      }
    } catch {
      addToast('Could not connect to AI image endpoint', 'error');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleQuickCreateIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickIngEn.trim()) return;
    const price = quickIngPrice.trim() ? Number(quickIngPrice) : null;
    const priceQty = quickIngPriceQty.trim() ? Number(quickIngPriceQty) : 1000;
    const cal = quickIngCal.trim() ? Number(quickIngCal) : null;
    const prot = quickIngProt.trim() ? Number(quickIngProt) : null;

    const newId = upsertIngredient({
      name_en: quickIngEn.trim(),
      name_zh: quickIngZh.trim(),
      category: quickIngCategory,
      brand: null,
      flavour: null,
      accent_color: '#F4E8D4',
      default_unit: quickIngUnit,
      grams_per_scoop: quickIngUnit === 'scoop' ? 9.5 : null,
      reference_price_myr: price,
      reference_price_quantity: price !== null ? priceQty : null,
      reference_price_unit: price !== null ? quickIngUnit : null,
      nutrition_reference_quantity: cal !== null || prot !== null ? 100 : null,
      nutrition_reference_unit:
        cal !== null || prot !== null
          ? quickIngUnit === 'ml' || quickIngUnit === 'L'
            ? 'ml'
            : 'g'
          : null,
      calories: cal,
      protein: prot,
      carbohydrates: null,
      fat: null,
      fibre: null,
      sugar: null,
      caffeine: null,
      image_url: null,
      notes: 'Created inside Shake Lab Builder',
    });

    addIngredientToLayer(newId, newIngTargetLayer);
    setQuickIngEn('');
    setQuickIngZh('');
    setQuickIngCal('');
    setQuickIngProt('');
    setQuickIngPrice('');
    setShowNewIngModal(false);
  };

  const availableF1ToAdd = f1Ingredients.filter(
    (ing) => !f1Rows.some((r) => r.ingredient_id === ing.id)
  );

  return (
    <div className="space-y-6 animate-cafe-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-cafe-latte">
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Interactive Recipe Workspace</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
            {editId ? `Editing: ${nameEn || 'Recipe'}` : 'Shake Lab — Recipe Builder'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSaveRecipe('draft')}
            className="px-4 py-2.5 rounded-2xl border border-cafe-border bg-white text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
          >
            Save as Draft
          </button>
          <button
            type="button"
            onClick={() => handleSaveRecipe('published', true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-[#D99BB0] bg-[#E9BCC8]/35 text-xs font-semibold text-cafe-coffee hover:bg-[#E9BCC8]/55"
          >
            <Heart className="w-3.5 h-3.5 fill-[#D65A7A] text-[#D65A7A]" />
            <span>Save &amp; Favourite</span>
          </button>
          <button
            type="button"
            onClick={() => handleSaveRecipe('published', false)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-cafe-coffee text-white text-xs font-semibold hover:bg-[#46342A] shadow-sm"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Publish Recipe</span>
          </button>
        </div>
      </div>

      {/* 8-Step Interactive Stepper Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STEP_TABS.map((tab) => {
          const active = activeStep === tab.num;
          return (
            <button
              key={tab.num}
              type="button"
              onClick={() => setActiveStep(tab.num)}
              className={`px-3.5 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap border transition-all ${
                active
                  ? 'bg-cafe-coffee text-white border-cafe-coffee shadow-2xs'
                  : 'bg-white text-cafe-muted border-cafe-border hover:text-cafe-text'
              }`}
            >
              {tab.title}
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace: Left 7 Cols Editor + Right 5 Cols Sticky Live Glass & Calc Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-6">
          {/* ==================== STEP 1: RECIPE IDENTITY ==================== */}
          {activeStep === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-cafe-text">
                  Step 1: Recipe Identity
                </h2>
                <p className="text-xs text-cafe-muted">
                  Name your shake in English &amp; Chinese and describe its café personality
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-cafe-text mb-1">
                    English Name *
                  </label>
                  <input
                    type="text"
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    placeholder="e.g. Pistachio Vanilla Cloud"
                    className="w-full rounded-xl border border-cafe-border px-3.5 py-2.5 text-sm focus:outline-none focus:border-cafe-coffee"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-cafe-text mb-1">
                    Chinese Name (中文名称)
                  </label>
                  <input
                    type="text"
                    value={nameZh}
                    onChange={(e) => setNameZh(e.target.value)}
                    placeholder="e.g. 开心果云朵奶昔"
                    className="w-full rounded-xl border border-cafe-border px-3.5 py-2.5 text-sm focus:outline-none focus:border-cafe-coffee"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-cafe-text mb-1">
                  Editorial Café Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the flavours, glass marbling, bottom texture, and morning mood..."
                  className="w-full rounded-xl border border-cafe-border px-3.5 py-2.5 text-sm focus:outline-none focus:border-cafe-coffee"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-cafe-text mb-1">
                    Flavour Profile
                  </label>
                  <input
                    type="text"
                    value={flavourProfile}
                    onChange={(e) => setFlavourProfile(e.target.value)}
                    placeholder="e.g. Nutty roasted pistachio, creamy vanilla, crisp crunch"
                    className="w-full rounded-xl border border-cafe-border px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-cafe-text mb-1">
                    Menu Category
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. House Signature / Patisserie / Asian Comfort"
                    className="w-full rounded-xl border border-cafe-border px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-cafe-text mb-1">
                    Difficulty
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                    className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm bg-white"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Artisan">Artisan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-cafe-text mb-1">
                    Prep Time (mins)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={prepTime}
                    onChange={(e) => setPrepTime(Number(e.target.value))}
                    className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-cafe-text mb-1">
                    Servings (glasses)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={servings}
                    onChange={(e) => setServings(Number(e.target.value))}
                    className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Tags */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-cafe-text">
                  Flavour &amp; Style Tags (Non-mutually-exclusive)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {state.tags.map((tag) => {
                    const active = selectedTagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() =>
                          setSelectedTagIds((prev) =>
                            prev.includes(tag.id)
                              ? prev.filter((id) => id !== tag.id)
                              : [...prev, tag.id]
                          )
                        }
                        className={`px-3 py-1 rounded-full text-xs font-medium border ${
                          active
                            ? 'bg-cafe-coffee text-white border-cafe-coffee'
                            : 'bg-cafe-bg text-cafe-text border-cafe-border'
                        }`}
                      >
                        {tag.name}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={customTagInput}
                    onChange={(e) => setCustomTagInput(e.target.value)}
                    placeholder="Add custom tag..."
                    className="rounded-xl border border-cafe-border px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!customTagInput.trim()) return;
                      const id = createTag(customTagInput);
                      if (!selectedTagIds.includes(id)) {
                        setSelectedTagIds((prev) => [...prev, id]);
                      }
                      setCustomTagInput('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-cafe-vanilla text-cafe-coffee text-xs font-semibold"
                  >
                    + Add Tag
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== STEP 2: DYNAMIC F1 FLAVOUR MIXER ==================== */}
          {activeStep === 2 && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-cafe-text">
                    Step 2: Dynamic Formula 1 Flavour Mixer
                  </h2>
                  <p className="text-xs text-cafe-muted">
                    Combine 1, 2, 3, or more F1 flavours in 0.5-scoop increments
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddF1Modal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cafe-vanilla/80 border border-cafe-latte/50 px-3 py-2 text-xs font-semibold text-cafe-coffee hover:bg-cafe-vanilla"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>+ New F1 Product / Flavour</span>
                </button>
              </div>

              {/* Saved Flavour Presets */}
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-cafe-muted">
                  Saved Flavour Presets
                </span>
                <div className="flex flex-wrap gap-2">
                  {state.flavour_presets.map((preset) => (
                    <div
                      key={preset.id}
                      className="inline-flex items-center rounded-full border border-cafe-border bg-cafe-bg overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => applyFlavourPreset(preset.id)}
                        className="px-3 py-1.5 text-xs font-medium text-cafe-text hover:bg-cafe-vanilla/60"
                      >
                        {preset.name}
                      </button>
                      {!preset.is_system && (
                        <button
                          type="button"
                          onClick={() => deleteFlavourPreset(preset.id)}
                          className="px-2 py-1.5 text-cafe-muted hover:text-red-600 border-l border-cafe-border"
                          title="Delete custom preset"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Selected F1 Flavours Interactive Cards */}
              <div className="space-y-3">
                {f1Rows.map((row) => {
                  const ing = ingredientsMap.get(row.ingredient_id);
                  const pct =
                    totalF1Scoops > 0
                      ? decDiv(row.quantity * 100, totalF1Scoops, 1)
                      : 0;
                  const estGrams =
                    ing?.grams_per_scoop && row.quantity > 0
                      ? Math.round(row.quantity * ing.grams_per_scoop * 10) / 10
                      : null;

                  return (
                    <div
                      key={row.uid}
                      className="rounded-2xl border border-cafe-border bg-[#FCF9F5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="w-8 h-8 rounded-2xl border border-black/15 shrink-0 shadow-2xs"
                          style={{ backgroundColor: ing?.accent_color || '#F4E8D4' }}
                        />
                        <div>
                          <span className="block text-sm font-bold text-cafe-text">
                            {ing?.name_en ?? 'Formula 1'}
                          </span>
                          <span className="block text-xs text-cafe-muted">
                            {ing?.grams_per_scoop
                              ? `${ing.grams_per_scoop}g / scoop`
                              : 'Scoop weight unconfigured'}
                            {estGrams !== null ? ` · Total ~${estGrams}g` : ''} ·{' '}
                            <strong className="text-cafe-coffee">{pct}%</strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => adjustRowQty(row.uid, -0.5)}
                          className="w-8 h-8 rounded-xl bg-white border border-cafe-border flex items-center justify-center hover:bg-cafe-vanilla"
                          aria-label="Decrease by 0.5 scoop"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={row.quantity}
                          onChange={(e) => updateRowQty(row.uid, Number(e.target.value))}
                          className="w-16 text-center rounded-xl border border-cafe-border bg-white py-1.5 text-sm font-bold text-cafe-coffee"
                        />
                        <span className="text-xs font-medium text-cafe-muted">
                          scoops
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustRowQty(row.uid, 0.5)}
                          className="w-8 h-8 rounded-xl bg-white border border-cafe-border flex items-center justify-center hover:bg-cafe-vanilla"
                          aria-label="Increase by 0.5 scoop"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeRow(row.uid)}
                          className="p-2 rounded-xl text-cafe-muted hover:text-red-600 hover:bg-red-50"
                          aria-label="Remove F1 flavour"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add Another Available F1 Flavour */}
              <div className="flex flex-wrap items-center gap-2">
                {availableF1ToAdd.length > 0 ? (
                  <>
                    <select
                      value={addF1SelectId}
                      onChange={(e) => setAddF1SelectId(e.target.value)}
                      className="flex-1 min-w-[200px] rounded-xl border border-cafe-border bg-white px-3 py-2 text-xs font-medium"
                    >
                      <option value="">Select another F1 flavour to mix in...</option>
                      {availableF1ToAdd.map((ing) => (
                        <option key={ing.id} value={ing.id}>
                          {ing.name_en} ({ing.name_zh})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!addF1SelectId}
                      onClick={() => {
                        addIngredientToLayer(addF1SelectId, 'f1_flavour', 1);
                        setAddF1SelectId('');
                      }}
                      className="px-4 py-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold disabled:opacity-40"
                    >
                      + Add Flavour to Mix
                    </button>
                  </>
                ) : (
                  <span className="text-xs text-cafe-muted">
                    All currently owned F1 flavours are in this mix. Click{' '}
                    <strong>+ New F1 Product / Flavour</strong> above to add a 3rd or 4th
                    canister flavour!
                  </span>
                )}
              </div>

              {/* Save Current Mix as Custom Named Preset */}
              <div className="rounded-2xl bg-cafe-bg p-3.5 border border-cafe-border flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <Bookmark className="w-4 h-4 text-cafe-latte hidden sm:block shrink-0" />
                <input
                  type="text"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Name this custom F1 ratio (e.g. Morning Mocha Trio)..."
                  className="flex-1 rounded-xl border border-cafe-border bg-white px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={!newPresetName.trim() || f1Rows.length === 0}
                  onClick={() => {
                    saveFlavourPreset(
                      newPresetName,
                      f1Rows.map((r) => ({
                        ingredient_id: r.ingredient_id,
                        quantity: r.quantity,
                        unit: r.unit,
                      }))
                    );
                    setNewPresetName('');
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-cafe-vanilla text-cafe-coffee text-xs font-semibold disabled:opacity-40"
                >
                  Save Preset
                </button>
              </div>
            </div>
          )}

          {/* ==================== STEP 3: SHAKE BASE ==================== */}
          {activeStep === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-cafe-text">
                  Step 3: Shake Base (F3, Water, Plant Milks &amp; Ice)
                </h2>
                <p className="text-xs text-cafe-muted">
                  Coach baseline: {coachBaseline.defaultF3Scoops} scoops F3 ·{' '}
                  {coachBaseline.defaultWaterMl} ml water ·{' '}
                  {coachBaseline.defaultSoyMilkMl} ml unsweetened soy milk
                </p>
              </div>

              <div className="space-y-2.5">
                {rows
                  .filter((r) => r.component_type === 'base')
                  .map((row) => {
                    const ing = ingredientsMap.get(row.ingredient_id);
                    return (
                      <div
                        key={row.uid}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-2xl border border-cafe-border p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-cafe-text">
                            {ing?.name_en ?? row.ingredient_id}
                          </span>
                          <input
                            type="text"
                            value={row.notes}
                            onChange={(e) => updateRowNotes(row.uid, e.target.value)}
                            placeholder="Optional prep note..."
                            className="mt-1 w-full text-xs text-cafe-muted bg-transparent border-b border-dashed border-cafe-border focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={row.quantity}
                            onChange={(e) =>
                              updateRowQty(row.uid, Number(e.target.value))
                            }
                            className="w-20 rounded-xl border border-cafe-border px-2.5 py-1.5 text-right text-sm font-semibold"
                          />
                          <select
                            value={row.unit}
                            onChange={(e) =>
                              updateRowUnit(row.uid, e.target.value as MeasurementUnit)
                            }
                            className="rounded-xl border border-cafe-border px-2 py-1.5 text-xs bg-white"
                          >
                            {(['scoop', 'ml', 'g', 'tbsp', 'tsp'] as MeasurementUnit[]).map(
                              (u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              )
                            )}
                          </select>
                          <button
                            type="button"
                            onClick={() => removeRow(row.uid)}
                            className="p-1.5 text-cafe-muted hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <select
                  value={layerAddId.base}
                  onChange={(e) =>
                    setLayerAddId((p) => ({ ...p, base: e.target.value }))
                  }
                  className="flex-1 rounded-xl border border-cafe-border px-3 py-2 text-xs bg-white"
                >
                  <option value="">+ Add liquid, protein powder, or ice...</option>
                  {state.ingredients
                    .filter((i) =>
                      ['protein_powder', 'dairy_alternative', 'other'].includes(
                        i.category
                      )
                    )
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name_en} ({i.name_zh})
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!layerAddId.base}
                  onClick={() => {
                    addIngredientToLayer(layerAddId.base, 'base');
                    setLayerAddId((p) => ({ ...p, base: '' }));
                  }}
                  className="px-4 py-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold disabled:opacity-40"
                >
                  Add Base Item
                </button>
              </div>
            </div>
          )}

          {/* ==================== STEP 4: CUSTOMISE THE LAYERS ==================== */}
          {activeStep === 4 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-cafe-text">
                    Step 4: Customise the Layers
                  </h2>
                  <p className="text-xs text-cafe-muted">
                    Design the bottom layer, blended flavourings, glass wall swirls, and
                    toppings
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNewIngTargetLayer('flavouring');
                    setShowNewIngModal(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-cafe-vanilla text-cafe-coffee text-xs font-semibold"
                >
                  + Create New Ingredient
                </button>
              </div>

              {(
                [
                  {
                    type: 'bottom_layer' as const,
                    title: '1. Bottom Layer (Jelly, Red Beans, Chia, Fruit Cubes)',
                  },
                  {
                    type: 'flavouring' as const,
                    title: '2. Main Shake Blended Flavourings (Fruits, Powders, Oats)',
                  },
                  {
                    type: 'glass_decoration' as const,
                    title: '3. Interior Glass Wall Swirl / Slice',
                  },
                  {
                    type: 'topping' as const,
                    title: '4. Toppings Crown (Biscuits, Cornflakes, Fresh Dice, Nuts)',
                  },
                ] as const
              ).map((layer) => {
                const layerRows = rows.filter((r) => r.component_type === layer.type);

                return (
                  <div
                    key={layer.type}
                    className="rounded-2xl border border-cafe-border bg-[#FCF9F5] p-4 space-y-3"
                  >
                    <h3 className="text-xs font-bold uppercase tracking-wider text-cafe-coffee">
                      {layer.title}
                    </h3>

                    {layerRows.length === 0 ? (
                      <p className="text-xs text-cafe-muted italic">
                        No ingredients in this layer yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {layerRows.map((row) => {
                          const ing = ingredientsMap.get(row.ingredient_id);
                          return (
                            <div
                              key={row.uid}
                              className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-xl bg-white border border-cafe-border px-3 py-2"
                            >
                              <div className="min-w-0 flex-1">
                                <span className="text-xs font-semibold text-cafe-text block truncate">
                                  {ing?.name_en} {ing?.name_zh ? `· ${ing.name_zh}` : ''}
                                </span>
                                <input
                                  type="text"
                                  value={row.notes}
                                  onChange={(e) => updateRowNotes(row.uid, e.target.value)}
                                  placeholder="Note (e.g. diced 1cm, chilled)..."
                                  className="w-full text-[11px] text-cafe-muted focus:outline-none"
                                />
                              </div>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  value={row.quantity}
                                  onChange={(e) =>
                                    updateRowQty(row.uid, Number(e.target.value))
                                  }
                                  className="w-16 rounded-lg border border-cafe-border px-2 py-1 text-right text-xs font-bold"
                                />
                                <select
                                  value={row.unit}
                                  onChange={(e) =>
                                    updateRowUnit(
                                      row.uid,
                                      e.target.value as MeasurementUnit
                                    )
                                  }
                                  className="rounded-lg border border-cafe-border px-1.5 py-1 text-xs bg-white"
                                >
                                  {(
                                    [
                                      'g',
                                      'ml',
                                      'pc',
                                      'tbsp',
                                      'tsp',
                                      'slice',
                                      'cube',
                                      'biscuit',
                                      'scoop',
                                    ] as MeasurementUnit[]
                                  ).map((u) => (
                                    <option key={u} value={u}>
                                      {u}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => removeRow(row.uid)}
                                  className="p-1 text-cafe-muted hover:text-red-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <select
                        value={layerAddId[layer.type]}
                        onChange={(e) =>
                          setLayerAddId((p) => ({
                            ...p,
                            [layer.type]: e.target.value,
                          }))
                        }
                        className="flex-1 rounded-xl border border-cafe-border bg-white px-3 py-1.5 text-xs"
                      >
                        <option value="">+ Add ingredient to {layer.type.replace('_', ' ')}...</option>
                        {state.ingredients
                          .filter((i) => i.category !== 'f1_product')
                          .map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.name_en} ({i.name_zh})
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        disabled={!layerAddId[layer.type]}
                        onClick={() => {
                          addIngredientToLayer(layerAddId[layer.type], layer.type);
                          setLayerAddId((p) => ({ ...p, [layer.type]: '' }));
                        }}
                        className="px-3 py-1.5 rounded-xl bg-cafe-coffee text-white text-xs font-semibold disabled:opacity-40"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Illustrated Glass Layer Appearance Fine-Tuning */}
              <div className="rounded-2xl border border-cafe-border p-4 space-y-2.5 bg-white">
                <span className="block text-xs font-bold uppercase tracking-wider text-cafe-muted">
                  Illustrated Glass Preview Colour
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={visualSpec.shakeColorHex}
                      onChange={(e) => setCustomShakeHex(e.target.value)}
                      className="w-8 h-8 rounded cursor-pointer"
                    />
                    <span className="text-xs font-medium text-cafe-text">
                      Blended Shake Colour
                    </span>
                    {customShakeHex && (
                      <button
                        type="button"
                        onClick={() => setCustomShakeHex(null)}
                        className="text-[11px] text-cafe-coffee underline"
                      >
                        Reset to Auto
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-cafe-muted">
                    Bottom layers, glass wall swirls, and toppings are illustrated automatically from the ingredients you add above.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ==================== STEP 5: PREPARATION STEPS ==================== */}
          {activeStep === 5 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-cafe-text">
                  Step 5: Preparation Instructions
                </h2>
                <p className="text-xs text-cafe-muted">
                  Add, edit, delete, reorder steps, and set optional countdown timers
                </p>
              </div>

              <div className="space-y-3">
                {steps.map((st, idx) => (
                  <div
                    key={st.uid}
                    className="rounded-2xl border border-cafe-border bg-[#FCF9F5] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-cafe-coffee">
                        Step {idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            setSteps((prev) => {
                              const copy = [...prev];
                              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                              return copy;
                            })
                          }
                          className="p-1 rounded hover:bg-white disabled:opacity-30"
                          title="Move step up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === steps.length - 1}
                          onClick={() =>
                            setSteps((prev) => {
                              const copy = [...prev];
                              [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                              return copy;
                            })
                          }
                          className="p-1 rounded hover:bg-white disabled:opacity-30"
                          title="Move step down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSteps((prev) => prev.filter((s) => s.uid !== st.uid))
                          }
                          className="p-1 text-cafe-muted hover:text-red-600"
                          title="Delete step"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={st.instruction}
                      onChange={(e) =>
                        setSteps((prev) =>
                          prev.map((s) =>
                            s.uid === st.uid
                              ? { ...s, instruction: e.target.value }
                              : s
                          )
                        )
                      }
                      placeholder="Describe this preparation step..."
                      className="w-full rounded-xl border border-cafe-border bg-white p-2.5 text-sm"
                    />

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-cafe-muted">
                        Optional timer (seconds):
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={st.duration_seconds ?? ''}
                        onChange={(e) =>
                          setSteps((prev) =>
                            prev.map((s) =>
                              s.uid === st.uid
                                ? {
                                    ...s,
                                    duration_seconds: e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  }
                                : s
                            )
                          )
                        }
                        placeholder="e.g. 40"
                        className="w-24 rounded-lg border border-cafe-border bg-white px-2.5 py-1 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setSteps((prev) => [
                    ...prev,
                    {
                      uid: `st-${Date.now()}`,
                      instruction: '',
                      duration_seconds: null,
                    },
                  ])
                }
                className="w-full py-2.5 rounded-2xl border border-dashed border-cafe-latte text-xs font-semibold text-cafe-coffee hover:bg-cafe-vanilla/30"
              >
                + Add Preparation Step
              </button>
            </div>
          )}

          {/* ==================== STEP 6: NUTRITION & COSTING ==================== */}
          {activeStep === 6 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-cafe-text">
                  Step 6: Detailed Nutrition &amp; Cost Breakdown
                </h2>
                <p className="text-xs text-cafe-muted">
                  Calculated dynamically from your configured ingredient quantities &amp;
                  MYR prices
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    ['Calories', estimates.calories, 'kcal'],
                    ['Protein', estimates.protein, 'g'],
                    ['Carbs', estimates.carbohydrates, 'g'],
                    ['Fat', estimates.fat, 'g'],
                    ['Fibre', estimates.fibre, 'g'],
                    ['Sugar', estimates.sugar, 'g'],
                    ['Caffeine', estimates.caffeine, 'mg'],
                  ] as const
                ).map(([label, metric, unit]) => (
                  <div
                    key={label}
                    className="rounded-2xl bg-cafe-bg p-3 border border-cafe-border"
                  >
                    <span className="block text-[11px] text-cafe-muted">{label}</span>
                    <span className="block text-base font-bold text-cafe-text mt-0.5">
                      {metric.value !== null ? `~${metric.value} ${unit}` : 'Unknown'}
                    </span>
                    {metric.status !== 'complete' && (
                      <span className="block text-[10px] text-amber-800">
                        {metric.status}
                      </span>
                    )}
                  </div>
                ))}

                <div className="rounded-2xl bg-cafe-vanilla/60 p-3 border border-cafe-latte">
                  <span className="block text-[11px] text-cafe-coffee">
                    Cost / Glass
                  </span>
                  <span className="block text-base font-bold text-cafe-coffee mt-0.5">
                    {formatCurrency(estimates.costPerServing.value)}
                  </span>
                </div>
              </div>

              {estimates.missingNutritionNames.length > 0 && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  Incomplete nutrition metadata for:{' '}
                  <strong>{estimates.missingNutritionNames.join(', ')}</strong>. Missing
                  values are never treated as zero.
                </div>
              )}
            </div>
          )}

          {/* ==================== STEP 7: RECIPE PHOTOGRAPHY ==================== */}
          {activeStep === 7 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-cafe-text">
                  Step 7: Recipe Photography &amp; AI Prompt
                </h2>
                <p className="text-xs text-cafe-muted">
                  Upload actual drink photos, generate AI visual inspiration, or copy the
                  tailored 4:5 café prompt
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-cafe-latte bg-cafe-bg p-4 text-xs font-semibold text-cafe-coffee cursor-pointer hover:bg-cafe-vanilla/40">
                  <Camera className="w-4 h-4" />
                  <span>Upload My Actual Drink Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadBuilderImage(e, 'actual_photo')}
                    className="hidden"
                  />
                </label>

                <label className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-cafe-border bg-white p-4 text-xs font-semibold text-cafe-text cursor-pointer hover:bg-cafe-bg">
                  <ImageIcon className="w-4 h-4" />
                  <span>Upload Reference Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadBuilderImage(e, 'uploaded_reference')}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Structured Prompt Box */}
              <div className="rounded-2xl bg-[#FCF9F5] border border-cafe-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-cafe-coffee">
                    Dynamic 4:5 Café Photography Prompt
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(dynamicPrompt);
                        addToast('Copied AI drink photography prompt!');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-cafe-border px-3 py-1.5 text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Prompt</span>
                    </button>

                    {aiStatus?.configured && (
                      <button
                        type="button"
                        disabled={isGeneratingAi}
                        onClick={() => setConfirmAiOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-cafe-coffee text-white px-3.5 py-1.5 text-xs font-semibold"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>
                          {isGeneratingAi
                            ? 'Generating...'
                            : `Generate AI Photo (~RM ${aiStatus.estimatedCostMyr.toFixed(2)})`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs font-mono text-cafe-text bg-white rounded-xl p-3 border border-cafe-border leading-relaxed">
                  {dynamicPrompt}
                </p>
              </div>

              {/* Saved Image Variations & Cover Selector */}
              {images.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-cafe-text">
                    Saved Image Variations (Select Cover)
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                    {images.map((img) => {
                      const isCover = coverImageId === img.id;
                      return (
                        <div
                          key={img.id}
                          className={`relative rounded-2xl overflow-hidden border-2 aspect-[4/5] ${
                            isCover ? 'border-cafe-coffee' : 'border-cafe-border'
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.image_url}
                            alt="Variation"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-black/60 p-1.5 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => setCoverImageId(img.id)}
                              className="text-[10px] font-semibold text-white"
                            >
                              {isCover ? '★ Cover' : 'Set Cover'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setImages((prev) =>
                                  prev.filter((i) => i.id !== img.id)
                                );
                                if (isCover) setCoverImageId(null);
                              }}
                              className="text-white hover:text-red-300"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== STEP 8: PREVIEW & SAVE ==================== */}
          {activeStep === 8 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-serif text-2xl font-bold text-cafe-text">
                  Step 8: Review &amp; Save Your Creation
                </h2>
                <p className="text-xs text-cafe-muted">
                  Verify your layers, F1 scoop ratios, and save to your Recipe Library
                </p>
              </div>

              <div className="rounded-2xl bg-[#FCF9F5] border border-cafe-border p-4 space-y-2">
                <h3 className="font-serif text-2xl font-bold text-cafe-text">
                  {nameEn || 'Untitled Shake'}{' '}
                  <span className="text-base font-sans text-cafe-latte">{nameZh}</span>
                </h3>
                <p className="text-xs text-cafe-muted">
                  {description || 'No description entered yet.'}
                </p>
                <div className="text-xs text-cafe-coffee font-medium pt-1">
                  {rows.length} total ingredient lines · {steps.length} preparation steps
                  · {prepTime} mins · {difficulty}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => handleSaveRecipe('draft')}
                  className="py-3 rounded-2xl border border-cafe-border bg-white text-sm font-semibold text-cafe-text hover:bg-cafe-bg"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveRecipe('published', false)}
                  className="py-3 rounded-2xl bg-cafe-coffee text-white text-sm font-semibold hover:bg-[#46342A]"
                >
                  Save as Recipe
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveRecipe('published', true)}
                  className="py-3 rounded-2xl bg-[#E9BCC8]/55 border border-[#D99BB0] text-sm font-semibold text-cafe-coffee hover:bg-[#E9BCC8]/80"
                >
                  ♥ Save as Favourite
                </button>
              </div>
            </div>
          )}

          {/* Step Prev / Next Navigation Footer */}
          <div className="pt-4 border-t border-cafe-border flex items-center justify-between">
            <button
              type="button"
              disabled={activeStep === 1}
              onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
              className="px-4 py-2 rounded-xl border border-cafe-border text-xs font-semibold text-cafe-text disabled:opacity-35"
            >
              ← Previous Step
            </button>
            {activeStep < 8 ? (
              <button
                type="button"
                onClick={() => setActiveStep((s) => Math.min(8, s + 1))}
                className="px-5 py-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold"
              >
                Next Step →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSaveRecipe('published')}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Finish &amp; Save Recipe</span>
              </button>
            )}
          </div>
        </div>

        {/* ==================== RIGHT STICKY LIVE PREVIEW COLUMN ==================== */}
        <aside className="lg:col-span-5 lg:sticky lg:top-6 space-y-4">
          <div className="rounded-3xl bg-white border border-cafe-border overflow-hidden shadow-cafe">
            <div className="p-4 border-b border-cafe-border flex items-center justify-between bg-[#FCF9F5]">
              <div>
                <span className="block font-serif text-lg font-bold text-cafe-text">
                  {nameEn || 'Your Custom Café Glass'}
                </span>
                <span className="block text-[11px] text-cafe-muted">
                  Live Illustrated Layer Preview (Distinct from AI photography)
                </span>
              </div>
              <span className="text-xs font-bold text-cafe-coffee bg-cafe-vanilla/70 px-2.5 py-1 rounded-full">
                {formatCurrency(estimates.costPerServing.value)}
              </span>
            </div>

            <div className="max-w-xs mx-auto p-4">
              <IllustratedCafeGlass
                spec={visualSpec}
                recipeIngredients={rows}
                ingredientsMap={ingredientsMap}
                title={nameEn ? `Illustration of ${nameEn}` : 'Illustrated preview of your glass'}
                className="rounded-2xl border border-cafe-border/70"
                showBadge={false}
              />
            </div>

            <div className="p-4 border-t border-cafe-border space-y-3">
              <F1CompositionBar
                entries={f1Rows.map((r) => ({
                  ingredient_id: r.ingredient_id,
                  quantity: r.quantity,
                  unit: r.unit,
                }))}
                ingredientsMap={ingredientsMap}
                defaultTargetScoops={coachBaseline.defaultF1Scoops}
                showTargetWarning
              />

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-cafe-bg p-2 border border-cafe-border/70">
                  <span className="block text-[10px] text-cafe-muted">Est. kcal</span>
                  <span className="text-xs font-bold text-cafe-text">
                    {estimates.calories.value !== null
                      ? `~${estimates.calories.value}`
                      : 'Unknown'}
                  </span>
                </div>
                <div className="rounded-xl bg-cafe-bg p-2 border border-cafe-border/70">
                  <span className="block text-[10px] text-cafe-muted">Est. Protein</span>
                  <span className="text-xs font-bold text-cafe-text">
                    {estimates.protein.value !== null
                      ? `~${estimates.protein.value}g`
                      : 'Unknown'}
                  </span>
                </div>
                <div className="rounded-xl bg-cafe-bg p-2 border border-cafe-border/70">
                  <span className="block text-[10px] text-cafe-muted">Total F1</span>
                  <span className="text-xs font-bold text-cafe-coffee">
                    {formatQuantity(totalF1Scoops)} sc
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Add New F1 Product Modal */}
      <QuickAddF1Modal
        open={showAddF1Modal}
        onClose={() => setShowAddF1Modal(false)}
        onCreated={(newId) => addIngredientToLayer(newId, 'f1_flavour', 1)}
      />

      {/* Quick Create Standard Catalogue Ingredient Modal */}
      {showNewIngModal && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleQuickCreateIngredient}
            className="w-full max-w-md rounded-3xl bg-white border border-cafe-border shadow-cafe-modal p-6 space-y-4 animate-cafe-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-cafe-text">
                Create New Ingredient
              </h3>
              <button
                type="button"
                onClick={() => setShowNewIngModal(false)}
                className="p-1 text-cafe-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">English Name *</label>
                <input
                  type="text"
                  required
                  value={quickIngEn}
                  onChange={(e) => setQuickIngEn(e.target.value)}
                  placeholder="e.g. Fresh Jackfruit"
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Chinese Name</label>
                <input
                  type="text"
                  value={quickIngZh}
                  onChange={(e) => setQuickIngZh(e.target.value)}
                  placeholder="e.g. 菠萝蜜"
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Category</label>
                <select
                  value={quickIngCategory}
                  onChange={(e) =>
                    setQuickIngCategory(e.target.value as IngredientCategory)
                  }
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs bg-white"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Default Unit</label>
                <select
                  value={quickIngUnit}
                  onChange={(e) =>
                    setQuickIngUnit(e.target.value as MeasurementUnit)
                  }
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs bg-white"
                >
                  {(['g', 'ml', 'pc', 'scoop', 'tbsp', 'tsp'] as MeasurementUnit[]).map(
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
                <label className="block text-xs font-medium mb-1">
                  Price in RM (optional)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={quickIngPrice}
                  onChange={(e) => setQuickIngPrice(e.target.value)}
                  placeholder="Leave blank if unknown"
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  For Package Qty ({quickIngUnit})
                </label>
                <input
                  type="number"
                  step="any"
                  value={quickIngPriceQty}
                  onChange={(e) => setQuickIngPriceQty(e.target.value)}
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Calories / 100g (optional)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={quickIngCal}
                  onChange={(e) => setQuickIngCal(e.target.value)}
                  placeholder="Leave blank if unknown"
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Protein / 100g (optional)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={quickIngProt}
                  onChange={(e) => setQuickIngProt(e.target.value)}
                  placeholder="Leave blank if unknown"
                  className="w-full rounded-xl border border-cafe-border px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewIngModal(false)}
                className="px-4 py-2 rounded-xl border border-cafe-border text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-cafe-coffee text-white text-xs font-semibold"
              >
                Save &amp; Add to Layer
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={confirmAiOpen}
        variant="warning"
        title="Generate AI Drink Photograph?"
        description={`Generate a 4:5 café visual inspiration image using ${
          aiStatus?.provider ?? 'configured AI API'
        }? Estimated cost: ~RM ${(aiStatus?.estimatedCostMyr ?? 0.18).toFixed(2)}.`}
        confirmLabel="Generate Image"
        onConfirm={handleGenerateAiInBuilder}
        onCancel={() => setConfirmAiOpen(false)}
      />
    </div>
  );
}

export default function ShakeLabBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-cafe-muted">
          Loading Shake Lab Workspace...
        </div>
      }
    >
      <ShakeLabBuilderWorkspace />
    </Suspense>
  );
}
