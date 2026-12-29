-- ============================================================================
-- My Shake Lab — Production Supabase PostgreSQL Schema & RLS Policies
-- Tagline: A little happiness in every glass.
-- ============================================================================

create extension if not exists "pgcrypto";

-- Automatic updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Shake Lover',
  timezone text not null default 'Asia/Kuala_Lumpur',
  currency text not null default 'MYR',
  language text not null default 'en' check (language in ('en', 'zh')),
  preferences jsonb not null default '{
    "coachFormula": {
      "defaultF1Scoops": 3,
      "defaultF3Scoops": 2,
      "defaultWaterMl": 375,
      "defaultSoyMilkMl": 20
    },
    "measurementSystem": "metric",
    "theme": "cafe_warm",
    "aiImageStyleNotes": ""
  }'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- 2. INGREDIENTS
create table if not exists public.ingredients (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  name_en text not null,
  name_zh text not null default '',
  category text not null check (category in (
    'f1_product', 'protein_powder', 'fruit', 'vegetable',
    'dairy_alternative', 'grain', 'nut_seed', 'flavouring_powder',
    'jelly_bottom', 'spread', 'topping', 'other'
  )),
  brand text,
  flavour text,
  accent_color text,
  default_unit text not null default 'g',
  grams_per_scoop numeric(10, 3),
  reference_price_myr numeric(10, 2),
  reference_price_quantity numeric(10, 3),
  reference_price_unit text,
  nutrition_reference_quantity numeric(10, 3),
  nutrition_reference_unit text,
  calories numeric(10, 2),
  protein numeric(10, 2),
  carbohydrates numeric(10, 2),
  fat numeric(10, 2),
  fibre numeric(10, 2),
  sugar numeric(10, 2),
  caffeine numeric(10, 2),
  image_url text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_ingredients_user_category on public.ingredients(user_id, category);

-- 3. RECIPES
create table if not exists public.recipes (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  name_en text not null,
  name_zh text not null default '',
  description text not null default '',
  flavour_profile text not null default '',
  category text not null default 'Signature',
  preparation_time integer not null default 5 check (preparation_time >= 0),
  difficulty text not null default 'Easy' check (difficulty in ('Easy', 'Moderate', 'Artisan')),
  servings numeric(6, 2) not null default 1 check (servings > 0),
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  is_creative_suggestion boolean not null default false,
  cover_image_id text,
  parent_recipe_id text references public.recipes(id) on delete set null,
  personal_notes jsonb not null default '{
    "tasting_notes": "",
    "preparation_tips": "",
    "substitutions": "",
    "texture_adjustments": "",
    "variations": "",
    "improve_next_time": ""
  }'::jsonb,
  visual_spec jsonb not null default '{"shakeColorHex": "#F4E8D4"}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  archived_at timestamptz
);

create index if not exists idx_recipes_user_status on public.recipes(user_id, status);

create trigger trg_recipes_updated_at
before update on public.recipes
for each row execute function public.set_updated_at();

-- 4. RECIPE INGREDIENTS (Supports unlimited multiple f1_flavour rows)
create table if not exists public.recipe_ingredients (
  id text primary key default gen_random_uuid()::text,
  recipe_id text not null references public.recipes(id) on delete cascade,
  ingredient_id text not null references public.ingredients(id) on delete restrict,
  component_type text not null check (component_type in (
    'f1_flavour', 'base', 'flavouring', 'bottom_layer', 'glass_decoration', 'topping'
  )),
  quantity numeric(10, 3) not null check (quantity >= 0),
  unit text not null,
  sort_order integer not null default 0,
  notes text
);

create index if not exists idx_recipe_ingredients_recipe on public.recipe_ingredients(recipe_id, component_type);

-- 5. RECIPE STEPS
create table if not exists public.recipe_steps (
  id text primary key default gen_random_uuid()::text,
  recipe_id text not null references public.recipes(id) on delete cascade,
  step_number integer not null check (step_number >= 1),
  instruction text not null,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  image_url text
);

create index if not exists idx_recipe_steps_recipe on public.recipe_steps(recipe_id, step_number);

