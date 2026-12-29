import { formatQuantity } from './math';
import { Ingredient, Recipe, RecipeIngredient } from './types';

const HEX_COLOUR_NAMES: Array<{ hex: string; label: string }> = [
  { hex: '#F4E8D4', label: 'warm vanilla cream' },
  { hex: '#F5D68A', label: 'sunny golden mango-yellow' },
  { hex: '#E9BCC8', label: 'soft pastel strawberry-pink' },
  { hex: '#D84B7E', label: 'vibrant magenta dragon-fruit pink' },
  { hex: '#B9C7A5', label: 'pastel ceremonial matcha-green' },
  { hex: '#8FBC8F', label: 'creamy pandan-avocado green' },
  { hex: '#D7C8E8', label: 'velvety pastel taro-blueberry lavender' },
  { hex: '#9E7BB5', label: 'rich purple sweet-potato lavender' },
  { hex: '#B99A80', label: 'creamy café-latte tan' },
  { hex: '#8C684F', label: 'rich mocha coffee-brown' },
  { hex: '#594437', label: 'deep dark-chocolate espresso brown' },
  { hex: '#5E5A57', label: 'roasted black-sesame charcoal cream' },
  { hex: '#E6B87D', label: 'warm caramel-biscuit amber' },
  { hex: '#F2B880', label: 'soft peach-apricot cream' },
];

function describeHexColour(hex?: string | null): string {
  if (!hex) return 'creamy pastel vanilla-latte';
  const clean = hex.trim().toUpperCase();
  const exact = HEX_COLOUR_NAMES.find((c) => c.hex.toUpperCase() === clean);
  if (exact) return exact.label;

  // Approximate RGB distance fallback
  const parseRgb = (h: string) => {
    const raw = h.replace('#', '');
    if (raw.length !== 6) return [244, 232, 212];
    return [
      parseInt(raw.slice(0, 2), 16),
      parseInt(raw.slice(2, 4), 16),
      parseInt(raw.slice(4, 6), 16),
    ];
  };

  const [r, g, b] = parseRgb(clean);
  let best = HEX_COLOUR_NAMES[0];
  let bestDist = Infinity;
  for (const item of HEX_COLOUR_NAMES) {
    const [ir, ig, ib] = parseRgb(item.hex);
    const dist = (r - ir) ** 2 + (g - ig) ** 2 + (b - ib) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = item;
    }
  }
  return best.label;
}

/**
 * Dynamically generates a photorealistic 4:5 boutique café beverage photography prompt
 * strictly reflecting the recipe's actual F1 flavours, shake colour, bottom layer,
 * glass wall swirls/slices, and toppings (Section 10).
 */
export function buildDrinkPhotographyPrompt(
  recipe: Pick<Recipe, 'name_en' | 'name_zh' | 'flavour_profile' | 'visual_spec'>,
  recipeIngredients: RecipeIngredient[],
  ingredientsMap: Map<string, Ingredient>
): string {
  const formatLine = (ri: RecipeIngredient) => {
    const ing = ingredientsMap.get(ri.ingredient_id);
    const name = ing ? ing.name_en.replace(/^Herbalife Formula 1\s*/i, '').trim() : 'ingredient';
    return `${formatQuantity(ri.quantity)} ${ri.unit} ${name.toLowerCase()}`;
  };

  const f1Rows = recipeIngredients.filter((r) => r.component_type === 'f1_flavour');
  const flavourings = recipeIngredients.filter((r) => r.component_type === 'flavouring');
  const bottomLayers = recipeIngredients.filter((r) => r.component_type === 'bottom_layer');
  const decorations = recipeIngredients.filter((r) => r.component_type === 'glass_decoration');
  const toppings = recipeIngredients.filter((r) => r.component_type === 'topping');

  const f1Description =
    f1Rows.length > 0
      ? f1Rows
          .map((r) => {
            const ing = ingredientsMap.get(r.ingredient_id);
            const flv = ing?.flavour || ing?.name_en || 'Formula 1';
            return `${formatQuantity(r.quantity)} scoops ${flv}`;
          })
          .join(' + ')
      : 'creamy protein shake base';

  const shakeColour = describeHexColour(recipe.visual_spec?.shakeColorHex);

  const blendedNotes =
    flavourings.length > 0
      ? `blended smooth with ${flavourings.map(formatLine).join(', ')}`
      : 'blended thick, velvety, and micro-aerated';

  const bottomClause =
    bottomLayers.length > 0
      ? `visible bottom layer of ${bottomLayers.map(formatLine).join(' and ')} resting cleanly at the base of the glass`
      : 'clean uniform shake reaching the base of the glass without extra bottom fillings';

  const swirlClause =
    decorations.length > 0
      ? `artistic interior glass wall decoration featuring ${decorations.map(formatLine).join(' and ')} creating natural café marbling`
      : 'clean interior glass wall highlighting the thick creamy texture';

  const toppingClause =
    toppings.length > 0
      ? `neatly crowned on top with ${toppings.map(formatLine).join(', ')}`
      : 'smooth creamy foam crown on top without extra garnish';

  return [
    `Photorealistic premium boutique café beverage photograph of a "${recipe.name_en}" nutritional shake served in a single tall, narrow, elegant transparent footed glass (approx. 450 ml pilsner-parfait silhouette).`,
    `Thick, creamy ${shakeColour} blended shake (${f1Description}, ${blendedNotes}).`,
    `Layered presentation: ${bottomClause}; ${swirlClause}; ${toppingClause}.`,
    `Resting on a subtle natural light-oak wooden coaster atop a minimalist warm cream café table (#FAF7F2 aesthetic), bathed in soft diffused morning daylight from a side window.`,
    `Editorial Korean and Japanese minimalist café styling, shallow depth of field, ultra-realistic food textures, crisp glass refraction, vertical 4:5 aspect ratio composition, eye-level 15-degree hero angle, strictly no text, no watermarks, no logos, and no extraneous props.`,
  ].join(' ');
}
