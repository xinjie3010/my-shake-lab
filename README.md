# My Shake Lab — Personal Nutrition Café & Recipe Management Web App

> *A little happiness in every glass.*

**My Shake Lab** is a mobile-first, production-ready personal digital nutrition café, dynamic Formula 1 creative recipe library, breakfast journal, multi-batch FIFO pantry inventory manager, weekly/monthly meal planner, smart shopping list, and personal habits analytics web application.

---

## 1. Key Implemented Features

### Dynamic Formula 1 Flavour Combinations
- **Unlimited Multi-Flavour Mixing**: Combine 1, 2, 3, or more Formula 1 flavours in `0.5`-scoop (or custom decimal) increments (`3 Vanilla`, `3 Café Latte`, `2 Vanilla + 1 Café Latte`, `1.5 + 1.5`, or 3+ flavours).
- **Zero Hardcoded Flavour Limits**: Add new Formula 1 canisters and flavours directly through the UI (`Shake Lab`, `Pantry`, or `Settings`) with custom accent colours, scoop weights, nutrition, and MYR canister prices.
- **Segmented Composition Bar & Presets**: Visual percentage breakdown bar, built-in presets (`Pure Vanilla`, `Pure Café Latte`, `Vanilla Latte`, `Rich Latte`, `Balanced Latte`), and custom user-named presets.
- **Responsible Baseline Handling**: Pre-configured around your coach's baseline (`3 scoops F1 + 2 scoops F3 + 350–400 ml water + optional 20 ml unsweetened soy milk`) with configurable scoop weights and a gentle, non-blocking notice when total F1 scoops differ—never represented as medical advice.

### Boutique Café Recipe System & 40 Initial Bilingual Recipes
- **40 Malaysian Supermarket-Friendly Seed Recipes**:
  - 15 Pure Vanilla (`Mango Coconut 芒果椰香`, `Pandan Cendol 班兰煎蕊`, `Golden Harvest 金玉满堂`, `Dragon Fruit 火龙果`, `Apple Cinnamon Pie 苹果肉桂派`, etc.)
  - 10 Pure Café Latte (`Classic Tiramisu 经典提拉米苏`, `Biscoff Banana 焦糖香蕉`, `Dark Chocolate Mocha 黑巧摩卡`, `Coconut Latte 生椰拿铁`, etc.)
  - 15 Mixed F1 Ratio Recipes (`Vanilla Tiramisu 香草提拉米苏`, `Coffee Jelly Cream 咖啡冻奶昔`, `Brown Sugar Soy Latte 黑糖豆乳拿铁`, `Biscoff Cheesecake Latte 焦糖饼干芝士拿铁`, etc.)
- **Zero Fabricated History**: All 40 seed recipes start with `0` times made, `0` times consumed, and no fake ratings, clearly badged as creative untested recipe suggestions.
- **5-Layer Recipe Detail Page**: Organised into `A. Shake Base`, `B. Flavouring Ingredients`, `C. Bottom Layer`, `D. Glass Wall Decoration`, and `E. Toppings`, complete with interactive prep checkboxes, serving-size multiplier, countdown step timers, and personal barista tasting notes.
- **8-Step Shake Lab Builder**: Full interactive creation & editing workspace with live illustrated footed café glass preview, step reordering, nutrition/MYR costing, and draft/publish/favourite support.

### Drink Photography & Honest Visual Provenance
- **Bespoke Illustrated Café Footed Glass Renderer**: Dynamically renders each recipe's bottom layer (red beans, konjac/coffee jelly, chia pudding, diced fruit), interior glass swirls/orange slices, blended shake hue, and toppings on a wooden coaster—explicitly badged `Illustrated Preview`.
- **Dynamic 4:5 Café Prompt Generator**: Builds structured photorealistic prompts from actual recipe ingredients and quantities with 1-click Copy.
- **Provider-Independent Server-Side AI Image Integration**: `/api/generate-image` supports Google Gemini Nano Banana (`GEMINI_API_KEY`) or OpenAI Images (`OPENAI_API_KEY`) strictly server-side with pre-confirmation cost notices, distinct `AI Visual Inspiration` vs `My Actual Drink Photo` badges, and client-side compressed photo uploads.

