export type LanguageCode = 'en' | 'zh';

export type IngredientCategory =
  | 'f1_product'
  | 'protein_powder'
  | 'fruit'
  | 'vegetable'
  | 'dairy_alternative'
  | 'grain'
  | 'nut_seed'
  | 'flavouring_powder'
  | 'jelly_bottom'
  | 'spread'
  | 'topping'
  | 'other';

export type MeasurementUnit =
  | 'scoop'
  | 'g'
  | 'kg'
  | 'ml'
  | 'L'
  | 'tbsp'
  | 'tsp'
  | 'pc'
  | 'slice'
  | 'cube'
  | 'biscuit'
  | 'leaf'
  | 'pinch';

export type RecipeComponentType =
  | 'f1_flavour'
  | 'base'
  | 'flavouring'
  | 'bottom_layer'
  | 'glass_decoration'
  | 'topping';

export type DifficultyLevel = 'Easy' | 'Moderate' | 'Artisan';

export type RecipeStatus = 'draft' | 'published' | 'archived';

export type RecipeImageType = 'actual_photo' | 'ai_generated' | 'uploaded_reference';

export type TransactionType = 'purchase' | 'usage' | 'adjustment' | 'discarded' | 'reversal';

export type MealPlanStatus = 'planned' | 'completed' | 'skipped';

export interface CoachFormulaSettings {
  defaultF1Scoops: number; // default 3
  defaultF3Scoops: number; // default 2
  defaultWaterMl: number; // default 375 (350-400 ml)
  defaultSoyMilkMl: number; // default 20
}

export interface UserPreferences {
  coachFormula: CoachFormulaSettings;
  measurementSystem: 'metric';
  theme: 'cafe_warm' | 'cream_minimal';
  aiImageStyleNotes: string;
}

export interface UserProfile {
  id: string;
  display_name: string;
  timezone: string; // default 'Asia/Kuala_Lumpur'
  currency: string; // default 'MYR'
  language: LanguageCode;
  preferences: UserPreferences;
  created_at: string;
  updated_at: string;
}

export interface Ingredient {
  id: string;
  user_id: string;
  name_en: string;
  name_zh: string;
  category: IngredientCategory;
  brand: string | null;
  flavour: string | null;
  accent_color: string | null; // Hex colour for F1 / visual layers
  default_unit: MeasurementUnit;
  grams_per_scoop: number | null; // Configurable per canister label
  reference_price_myr: number | null; // Optional fallback price per reference_price_quantity
  reference_price_quantity: number | null;
  reference_price_unit: MeasurementUnit | null;
  nutrition_reference_quantity: number | null; // e.g., 100
  nutrition_reference_unit: MeasurementUnit | null; // e.g., 'g' or 'ml' or 'scoop'
  calories: number | null;
  protein: number | null;
  carbohydrates: number | null;
  fat: number | null;
  fibre: number | null;
  sugar: number | null;
  caffeine: number | null;
  image_url: string | null;
  notes: string | null;
  is_hidden?: boolean;
}

export interface GlassVisualSpec {
  shakeColorHex: string;
  shakeSecondaryHex?: string;
  bottomLayerColorHex?: string;
  bottomLayerTexture?: 'jelly' | 'beans' | 'chia' | 'fruit_cubes' | 'pudding' | 'oats' | 'none';
  swirlColorHex?: string;
  swirlStyle?: 'yogurt_marble' | 'caramel_ring' | 'cocoa_drip' | 'berry_swirl' | 'fruit_slice' | 'none';
  sliceColorHex?: string;
  toppingTokens?: Array<
    | 'biscoff'
    | 'banana'
    | 'mango'
    | 'tangyuan'
    | 'corn'
    | 'cocoa_dust'
    | 'ladyfinger'
    | 'berries'
    | 'nuts'
    | 'cornflakes'
    | 'cendol'
    | 'pretzel'
    | 'dragonfruit'
    | 'oreo'
    | 'sesame'
    | 'mint'
    | 'cinnamon_stick'
    | 'apple'
    | 'wafer'
  >;
}

export interface RecipePersonalNotes {
  tasting_notes: string;
  preparation_tips: string;
  substitutions: string;
  texture_adjustments: string;
  variations: string;
  improve_next_time: string;
}