-- 6. RECIPE IMAGES
create table if not exists public.recipe_images (
  id text primary key default gen_random_uuid()::text,
  recipe_id text not null references public.recipes(id) on delete cascade,
  image_url text not null,
  image_type text not null check (image_type in ('actual_photo', 'ai_generated', 'uploaded_reference')),
  generation_prompt text,
  caption text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_recipe_images_recipe on public.recipe_images(recipe_id);

-- 7. FAVOURITES
create table if not exists public.favourites (
  user_id uuid not null references auth.users(id) on delete cascade,
  recipe_id text not null references public.recipes(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, recipe_id)
);

-- 8. TAGS & RECIPE_TAGS
create table if not exists public.tags (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  unique (user_id, name)
);

create table if not exists public.recipe_tags (
  recipe_id text not null references public.recipes(id) on delete cascade,
  tag_id text not null references public.tags(id) on delete cascade,
  primary key (recipe_id, tag_id)
);

-- 9. FLAVOUR PRESETS & PRESET INGREDIENTS
create table if not exists public.flavour_presets (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  is_system boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.flavour_preset_ingredients (
  preset_id text not null references public.flavour_presets(id) on delete cascade,
  ingredient_id text not null references public.ingredients(id) on delete cascade,
  quantity numeric(10, 3) not null check (quantity > 0),
  unit text not null default 'scoop',
  primary key (preset_id, ingredient_id)
);

-- 10. JOURNAL ENTRIES (Preserves historical recipe_snapshot even if recipe is archived/deleted)
create table if not exists public.journal_entries (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  recipe_id text references public.recipes(id) on delete set null,
  recipe_snapshot jsonb not null,
  servings numeric(6, 2) not null default 1 check (servings > 0),
  prepared_at timestamptz,
  consumed_at timestamptz,
  overall_rating smallint check (overall_rating is null or (overall_rating between 1 and 5)),
  taste_rating smallint check (taste_rating is null or (taste_rating between 1 and 5)),
  sweetness_rating smallint check (sweetness_rating is null or (sweetness_rating between 1 and 5)),
  creaminess_rating smallint check (creaminess_rating is null or (creaminess_rating between 1 and 5)),
  texture_rating smallint check (texture_rating is null or (texture_rating between 1 and 5)),
  appearance_rating smallint check (appearance_rating is null or (appearance_rating between 1 and 5)),
  satisfaction_rating smallint check (satisfaction_rating is null or (satisfaction_rating between 1 and 5)),
  feedback_tags text[] not null default '{}',
  modifications_notes text not null default '',
  notes text not null default '',
  actual_cost numeric(10, 2),
  photo_url text,
  inventory_deducted boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_journal_user_dates on public.journal_entries(user_id, prepared_at desc, consumed_at desc);
create index if not exists idx_journal_recipe on public.journal_entries(recipe_id);

create trigger trg_journal_entries_updated_at
before update on public.journal_entries
for each row execute function public.set_updated_at();

-- 11. JOURNAL INGREDIENTS
create table if not exists public.journal_ingredients (
  id text primary key default gen_random_uuid()::text,
  journal_entry_id text not null references public.journal_entries(id) on delete cascade,
  ingredient_id text references public.ingredients(id) on delete set null,
  ingredient_snapshot jsonb not null,
  actual_quantity numeric(10, 3) not null check (actual_quantity >= 0),
  unit text not null
);

create index if not exists idx_journal_ingredients_entry on public.journal_ingredients(journal_entry_id);

-- 12. PANTRY BATCHES (Database constraint enforces non-negative stock)
create table if not exists public.pantry_batches (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  ingredient_id text not null references public.ingredients(id) on delete cascade,
  batch_label text,
  purchase_date date not null default current_date,
  expiry_date date,
  original_quantity numeric(12, 3) not null check (original_quantity >= 0),
  remaining_quantity numeric(12, 3) not null check (remaining_quantity >= 0),
  unit text not null,
  purchase_price numeric(10, 2),
  low_stock_threshold numeric(12, 3) not null default 0,
  product_photo_url text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_pantry_batches_user_ing on public.pantry_batches(user_id, ingredient_id, expiry_date);

-- 13. INVENTORY TRANSACTIONS
create table if not exists public.inventory_transactions (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  pantry_batch_id text not null references public.pantry_batches(id) on delete cascade,
  journal_entry_id text references public.journal_entries(id) on delete set null,
  transaction_type text not null check (transaction_type in (
    'purchase', 'usage', 'adjustment', 'discarded', 'reversal'
  )),
  quantity numeric(12, 3) not null,
  unit text not null,
  created_at timestamptz not null default timezone('utc', now()),
  notes text
);

create index if not exists idx_inventory_tx_journal on public.inventory_transactions(journal_entry_id);
create index if not exists idx_inventory_tx_batch on public.inventory_transactions(pantry_batch_id);

-- 14. MEAL PLANS
create table if not exists public.meal_plans (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  recipe_id text not null references public.recipes(id) on delete cascade,
  planned_date date not null,
  servings numeric(6, 2) not null default 1 check (servings > 0),
  status text not null default 'planned' check (status in ('planned', 'completed', 'skipped')),
  journal_entry_id text references public.journal_entries(id) on delete set null,
  notes text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_meal_plans_user_date on public.meal_plans(user_id, planned_date);

-- 15. SHOPPING ITEMS
create table if not exists public.shopping_items (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users(id) on delete cascade,
  ingredient_id text references public.ingredients(id) on delete set null,
  custom_name text,
  category text not null default 'other',
  required_quantity numeric(12, 3) not null default 1,
  available_quantity numeric(12, 3) not null default 0,
  quantity numeric(12, 3) not null check (quantity >= 0),
  unit text not null default 'pc',
  estimated_cost numeric(10, 2),
  purchased boolean not null default false,
  moved_to_pantry boolean not null default false,
  source text not null default 'manual',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_shopping_items_user on public.shopping_items(user_id, purchased);

-- ============================================================================
-- DERIVED RECIPE STATISTICS VIEW (Computed strictly from journal_entries)
-- ============================================================================
create or replace view public.recipe_statistics_view
with (security_invoker = true) as
select
  r.id as recipe_id,
  r.user_id,
  count(je.id) filter (where je.prepared_at is not null)::integer as times_made,
  count(je.id) filter (where je.consumed_at is not null)::integer as times_consumed,
  min(je.prepared_at) as first_made_at,
  max(je.prepared_at) as last_made_at,
  max(je.consumed_at) as last_consumed_at,
  round(avg(je.overall_rating)::numeric, 1) as average_rating,
  count(je.overall_rating)::integer as rating_count,
  round(avg(je.actual_cost)::numeric, 2) as average_actual_cost
from public.recipes r
left join public.journal_entries je
  on je.recipe_id = r.id and je.user_id = r.user_id
group by r.id, r.user_id;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — Private Per-User Isolation
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.ingredients enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps enable row level security;
alter table public.recipe_images enable row level security;
alter table public.favourites enable row level security;
alter table public.tags enable row level security;
alter table public.recipe_tags enable row level security;
alter table public.flavour_presets enable row level security;
alter table public.flavour_preset_ingredients enable row level security;
alter table public.journal_entries enable row level security;
alter table public.journal_ingredients enable row level security;
alter table public.pantry_batches enable row level security;
alter table public.inventory_transactions enable row level security;
alter table public.meal_plans enable row level security;
alter table public.shopping_items enable row level security;

create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users manage own ingredients" on public.ingredients
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own recipes" on public.recipes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own recipe_ingredients" on public.recipe_ingredients
  for all using (
    exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())
  );

create policy "Users manage own recipe_steps" on public.recipe_steps
  for all using (
    exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())
  );

create policy "Users manage own recipe_images" on public.recipe_images
  for all using (
    exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())
  );

create policy "Users manage own favourites" on public.favourites
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own tags" on public.tags
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own recipe_tags" on public.recipe_tags
  for all using (
    exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())
  );

create policy "Users manage own flavour_presets" on public.flavour_presets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own flavour_preset_ingredients" on public.flavour_preset_ingredients
  for all using (
    exists (select 1 from public.flavour_presets fp where fp.id = preset_id and fp.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.flavour_presets fp where fp.id = preset_id and fp.user_id = auth.uid())
  );

create policy "Users manage own journal_entries" on public.journal_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own journal_ingredients" on public.journal_ingredients
  for all using (
    exists (select 1 from public.journal_entries je where je.id = journal_entry_id and je.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.journal_entries je where je.id = journal_entry_id and je.user_id = auth.uid())
  );

create policy "Users manage own pantry_batches" on public.pantry_batches
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own inventory_transactions" on public.inventory_transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own meal_plans" on public.meal_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own shopping_items" on public.shopping_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- SUPABASE STORAGE BUCKET (Private per-user shake photography)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('shake-photos', 'shake-photos', false)
on conflict (id) do nothing;

create policy "Users upload own shake photos"
on storage.objects for insert
to authenticated
with check (bucket_id = 'shake-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users view own shake photos"
on storage.objects for select
to authenticated
using (bucket_id = 'shake-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users delete own shake photos"
on storage.objects for delete
to authenticated
using (bucket_id = 'shake-photos' and (storage.foldername(name))[1] = auth.uid()::text);