### Breakfast Journal, Pantry, Meal Planner, Shopping List & Analytics
- **Breakfast Journal**: Separate `Prepared` vs `Consumed` tracking (`Asia/Kuala_Lumpur` default), backdated entries, 6 tasting ratings, 10 feedback tags, immutable historical recipe & ingredient snapshots, "Save Modification as Recipe Variation", and 5 views (`Timeline`, `Calendar`, `Weekly`, `Monthly`, `History Table`).
- **Multi-Batch FIFO Pantry**: 12 categories, multiple batches per ingredient with distinct prices & expiry dates, idempotent single journal deductions, automatic stock reversal on journal edit/delete, non-negative stock enforcement, scoop-weight validation prompt, low-stock & expiry alerts, and "Ready Now / Missing Only 1 Ingredient" smart recipe matcher.
- **Meal Planner & Shopping List**: Weekly (drag-and-drop) & Monthly views, 7-day smart menu generator, unit-compatible ingredient merging (`ml`/`L`, `g`/`kg`, `scoop`/`g`), pantry stock subtraction, and explicit "Move Purchased to Pantry" restock confirmation.
- **Analytics, Portability & PWA**: Recharts consumption, F1 scoop breakdown, actual purchases vs estimated shake costs, honest missing-nutrition handling (`Incomplete` / `Unknown`, never `0`), JSON/CSV export, Zod-validated duplicate-safe import, and installable PWA manifest + service worker.

---

## 2. Local Setup Instructions

### Prerequisites
- Node.js `20+` (tested on Node `24.x`)
- `npm`

### Install & Run
```bash
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

Out of the box (without `.env.local`), the app runs in clearly identified **Local Café Mode**, persisting all recipes, high-resolution uploaded drink photographs, journal snapshots, pantry batches, meal plans, and shopping lists in your browser's **IndexedDB**.

---

## 3. Supabase Cloud Configuration (Optional Cross-Device Sync & Auth)

1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard and run the complete migration script:
   - `supabase/migrations/0001_my_shake_lab_schema.sql`
   *(Creates all 17 normalized tables, constraints, non-negative stock checks, `recipe_statistics_view`, Row Level Security policies isolating data per `auth.uid()`, and private `shake-photos` storage policies.)*
3. Copy `.env.example` to `.env.local` and add your project credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   ```
4. Restart `npm run dev`, visit `/auth` (or click the storage pill in the sidebar), create/sign in to your account, and click **Push Local Café Records to Supabase** to migrate your local recipes and logs into your private cloud database.

---

## 4. AI Drink Photography Configuration (Optional)

To enable direct in-app AI image generation alongside the built-in **Copy Image Prompt** and **Upload Photo** tools, add **one** of the following server-only keys to `.env.local`:

```env
# Option A: Google Gemini API (Nano Banana 2.1)
AI_IMAGE_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key

# Option B: OpenAI Images API (DALL-E 3)
AI_IMAGE_PROVIDER=openai
OPENAI_API_KEY=your_openai_api_key

# Displayed in the confirmation dialog before generating
AI_IMAGE_ESTIMATED_COST_MYR=0.18
```

API keys are read exclusively inside `src/app/api/generate-image/route.ts` on the server and are never exposed to client bundles.

---

## 5. Testing & Production Build

```bash
# 1. Strict TypeScript check
npm run typecheck

# 2. Automated acceptance & calculation test suite (Vitest)
npm test

# 3. Production Next.js build
npm run build
npm start
```

---

## 6. Deployment (Vercel)

1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the project into [Vercel](https://vercel.com) (Framework Preset: **Next.js**).
3. Add your optional environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY` or `OPENAI_API_KEY`) in **Project Settings → Environment Variables**.
4. Click **Deploy**. PWA installability (`manifest.webmanifest` + `sw.js`) works automatically over Vercel's HTTPS domain on iOS Safari ("Add to Home Screen"), Android Chrome, and Desktop Chrome/Edge.

---

## 7. Known Limitations & Remaining Optional Enhancements

- **Local Mode Photo Size**: Uploaded photos in Local Mode are compressed client-side to crisp 1200px JPEGs and stored in IndexedDB so browser `localStorage` 5MB quotas are avoided; when migrating hundreds of high-resolution photos to Supabase, uploading directly while signed into Supabase is recommended.
- **Homemade Extract Nutrition**: Certain artisanal ingredients without standardized home concentration (such as fresh homemade pandan leaf extract in Recipe #5) intentionally leave calorie metadata unconfigured (`null`) so the app demonstrates transparent `Incomplete` nutrition labeling rather than inventing numbers. You can enter custom values anytime in **Pantry → All Ingredients & Nutrition**.
- **Drag-and-Drop on Touch Screens**: HTML5 drag-and-drop works on desktop pointers in the Weekly Meal Planner; on mobile touch devices, use the `+` date button or delete/re-add to reschedule.