export interface Recipe {
  id: string;
  user_id: string;
  name_en: string;
  name_zh: string;
  description: string;
  flavour_profile: string;
  category: string;
  preparation_time: number; // minutes
  difficulty: DifficultyLevel;
  servings: number;
  status: RecipeStatus;
  is_creative_suggestion: boolean; // True for initial 40 untested creative recipes
  cover_image_id: string | null;
  parent_recipe_id: string | null;
  personal_notes: RecipePersonalNotes;
  visual_spec: GlassVisualSpec;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface RecipeIngredient {
  id: string;
  recipe_id: string;
  ingredient_id: string;
  component_type: RecipeComponentType;
  quantity: number;
  unit: MeasurementUnit;
  sort_order: number;
  notes: string | null;
}

export interface RecipeStep {
  id: string;
  recipe_id: string;
  step_number: number;
  instruction: string;
  duration_seconds: number | null;
  image_url: string | null;
}

export interface RecipeImage {
  id: string;
  recipe_id: string;
  image_url: string; // Data URL (IndexedDB) or Supabase Storage URL
  image_type: RecipeImageType;
  generation_prompt: string | null;
  caption: string | null;
  created_at: string;
}

export interface Favourite {
  user_id: string;
  recipe_id: string;
  created_at: string;
}

export interface Tag {
  id: string;
  user_id: string;
  name: string;
}

export interface RecipeTag {
  recipe_id: string;
  tag_id: string;
}

export interface FlavourPreset {
  id: string;
  user_id: string;
  name: string;
  is_system?: boolean;
  created_at: string;
}

export interface FlavourPresetIngredient {
  preset_id: string;
  ingredient_id: string;
  quantity: number;
  unit: MeasurementUnit;
}

export type FeedbackTag =
  | 'Perfect'
  | 'Too sweet'
  | 'Not sweet enough'
  | 'Too thick'
  | 'Too watery'
  | 'Too bitter'
  | 'Too strong'
  | 'Too mild'
  | 'Would make again'
  | 'Needs improvement';

export interface RecipeSnapshot {
  recipe_id: string | null;
  name_en: string;
  name_zh: string;
  category: string;
  flavour_profile: string;
  base_servings: number;
  f1_summary: Array<{
    ingredient_id: string;
    name_en: string;
    name_zh: string;
    quantity: number;
    unit: MeasurementUnit;
    accent_color: string | null;
  }>;
  visual_spec?: GlassVisualSpec;
}

export interface IngredientSnapshot {
  name_en: string;
  name_zh: string;
  category: IngredientCategory;
  component_type: RecipeComponentType;
  grams_per_scoop: number | null;
  accent_color: string | null;
  unit_cost_myr: number | null; // Resolved cost for this line at time of log
  calories_est: number | null;
  protein_est: number | null;
  carbs_est: number | null;
  fat_est: number | null;
  fibre_est: number | null;
  sugar_est: number | null;
  caffeine_est: number | null;
}

export interface JournalEntry {
  id: string;
  user_id: string;
  recipe_id: string | null;
  recipe_snapshot: RecipeSnapshot;
  servings: number;
  prepared_at: string | null; // ISO timestamp when made
  consumed_at: string | null; // ISO timestamp when consumed (separate from prepared!)
  overall_rating: number | null; // 1-5
  taste_rating: number | null; // 1-5
  sweetness_rating: number | null; // 1-5
  creaminess_rating: number | null; // 1-5
  texture_rating: number | null; // 1-5
  appearance_rating: number | null; // 1-5
  satisfaction_rating: number | null; // 1-5
  feedback_tags: FeedbackTag[];
  modifications_notes: string;
  notes: string;
  actual_cost: number | null;
  photo_url: string | null;
  inventory_deducted: boolean;
  created_at: string;
  updated_at: string;
}

export interface JournalIngredient {
  id: string;
  journal_entry_id: string;
  ingredient_id: string | null;
  ingredient_snapshot: IngredientSnapshot;
  actual_quantity: number;
  unit: MeasurementUnit;
}

export interface PantryBatch {
  id: string;
  user_id: string;
  ingredient_id: string;
  batch_label: string | null;
  purchase_date: string; // YYYY-MM-DD
  expiry_date: string | null; // YYYY-MM-DD
  original_quantity: number;
  remaining_quantity: number;
  unit: MeasurementUnit;
  purchase_price: number | null; // Total batch price in MYR
  low_stock_threshold: number;
  product_photo_url: string | null;
  notes: string | null;
}

export interface InventoryTransaction {
  id: string;
  user_id: string;
  pantry_batch_id: string;
  journal_entry_id: string | null;
  transaction_type: TransactionType;
  quantity: number; // Signed or positive magnitude with type
  unit: MeasurementUnit;
  created_at: string;
  notes: string | null;
}

export interface MealPlanItem {
  id: string;
  user_id: string;
  recipe_id: string;
  planned_date: string; // YYYY-MM-DD
  servings: number;
  status: MealPlanStatus;
  journal_entry_id: string | null;
  notes: string | null;
}

export type ShoppingSource = 'recipe' | 'meal_plan' | 'low_stock' | 'missing' | 'manual';

export interface ShoppingItem {
  id: string;
  user_id: string;
  ingredient_id: string | null;
  custom_name: string | null;
  category: IngredientCategory;
  required_quantity: number;
  available_quantity: number;
  quantity: number; // Quantity to purchase
  unit: MeasurementUnit;
  estimated_cost: number | null;
  purchased: boolean;
  moved_to_pantry: boolean;
  source: ShoppingSource;
  created_at: string;
}

export interface DerivedRecipeStats {
  recipe_id: string;
  times_made: number;
  times_consumed: number;
  first_made_at: string | null;
  last_made_at: string | null;
  last_consumed_at: string | null;
  average_rating: number | null;
  rating_count: number;
  average_actual_cost: number | null;
}

export interface ShakeLabDatabaseState {
  schema_version: number;
  profile: UserProfile;
  ingredients: Ingredient[];
  recipes: Recipe[];
  recipe_ingredients: RecipeIngredient[];
  recipe_steps: RecipeStep[];
  recipe_images: RecipeImage[];
  favourites: Favourite[];
  tags: Tag[];
  recipe_tags: RecipeTag[];
  flavour_presets: FlavourPreset[];
  flavour_preset_ingredients: FlavourPresetIngredient[];
  journal_entries: JournalEntry[];
  journal_ingredients: JournalIngredient[];
  pantry_batches: PantryBatch[];
  inventory_transactions: InventoryTransaction[];
  meal_plans: MealPlanItem[];
  shopping_items: ShoppingItem[];
}
