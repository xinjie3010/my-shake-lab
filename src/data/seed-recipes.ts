import {
  DifficultyLevel,
  GlassVisualSpec,
  MeasurementUnit,
  Recipe,
  RecipeComponentType,
  RecipeIngredient,
  RecipeStep,
  RecipeTag,
} from '../lib/types';
import { LOCAL_USER_ID } from './seed-ingredients';

interface RawIngItem {
  id: string;
  qty: number;
  unit: MeasurementUnit;
  notes?: string;
}

interface RecipeSeedBlueprint {
  id: string;
  name_en: string;
  name_zh: string;
  description: string;
  flavour_profile: string;
  category: string;
  prep_time: number;
  difficulty: DifficultyLevel;
  tags: string[]; // tag IDs e.g. 'tag-fruit'
  f1: Array<{ id: string; qty: number }>;
  base?: RawIngItem[]; // Defaults to 2 scoops F3, 360ml water, 20ml soy milk, 60g ice if omitted
  flavouring: RawIngItem[];
  bottom_layer: RawIngItem[];
  glass_decoration: RawIngItem[];
  topping: RawIngItem[];
  substitutions: string;
  tips: string;
  visual_spec: GlassVisualSpec;
  customSteps?: Array<{ instruction: string; duration_seconds?: number | null }>;
}

const DEFAULT_BASE: RawIngItem[] = [
  { id: 'ing-f3-protein', qty: 2, unit: 'scoop', notes: 'Coach formula baseline' },
  { id: 'ing-water', qty: 360, unit: 'ml', notes: 'Cold filtered water' },
  { id: 'ing-soy-milk', qty: 20, unit: 'ml', notes: 'Optional unsweetened soy milk splash' },
  { id: 'ing-ice', qty: 70, unit: 'g', notes: '4–5 ice cubes for thick café aeration' },
];

const BLUEPRINTS: RecipeSeedBlueprint[] = [
  // =========================================================================
  // PURE VANILLA RECIPES (1–15)
  // =========================================================================
  {
    id: 'rec-01',
    name_en: 'Mango Coconut',
    name_zh: '芒果椰香',
    description:
      'Tropical Chokanan mango blended into a silky Vanilla coconut shake over translucent konjac jelly pearls, finished with fresh mango cubes and toasted coconut flakes.',
    flavour_profile: 'Bright tropical mango, fragrant coconut cream, silky vanilla finish',
    category: 'Tropical Café',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-fruit', 'tag-asian', 'tag-seasonal'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 350, unit: 'ml' },
      { id: 'ing-coconut-milk', qty: 20, unit: 'ml', notes: 'Light coconut milk instead of soy milk' },
      { id: 'ing-ice', qty: 70, unit: 'g' },
    ],
    flavouring: [{ id: 'ing-mango', qty: 55, unit: 'g', notes: 'Chilled ripe mango flesh' }],
    bottom_layer: [{ id: 'ing-konjac-jelly', qty: 35, unit: 'g', notes: 'Drained konjac/coconut jelly cubes' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 18, unit: 'g', notes: 'Back-of-spoon cloud swirls' }],
    topping: [
      { id: 'ing-mango', qty: 25, unit: 'g', notes: 'Neat 1cm fresh mango dice' },
      { id: 'ing-coconut-flakes', qty: 4, unit: 'g' },
    ],
    substitutions: 'Swap light coconut milk for 50 ml coconut water + 320 ml cold water for a lighter profile.',
    tips: 'Freeze the 55g blended mango chunks overnight for an instant thick smoothie-bowl crown.',
    visual_spec: {
      shakeColorHex: '#F5D68A',
      bottomLayerColorHex: '#ECEAE4',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['mango', 'cornflakes'],
    },
  },
  {
    id: 'rec-02',
    name_en: 'Strawberry Cheesecake',
    name_zh: '草莓芝士蛋糕',
    description:
      'Cameron Highlands strawberries and a touch of light cream cheese whipped with Vanilla Formula 1, layered over diced berries and topped with wholemeal biscuit crumble.',
    flavour_profile: 'Tangy cheesecake richness, sweet berry aroma, buttery biscuit crunch',
    category: 'Patisserie',
    prep_time: 7,
    difficulty: 'Easy',
    tags: ['tag-fruit', 'tag-dessert'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    flavouring: [
      { id: 'ing-strawberry', qty: 60, unit: 'g', notes: 'Fresh or frozen strawberries' },
      { id: 'ing-cream-cheese', qty: 12, unit: 'g', notes: 'Softened light cream cheese' },
    ],
    bottom_layer: [{ id: 'ing-strawberry', qty: 25, unit: 'g', notes: 'Finely diced fresh strawberry ruby base' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 20, unit: 'g', notes: 'Thick cheesecake wall ribbons' }],
    topping: [
      { id: 'ing-graham-cracker', qty: 6, unit: 'g', notes: 'Crushed digestive biscuit crust' },
      { id: 'ing-strawberry', qty: 15, unit: 'g', notes: 'Halved berry garnish' },
    ],
    substitutions: 'Replace light cream cheese with 25g extra strained Greek yogurt for higher protein.',
    tips: 'Blend cream cheese with liquids first for 10 seconds before adding F1 powder so no flecks remain.',
    visual_spec: {
      shakeColorHex: '#E9BCC8',
      bottomLayerColorHex: '#C94A6A',
      bottomLayerTexture: 'fruit_cubes',
      swirlColorHex: '#FFFDF9',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['berries', 'cornflakes'],
    },
  },
  {
    id: 'rec-03',
    name_en: 'Matcha Red Bean',
    name_zh: '抹茶红豆',
    description:
      'Kyoto-style culinary matcha whisked with creamy Vanilla shake and poured gently over tender low-sugar adzuki red beans and snowy yogurt swirls.',
    flavour_profile: 'Earthy umami Uji matcha balanced by sweet vanilla and tender adzuki beans',
    category: 'Japanese Tearoom',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-asian', 'tag-wellness', 'tag-dessert'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    flavouring: [{ id: 'ing-matcha', qty: 3, unit: 'g', notes: 'Sifted unsweetened culinary matcha' }],
    bottom_layer: [{ id: 'ing-red-beans', qty: 35, unit: 'g', notes: 'Chilled cooked adzuki red beans' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 18, unit: 'g', notes: 'Vertical white cloud streaks' }],
    topping: [
      { id: 'ing-red-beans', qty: 10, unit: 'g', notes: 'Small spoonful centred on foam' },
      { id: 'ing-almonds', qty: 4, unit: 'g' },
    ],
    substitutions: 'Use unsweetened oat milk (25 ml) instead of soy milk for an earthier roasted note.',
    tips: 'Sift matcha powder before blending to prevent micro-clumps along the blender wall.',
    visual_spec: {
      shakeColorHex: '#B9C7A5',
      bottomLayerColorHex: '#6E2E2B',
      bottomLayerTexture: 'beans',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['nuts'],
    },
  },
  {
    id: 'rec-04',
    name_en: 'Purple Sweet Potato Coconut',
    name_zh: '紫薯椰香',
    description:
      'Steamed Cameron Highlands purple sweet potato blended with Vanilla F1 and light coconut milk into a naturally pastel-violet velvet shake.',
    flavour_profile: 'Earthy roasted sweet potato warmth, subtle coconut fragrance, ultra-creamy body',
    category: 'Asian Comfort',
    prep_time: 8,
    difficulty: 'Easy',
    tags: ['tag-asian', 'tag-wellness'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 365, unit: 'ml' },
      { id: 'ing-coconut-milk', qty: 20, unit: 'ml' },
      { id: 'ing-ice', qty: 60, unit: 'g' },
    ],
    flavouring: [{ id: 'ing-purple-sweet-potato', qty: 50, unit: 'g', notes: 'Steamed & chilled purple sweet potato' }],
    bottom_layer: [{ id: 'ing-purple-sweet-potato', qty: 20, unit: 'g', notes: 'Small 8mm steamed purple cubes' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 20, unit: 'g', notes: 'Swirled lavender-white marbling' }],
    topping: [
      { id: 'ing-coconut-flakes', qty: 4, unit: 'g' },
      { id: 'ing-black-sesame', qty: 1, unit: 'g', notes: 'Light sprinkle for contrast' },
    ],
    substitutions: 'Swap purple sweet potato for steamed yam (taro) in equal weight.',
    tips: 'Purple sweet potato thickens rapidly—use 365–380 ml water for smooth pourability.',
    visual_spec: {
      shakeColorHex: '#C5B0DC',
      bottomLayerColorHex: '#7A5299',
      bottomLayerTexture: 'fruit_cubes',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['sesame', 'cornflakes'],
    },
  },
  {
    id: 'rec-05',
    name_en: 'Pandan Cendol',
    name_zh: '班兰煎蕊',
    description:
      'A Malaysian heritage café tribute: fragrant fresh pandan extract and coconut milk blended with Vanilla F1 over emerald cendol strands, red beans, and a delicate 5g Gula Melaka ribbon.',
    flavour_profile: 'Fragrant pandan leaf, smoky Gula Melaka caramel notes, cool coconut finish',
    category: 'Malaysian Heritage',
    prep_time: 8,
    difficulty: 'Moderate',
    tags: ['tag-asian', 'tag-dessert', 'tag-seasonal'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 355, unit: 'ml' },
      { id: 'ing-coconut-milk', qty: 20, unit: 'ml' },
      { id: 'ing-ice', qty: 75, unit: 'g' },
    ],
    flavouring: [{ id: 'ing-pandan-juice', qty: 15, unit: 'ml', notes: 'Freshly strained pandan leaf extract' }],
    bottom_layer: [
      { id: 'ing-red-beans', qty: 20, unit: 'g' },
      { id: 'ing-cendol-strands', qty: 30, unit: 'g', notes: 'Drained pandan cendol jelly' },
    ],
    glass_decoration: [{ id: 'ing-gula-melaka', qty: 5, unit: 'g', notes: 'Thin antique-amber ring along glass wall' }],
    topping: [
      { id: 'ing-cendol-strands', qty: 12, unit: 'g' },
      { id: 'ing-cornflakes', qty: 5, unit: 'g' },
    ],
    substitutions: 'If fresh pandan extract is unavailable, steep 2 knotted pandan leaves in cold water overnight.',
    tips: 'Keep Gula Melaka strictly to a 5g brush on the glass wall—you get full aroma right against your eyes and palate without excess sugar.',
    visual_spec: {
      shakeColorHex: '#C5DCAD',
      bottomLayerColorHex: '#6E2E2B',
      bottomLayerTexture: 'beans',
      swirlColorHex: '#6B3B19',
      swirlStyle: 'caramel_ring',
      toppingTokens: ['cendol', 'cornflakes'],
    },
  },
  {
    id: 'rec-06',
    name_en: 'Apple Cinnamon Pie',
    name_zh: '苹果肉桂派',
    description:
      'Festive bakery warmth in a chilled café glass: crisp Fuji apple and rolled oats blended with Vanilla F1 over tender cinnamon-spiced apple cubes and golden cornflake crunch.',
    flavour_profile: 'Warm Ceylon cinnamon pastry, sweet orchard apple, creamy vanilla custard',
    category: 'Bakery & Seasonal',
    prep_time: 8,
    difficulty: 'Easy',
    tags: ['tag-fruit', 'tag-dessert', 'tag-seasonal'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    flavouring: [
      { id: 'ing-apple', qty: 50, unit: 'g', notes: 'Cored Fuji apple chunks' },
      { id: 'ing-rolled-oats', qty: 10, unit: 'g' },
      { id: 'ing-cinnamon', qty: 1, unit: 'g' },
    ],
    bottom_layer: [
      { id: 'ing-apple', qty: 35, unit: 'g', notes: 'Small apple dice microwaved 40s with pinch of cinnamon, cooled' },
    ],
    glass_decoration: [
      { id: 'ing-greek-yogurt', qty: 15, unit: 'g' },
      { id: 'ing-cinnamon', qty: 0.5, unit: 'g', notes: 'Dusted along upper inner rim' },
    ],
    topping: [
      { id: 'ing-cornflakes', qty: 7, unit: 'g', notes: 'Golden pie-crust crunch' },
      { id: 'ing-apple', qty: 12, unit: 'g', notes: '2 thin fan slices' },
    ],
    substitutions: 'Swap cornflakes for 6g crushed wholemeal digestive biscuit.',
    tips: 'Microwaving the bottom apple cubes for 40 seconds releases natural pectin and smells like fresh apple pie.',
    visual_spec: {
      shakeColorHex: '#F4E8D4',
      bottomLayerColorHex: '#C7823B',
      bottomLayerTexture: 'fruit_cubes',
      swirlColorHex: '#8F532F',
      swirlStyle: 'cocoa_drip',
      toppingTokens: ['cornflakes', 'apple', 'cinnamon_stick'],
    },
  },
  {
    id: 'rec-07',
    name_en: 'Peach Yogurt',
    name_zh: '白桃酸奶',
    description:
      'Delicate white peach blended with Vanilla F1 and tangy Greek yogurt over crystal konjac jelly cubes for a refreshing Tokyo café parfait drink.',
    flavour_profile: 'Floral white peach nectar, bright yogurt tang, cloud-soft vanilla',
    category: 'Fruity Parfait',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-fruit', 'tag-wellness'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    flavouring: [
      { id: 'ing-peach', qty: 65, unit: 'g' },
      { id: 'ing-greek-yogurt', qty: 25, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-konjac-jelly', qty: 35, unit: 'g' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 15, unit: 'g' }],
    topping: [
      { id: 'ing-peach', qty: 25, unit: 'g', notes: 'Diced blush peach cubes' },
      { id: 'ing-pistachios', qty: 3, unit: 'g', notes: 'Crushed green pistachio flecks' },
    ],
    substitutions: 'Yellow nectarines or ripe mango work seamlessly when white peaches are out of season.',
    tips: 'Chill the tall footed glass for 5 minutes before swirling Greek yogurt so the ribbons stay crisp.',
    visual_spec: {
      shakeColorHex: '#FAD6C6',
      bottomLayerColorHex: '#EFECE6',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['mango', 'nuts'],
    },
  },
  {
    id: 'rec-08',
    name_en: 'Pineapple Coconut',
    name_zh: '凤梨椰子',
    description:
      'Sweet Malaysian MD2 pineapple and hydrating coconut water blended with Vanilla F1 over bloomed chia seed pudding—bright, tropical, and feather-light.',
    flavour_profile: 'Sunny piña-colada brightness, sweet MD2 pineapple, refreshing coconut finish',
    category: 'Tropical Café',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-fruit', 'tag-wellness', 'tag-seasonal'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 290, unit: 'ml' },
      { id: 'ing-coconut-water', qty: 80, unit: 'ml' },
      { id: 'ing-coconut-milk', qty: 15, unit: 'ml' },
      { id: 'ing-ice', qty: 75, unit: 'g' },
    ],
    flavouring: [{ id: 'ing-pineapple', qty: 65, unit: 'g' }],
    bottom_layer: [{ id: 'ing-chia-seeds', qty: 7, unit: 'g', notes: 'Pre-bloomed in 40 ml water' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 15, unit: 'g' }],
    topping: [
      { id: 'ing-pineapple', qty: 20, unit: 'g', notes: 'Small golden pineapple triangles' },
      { id: 'ing-coconut-flakes', qty: 4, unit: 'g' },
    ],
    substitutions: 'Swap chia bottom for 35g konjac jelly cubes if short on blooming time.',
    tips: 'Serve immediately after blending pineapple with protein so bromelain enzymes don’t thin the shake.',
    visual_spec: {
      shakeColorHex: '#F9E699',
      bottomLayerColorHex: '#52504E',
      bottomLayerTexture: 'chia',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['mango', 'cornflakes'],
    },
  },
  {
    id: 'rec-09',
    name_en: 'Avocado Pistachio',
    name_zh: '牛油果开心果',
    description:
      'Ultra-creamy Hass avocado whipped with Vanilla F1 into a pistachio-kissed pastel sage gelato shake, crowned with crushed emerald pistachios.',
    flavour_profile: 'Buttery avocado silk, toasted pistachio nuttiness, gentle vanilla sweetness',
    category: 'Wellness Signature',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-fruit', 'tag-nut', 'tag-wellness'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    flavouring: [
      { id: 'ing-avocado', qty: 45, unit: 'g' },
      { id: 'ing-pistachios', qty: 6, unit: 'g', notes: 'Blended briefly for natural nutty depth' },
    ],
    bottom_layer: [{ id: 'ing-konjac-jelly', qty: 30, unit: 'g' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 20, unit: 'g' }],
    topping: [
      { id: 'ing-pistachios', qty: 6, unit: 'g', notes: 'Coarsely crushed roasted pistachios' },
      { id: 'ing-cornflakes', qty: 4, unit: 'g' },
    ],
    substitutions: 'Toasted sliced almonds or cashews substitute nicely if pistachios run low.',
    tips: '45g avocado makes the shake exceptionally thick—use closer to 390 ml cold water for ideal straw viscosity.',
    visual_spec: {
      shakeColorHex: '#C5D8A4',
      bottomLayerColorHex: '#ECEAE4',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['nuts', 'cornflakes'],
    },
  },
  {
    id: 'rec-10',
    name_en: 'Pumpkin Sweet Corn',
    name_zh: '南瓜玉米',
    description:
      'Golden steamed pumpkin and Cameron Highlands pearl sweet corn blended with Vanilla F1 into a comforting, velvety morning harvest shake.',
    flavour_profile: 'Sweet pearl corn fragrance, mellow golden pumpkin, cozy cereal finish',
    category: 'Asian Comfort',
    prep_time: 7,
    difficulty: 'Easy',
    tags: ['tag-asian', 'tag-wellness'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    flavouring: [
      { id: 'ing-pumpkin', qty: 50, unit: 'g' },
      { id: 'ing-sweet-corn', qty: 30, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-sweet-corn', qty: 20, unit: 'g', notes: 'Whole pearl corn kernels at the base' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 18, unit: 'g' }],
    topping: [
      { id: 'ing-sweet-corn', qty: 12, unit: 'g' },
      { id: 'ing-cornflakes', qty: 5, unit: 'g' },
    ],
    substitutions: 'Can also be prepared with lukewarm (40°C, never boiling) water on rainy mornings!',
    tips: 'Never use boiling water with F1/F3 protein powders as high heat curdles protein; keep warm shakes under 45°C.',
    visual_spec: {
      shakeColorHex: '#F5CE78',
      bottomLayerColorHex: '#E8B838',
      bottomLayerTexture: 'fruit_cubes',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['corn', 'cornflakes'],
    },
  },
  {
    id: 'rec-11',
    name_en: 'Blueberry Yogurt',
    name_zh: '蓝莓酸奶',
    description:
      'Antioxidant-rich blueberries blended with Vanilla F1 into a dreamy pastel-lavender shake over chia pudding and Greek yogurt clouds.',
    flavour_profile: 'Juicy wild blueberry, clean yogurt acidity, smooth vanilla cream',
    category: 'Fruity Parfait',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-fruit', 'tag-wellness'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    flavouring: [
      { id: 'ing-blueberry', qty: 55, unit: 'g' },
      { id: 'ing-greek-yogurt', qty: 20, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-chia-seeds', qty: 7, unit: 'g', notes: 'Bloomed chia pudding base' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 20, unit: 'g' }],
    topping: [
      { id: 'ing-blueberry', qty: 15, unit: 'g', notes: 'Whole fresh blueberries' },
      { id: 'ing-almonds', qty: 4, unit: 'g' },
    ],
    substitutions: 'Frozen wild blueberries yield an even deeper pastel-violet colour without needing extra ice.',
    tips: 'Reserve 4–5 whole blueberries to float neatly on the thick foam surface.',
    visual_spec: {
      shakeColorHex: '#D7C8E8',
      bottomLayerColorHex: '#4F4C4A',
      bottomLayerTexture: 'chia',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['berries', 'nuts'],
    },
  },
  {
    id: 'rec-12',
    name_en: 'Dragon Fruit',
    name_zh: '火龙果',
    description:
      'Vibrant Sepang red dragon fruit swirled against snowy Greek yogurt walls with Vanilla F1, crowned with ruby dragon fruit dice and crispy brown rice puffs.',
    flavour_profile: 'Refreshing mild berry sweetness, crisp seed texture, light vanilla yogurt finish',
    category: 'Malaysian Café',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-fruit', 'tag-asian', 'tag-wellness'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    flavouring: [{ id: 'ing-dragon-fruit', qty: 70, unit: 'g', notes: 'Chilled red-flesh dragon fruit' }],
    bottom_layer: [{ id: 'ing-dragon-fruit', qty: 25, unit: 'g', notes: 'Mashed ruby dragon fruit base' }],
    glass_decoration: [
      { id: 'ing-greek-yogurt', qty: 28, unit: 'g', notes: 'Generous vertical yogurt marbling streaks' },
    ],
    topping: [
      { id: 'ing-dragon-fruit', qty: 25, unit: 'g', notes: 'Small neat ruby cubes' },
      { id: 'ing-brown-rice', qty: 5, unit: 'g', notes: 'Crispy puffed brown rice pearls' },
    ],
    substitutions: 'Add 20g banana to the blend if you prefer extra creamy sweetness.',
    tips: 'Pour slowly down the centre of the glass so the dramatic white-and-magenta marbling stays crisp.',
    visual_spec: {
      shakeColorHex: '#D84B7E',
      bottomLayerColorHex: '#A62458',
      bottomLayerTexture: 'fruit_cubes',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['dragonfruit', 'tangyuan'],
    },
  },
  {
    id: 'rec-13',
    name_en: 'Golden Harvest',
    name_zh: '金玉满堂',
    description:
      'A festive Solstice café signature: golden sweet corn and pumpkin Vanilla shake layered over ruby adzuki red beans and yogurt clouds, crowned with pearl corn, roasted brown rice, and 3 chewy mini tangyuan.',
    flavour_profile: 'Sweet golden corn, tender red bean earthiness, chewy glutinous rice pearls',
    category: 'Festive Signature',
    prep_time: 10,
    difficulty: 'Artisan',
    tags: ['tag-asian', 'tag-dessert', 'tag-seasonal'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    flavouring: [
      { id: 'ing-sweet-corn', qty: 40, unit: 'g' },
      { id: 'ing-pumpkin', qty: 30, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-red-beans', qty: 35, unit: 'g', notes: 'Ruby red bean base' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 22, unit: 'g', notes: 'Mid-glass ribbon clouds' }],
    topping: [
      { id: 'ing-mini-tangyuan', qty: 15, unit: 'g', notes: '3 cooked & cooled mini white rice balls' },
      { id: 'ing-sweet-corn', qty: 15, unit: 'g' },
      { id: 'ing-brown-rice', qty: 5, unit: 'g', notes: 'Toasted crispy grains' },
    ],
    substitutions: 'Omit mini tangyuan on busy weekday mornings and add 5g extra cornflakes.',
    tips: 'Rinse cooked mini tangyuan in cold drinking water so they stay bouncy and rest right atop the thick shake foam without sinking!',
    visual_spec: {
      shakeColorHex: '#F2CF83',
      bottomLayerColorHex: '#6E2E2B',
      bottomLayerTexture: 'beans',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['tangyuan', 'corn', 'cornflakes'],
    },
  },
  {
    id: 'rec-14',
    name_en: 'Mango Orange',
    name_zh: '芒果香橙',
    description:
      'Sunlit citrus-mango Vanilla shake showcased in a tall glass lined with a thin fresh navel orange wheel over crystal konjac jelly, topped with mango dice and a cute mini pretzel knot.',
    flavour_profile: 'Zesty fresh orange blossom, sweet ripe mango, playful sweet-salty pretzel crunch',
    category: 'Malaysian Café',
    prep_time: 7,
    difficulty: 'Moderate',
    tags: ['tag-fruit', 'tag-seasonal'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    flavouring: [
      { id: 'ing-mango', qty: 55, unit: 'g' },
      { id: 'ing-orange', qty: 35, unit: 'g', notes: 'Peeled seedless orange segments' },
    ],
    bottom_layer: [{ id: 'ing-konjac-jelly', qty: 35, unit: 'g' }],
    glass_decoration: [
      { id: 'ing-orange', qty: 15, unit: 'g', notes: '1 paper-thin cross-section orange wheel pressed flat on inner glass' },
      { id: 'ing-greek-yogurt', qty: 15, unit: 'g' },
    ],
    topping: [
      { id: 'ing-mango', qty: 25, unit: 'g', notes: 'Fresh mango cubes' },
      { id: 'ing-brown-rice', qty: 4, unit: 'g' },
      { id: 'ing-mini-pretzel', qty: 1, unit: 'pc', notes: 'Tucked upright behind mango cubes' },
    ],
    substitutions: 'Bloomed chia pudding works equally well in place of konjac jelly.',
    tips: 'Slice the decorative orange wheel 2mm thin and pat dry gently so it clings seamlessly to the glass wall.',
    visual_spec: {
      shakeColorHex: '#F6D57A',
      bottomLayerColorHex: '#E5E7E6',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'fruit_slice',
      sliceColorHex: '#FFA51E',
      toppingTokens: ['mango', 'pretzel'],
    },
  },
  {
    id: 'rec-15',
    name_en: 'Goji Brown Rice',
    name_zh: '枸杞糙米',
    description:
      'Wholesome roasted brown rice and ruby Ningxia goji berries blended with Vanilla F1 and warm soy notes—a soothing, nourishing Asian grain-café classic.',
    flavour_profile: 'Toasty roasted genmai grain aroma, gentle honeyed goji berry sweetness',
    category: 'Wellness Signature',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-asian', 'tag-wellness'],
    f1: [{ id: 'ing-f1-vanilla', qty: 3 }],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 350, unit: 'ml' },
      { id: 'ing-soy-milk', qty: 40, unit: 'ml' },
      { id: 'ing-ice', qty: 50, unit: 'g' },
    ],
    flavouring: [
      { id: 'ing-brown-rice', qty: 12, unit: 'g', notes: 'Roasted brown rice powder/puffs' },
      { id: 'ing-goji-berries', qty: 6, unit: 'g', notes: 'Rehydrated in warm water 3 mins' },
    ],
    bottom_layer: [{ id: 'ing-chia-seeds', qty: 6, unit: 'g', notes: 'Light chia gel layer' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 15, unit: 'g' }],
    topping: [
      { id: 'ing-goji-berries', qty: 4, unit: 'g' },
      { id: 'ing-brown-rice', qty: 5, unit: 'g', notes: 'Toasted rice puffs' },
    ],
    substitutions: 'Rolled oats (12g) + 1 small pitted date give a similar warm cereal richness.',
    tips: 'Reserve 6–8 plump red goji berries to dot across the creamy foam top like jewels.',
    visual_spec: {
      shakeColorHex: '#EFE0CA',
      bottomLayerColorHex: '#55524F',
      bottomLayerTexture: 'chia',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['berries', 'cornflakes'],
    },
  },

  // =========================================================================
  // PURE CAFÉ LATTE RECIPES (16–25)
  // =========================================================================
  {
    id: 'rec-16',
    name_en: 'Classic Tiramisu',
    name_zh: '经典提拉米苏',
    description:
      'Italian café elegance: bold Café Latte F1 and a whisper of espresso blended with light cream cheese, poured into a yogurt-marbled glass and dusted with dark cocoa and half a Savoiardi ladyfinger.',
    flavour_profile: 'Roasted espresso, mascarpone-like tang, bittersweet Dutch cocoa finish',
    category: 'Italian Café',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-chocolate', 'tag-dessert'],
    f1: [{ id: 'ing-f1-latte', qty: 3 }],
    flavouring: [
      { id: 'ing-espresso-powder', qty: 1, unit: 'g' },
      { id: 'ing-cream-cheese', qty: 12, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-greek-yogurt', qty: 20, unit: 'g', notes: 'Creamy white base cushion' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 20, unit: 'g', notes: 'Delicate white mascarpone-style marbling' }],
    topping: [
      { id: 'ing-cocoa', qty: 2, unit: 'g', notes: 'Fine sieve cocoa dusting across entire top' },
      { id: 'ing-ladyfinger', qty: 0.5, unit: 'pc', notes: 'Half Savoiardi biscuit stood upright' },
    ],
    substitutions: 'Skip instant espresso powder in the afternoon if you prefer lower caffeine.',
    tips: 'Dust the unsweetened cocoa through a fine tea strainer right before serving so it stays velvety dry.',
    visual_spec: {
      shakeColorHex: '#B99A80',
      bottomLayerColorHex: '#FAF7F2',
      bottomLayerTexture: 'pudding',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['cocoa_dust', 'ladyfinger'],
    },
  },
  {
    id: 'rec-17',
    name_en: 'Biscoff Banana',
    name_zh: '焦糖香蕉',
    description:
      'A crowd-favourite café showstopper: Café Latte F1 blended with fragrant Pisang Berangan over mashed banana, ringed with a warm Biscoff caramel swirl and crowned with banana coins and a crisp Lotus Biscoff biscuit.',
    flavour_profile: 'Spiced caramelised biscuit, creamy banana custard, smooth roasted coffee',
    category: 'Café Signature',
    prep_time: 7,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-fruit', 'tag-dessert'],
    f1: [{ id: 'ing-f1-latte', qty: 3 }],
    flavouring: [{ id: 'ing-banana', qty: 50, unit: 'g' }],
    bottom_layer: [{ id: 'ing-banana', qty: 30, unit: 'g', notes: 'Lightly mashed banana custard base' }],
    glass_decoration: [
      { id: 'ing-biscoff-spread', qty: 8, unit: 'g', notes: 'Warmed 10s and swirled around middle glass wall' },
    ],
    topping: [
      { id: 'ing-banana', qty: 20, unit: 'g', notes: '2 fresh banana coins' },
      { id: 'ing-rolled-oats', qty: 4, unit: 'g' },
      { id: 'ing-biscoff-biscuit', qty: 1, unit: 'pc', notes: 'Perched diagonally on rim' },
    ],
    substitutions: 'Swap Biscoff spread for natural almond butter if reducing sugar.',
    tips: 'Only 8g of warmed Biscoff spread brushed inside the glass gives dramatic golden bands with modest calories.',
    visual_spec: {
      shakeColorHex: '#C9AE95',
      bottomLayerColorHex: '#EFE29C',
      bottomLayerTexture: 'pudding',
      swirlColorHex: '#C87D3B',
      swirlStyle: 'caramel_ring',
      toppingTokens: ['biscoff', 'banana'],
    },
  },
  {
    id: 'rec-18',
    name_en: 'Dark Chocolate Mocha',
    name_zh: '黑巧摩卡',
    description:
      'Pure unsweetened Dutch cocoa and Café Latte F1 blended rich and dark over homemade black coffee jelly, marbled with white Greek yogurt and finished with crunchy cacao nibs and cornflakes.',
    flavour_profile: 'Deep 70%-style dark chocolate, roasted espresso jelly, zero cloying sweetness',
    category: 'Coffeehouse',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-chocolate'],
    f1: [{ id: 'ing-f1-latte', qty: 3 }],
    flavouring: [
      { id: 'ing-cocoa', qty: 6, unit: 'g' },
      { id: 'ing-sea-salt', qty: 0.3, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-coffee-jelly', qty: 40, unit: 'g', notes: 'Diced dark coffee agar jelly' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 22, unit: 'g', notes: 'High-contrast white ribbons' }],
    topping: [
      { id: 'ing-cacao-nibs', qty: 5, unit: 'g' },
      { id: 'ing-cornflakes', qty: 5, unit: 'g' },
    ],
    substitutions: 'Use bloomed chia seeds at the bottom if coffee jelly isn’t prepped.',
    tips: 'A tiny pinch of flaky sea salt makes the unsweetened cocoa taste doubly chocolatey.',
    visual_spec: {
      shakeColorHex: '#694F40',
      bottomLayerColorHex: '#2E1E17',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['cornflakes', 'sesame', 'wafer'],
    },
  },
  {
    id: 'rec-19',
    name_en: 'Black Sesame Latte',
    name_zh: '黑芝麻拿铁',
    description:
      'Seoul-style roasted black sesame latte: 100% pure ground black sesame blended with Café Latte F1 and soy milk into an aromatic charcoal-latte velvet shake.',
    flavour_profile: 'Intensely nutty roasted black sesame, smooth café latte, clean soy richness',
    category: 'Korean Café',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-nut', 'tag-asian', 'tag-wellness'],
    f1: [{ id: 'ing-f1-latte', qty: 3 }],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 350, unit: 'ml' },
      { id: 'ing-soy-milk', qty: 35, unit: 'ml' },
      { id: 'ing-ice', qty: 70, unit: 'g' },
    ],
    flavouring: [{ id: 'ing-black-sesame', qty: 10, unit: 'g', notes: 'Unsweetened roasted black sesame powder' }],
    bottom_layer: [{ id: 'ing-konjac-jelly', qty: 30, unit: 'g' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 22, unit: 'g', notes: 'Monochrome sumi-ink marble swirls' }],
    topping: [
      { id: 'ing-black-sesame', qty: 2, unit: 'g' },
      { id: 'ing-almonds', qty: 5, unit: 'g' },
    ],
    substitutions: 'Unsweetened oat milk also pairs wonderfully with roasted black sesame.',
    tips: 'Look for 100% pure ground black sesame powder (e.g., Greenmax pure tin) rather than sweetened cereal mixes.',
    visual_spec: {
      shakeColorHex: '#736D69',
      bottomLayerColorHex: '#ECEAE4',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['sesame', 'nuts'],
    },
  },
  {
    id: 'rec-20',
    name_en: 'Peanut Butter Banana',
    name_zh: '花生香蕉',
    description:
      'High-satiety morning powerhouse: Café Latte F1 blended with ripe banana and pure roasted peanut butter, served in a peanut-swirled glass with toasted almonds.',
    flavour_profile: 'Roasted peanut butter, sweet ripe banana, warm coffee backbone',
    category: 'Energy & Nutty',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-fruit', 'tag-nut'],
    f1: [{ id: 'ing-f1-latte', qty: 3 }],
    flavouring: [
      { id: 'ing-banana', qty: 55, unit: 'g' },
      { id: 'ing-peanut-butter', qty: 10, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-rolled-oats', qty: 10, unit: 'g', notes: 'Softened in 20 ml soy milk' }],
    glass_decoration: [{ id: 'ing-peanut-butter', qty: 6, unit: 'g', notes: 'Thin nutty ribbons on glass' }],
    topping: [
      { id: 'ing-banana', qty: 15, unit: 'g' },
      { id: 'ing-cacao-nibs', qty: 4, unit: 'g' },
    ],
    substitutions: 'Natural almond butter swaps 1:1 with peanut butter.',
    tips: 'Ideal post-morning-walk breakfast when you want lasting fullness until afternoon.',
    visual_spec: {
      shakeColorHex: '#BFA284',
      bottomLayerColorHex: '#E5D6C3',
      bottomLayerTexture: 'oats',
      swirlColorHex: '#B87B46',
      swirlStyle: 'caramel_ring',
      toppingTokens: ['banana', 'nuts'],
    },
  },
  {
    id: 'rec-21',
    name_en: 'Coconut Latte',
    name_zh: '生椰拿铁',
    description:
      'Inspired by the iconic Asianの生椰拿铁 (Raw Coconut Latte): Café Latte F1 blended with pure coconut water and a splash of light coconut cream over translucent coconut jelly.',
    flavour_profile: 'Crisp tropical coconut water, velvety santan aroma, clean iced latte snap',
    category: 'Asian Coffeehouse',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-asian'],
    f1: [{ id: 'ing-f1-latte', qty: 3 }],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 260, unit: 'ml' },
      { id: 'ing-coconut-water', qty: 100, unit: 'ml' },
      { id: 'ing-coconut-milk', qty: 20, unit: 'ml' },
      { id: 'ing-ice', qty: 80, unit: 'g' },
    ],
    flavouring: [],
    bottom_layer: [{ id: 'ing-konjac-jelly', qty: 35, unit: 'g' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 15, unit: 'g' }],
    topping: [{ id: 'ing-coconut-flakes', qty: 5, unit: 'g', notes: 'Crisp toasted coconut flakes' }],
    substitutions: 'Add 1g instant espresso powder if you love an extra punchy kopi kick.',
    tips: 'Extra ice (80g) whips the coconut milk and F1 into a cloud-light cold foam.',
    visual_spec: {
      shakeColorHex: '#C7AE96',
      bottomLayerColorHex: '#EFEFEF',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['cornflakes'],
    },
  },
  {
    id: 'rec-22',
    name_en: 'Date Almond Latte',
    name_zh: '椰枣杏仁拿铁',
    description:
      'Naturally caramel-sweetened without refined sugar: one plump Medjool date and roasted almond milk blended with Café Latte F1 and warm cinnamon.',
    flavour_profile: 'Natural toffee-like Medjool date, roasted almond milk, gentle spice',
    category: 'Wellness Coffee',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-nut', 'tag-wellness'],
    f1: [{ id: 'ing-f1-latte', qty: 3 }],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 330, unit: 'ml' },
      { id: 'ing-almond-milk', qty: 50, unit: 'ml' },
      { id: 'ing-ice', qty: 70, unit: 'g' },
    ],
    flavouring: [
      { id: 'ing-dates', qty: 15, unit: 'g', notes: '1 pitted soft Medjool date' },
      { id: 'ing-cinnamon', qty: 0.5, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-chia-seeds', qty: 6, unit: 'g' }],
    glass_decoration: [{ id: 'ing-almond-butter', qty: 6, unit: 'g' }],
    topping: [{ id: 'ing-almonds', qty: 6, unit: 'g', notes: 'Toasted sliced almonds' }],
    substitutions: 'Soak firmer Deglet Nour dates in warm water for 5 minutes before blending.',
    tips: 'Blend the date with water first on high speed so it emulsifies completely into caramel silk.',
    visual_spec: {
      shakeColorHex: '#B6957A',
      bottomLayerColorHex: '#4F4C4A',
      bottomLayerTexture: 'chia',
      swirlColorHex: '#A6754D',
      swirlStyle: 'caramel_ring',
      toppingTokens: ['nuts'],
    },
  },
  {
    id: 'rec-23',
    name_en: 'Chocolate Hazelnut',
    name_zh: '榛果巧克力',
    description:
      'Gianduja-inspired luxury: Café Latte F1 blended with dark cocoa and roasted hazelnuts, poured into a cocoa-swirled glass and topped with chopped toasted hazelnuts.',
    flavour_profile: 'Praline roasted hazelnut, dark cocoa richness, smooth espresso finish',
    category: 'Patisserie',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-chocolate', 'tag-nut', 'tag-dessert'],
    f1: [{ id: 'ing-f1-latte', qty: 3 }],
    flavouring: [
      { id: 'ing-cocoa', qty: 5, unit: 'g' },
      { id: 'ing-hazelnuts', qty: 8, unit: 'g', notes: 'Blended into shake for natural gianduja note' },
    ],
    bottom_layer: [{ id: 'ing-coffee-jelly', qty: 30, unit: 'g' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 18, unit: 'g' }],
    topping: [
      { id: 'ing-hazelnuts', qty: 6, unit: 'g', notes: 'Crunchy chopped roasted hazelnuts' },
      { id: 'ing-cacao-nibs', qty: 3, unit: 'g' },
    ],
    substitutions: 'Toasted almonds + 0.5g espresso powder make an easy pantry backup.',
    tips: 'Pulse the topping hazelnuts by hand rather than over-blending so they retain signature Ferrero crunch.',
    visual_spec: {
      shakeColorHex: '#7A5A46',
      bottomLayerColorHex: '#3B261D',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['nuts', 'wafer'],
    },
  },
  {
    id: 'rec-24',
    name_en: 'Oreo Latte',
    name_zh: '奥利奥拿铁',
    description:
      'Cookies-and-cream café indulgence done smartly: Café Latte F1 whipped thick over yogurt swirls and finished with 8g dark cocoa cookie wafer crumbs.',
    flavour_profile: 'Dark cocoa biscuit crunch, creamy iced latte, nostalgic cookies & cream',
    category: 'Café Signature',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-chocolate', 'tag-dessert'],
    f1: [{ id: 'ing-f1-latte', qty: 3 }],
    flavouring: [{ id: 'ing-cocoa', qty: 3, unit: 'g' }],
    bottom_layer: [{ id: 'ing-oreo-thins', qty: 4, unit: 'g', notes: 'Crushed dark cookie wafer base' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 24, unit: 'g', notes: 'Bold cookies-and-cream white swirls' }],
    topping: [{ id: 'ing-oreo-thins', qty: 6, unit: 'g', notes: 'Coarse dark cookie crumbs on top' }],
    substitutions: 'Cacao nibs + 2g dark cocoa offer a zero-sugar crunchy alternative.',
    tips: 'Pulse 3g of cookie crumbs for just 2 seconds at the very end of blending for speckled café frappe texture.',
    visual_spec: {
      shakeColorHex: '#9E836E',
      bottomLayerColorHex: '#2D2926',
      bottomLayerTexture: 'oats',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['oreo'],
    },
  },
  {
    id: 'rec-25',
    name_en: 'Cinnamon Oat Latte',
    name_zh: '肉桂燕麦拿铁',
    description:
      'Cozy Melbourne-style barista shake: rolled oats, oat milk, and fragrant Ceylon cinnamon blended seamlessly with Café Latte F1.',
    flavour_profile: 'Creamy roasted oats, warm cinnamon bark, smooth mellow latte',
    category: 'Coffeehouse',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-wellness'],
    f1: [{ id: 'ing-f1-latte', qty: 3 }],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 330, unit: 'ml' },
      { id: 'ing-oat-milk', qty: 45, unit: 'ml' },
      { id: 'ing-ice', qty: 65, unit: 'g' },
    ],
    flavouring: [
      { id: 'ing-rolled-oats', qty: 14, unit: 'g' },
      { id: 'ing-cinnamon', qty: 1.2, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-konjac-jelly', qty: 25, unit: 'g' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 16, unit: 'g' }],
    topping: [
      { id: 'ing-rolled-oats', qty: 4, unit: 'g' },
      { id: 'ing-cinnamon', qty: 0.3, unit: 'g', notes: 'Light spice dusting' },
    ],
    substitutions: 'Unsweetened soy milk works well if oat milk is not open in the fridge.',
    tips: 'Let rolled oats soak in the water for 2 minutes before blending for ultra-silky oat-barista texture.',
    visual_spec: {
      shakeColorHex: '#C2A68D',
      bottomLayerColorHex: '#ECEAE4',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['cocoa_dust', 'cornflakes'],
    },
  },

  // =========================================================================
  // MIXED F1 FLAVOUR RECIPES (26–40) — DYNAMIC VANILLA + CAFÉ LATTE RATIOS
  // =========================================================================
  {
    id: 'rec-26',
    name_en: 'Vanilla Tiramisu',
    name_zh: '香草提拉米苏',
    description:
      'A lighter, creamier mascarpone-forward spin on Tiramisu using a 2:1 Vanilla-to-Café Latte blend, white Greek yogurt layers, dark cocoa dusting, and half a ladyfinger.',
    flavour_profile: 'Custardy vanilla mascarpone notes with a gentle espresso-cocoa finish',
    category: 'Mixed Signature',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-chocolate', 'tag-dessert'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 2 },
      { id: 'ing-f1-latte', qty: 1 },
    ],
    flavouring: [{ id: 'ing-cream-cheese', qty: 12, unit: 'g' }],
    bottom_layer: [{ id: 'ing-greek-yogurt', qty: 22, unit: 'g' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 20, unit: 'g' }],
    topping: [
      { id: 'ing-cocoa', qty: 2, unit: 'g' },
      { id: 'ing-ladyfinger', qty: 0.5, unit: 'pc' },
    ],
    substitutions: 'Switch ratio to 1.5 Vanilla + 1.5 Café Latte when craving stronger coffee.',
    tips: 'The 2:1 Vanilla-Latte ratio highlights the sweet cream notes just like authentic Italian zabaglione.',
    visual_spec: {
      shakeColorHex: '#DFCBB5',
      bottomLayerColorHex: '#FFFFFF',
      bottomLayerTexture: 'pudding',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['cocoa_dust', 'ladyfinger'],
    },
  },
  {
    id: 'rec-27',
    name_en: 'Caramel Vanilla Latte',
    name_zh: '焦糖香草拿铁',
    description:
      'Silky 2-scoop Vanilla + 1-scoop Café Latte blended with a single caramel-like Medjool date and sea salt, served in a Gula Melaka-kissed glass.',
    flavour_profile: 'Buttery vanilla bean caramel, subtle sea salt, smooth afternoon latte',
    category: 'Mixed Signature',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-dessert'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 2 },
      { id: 'ing-f1-latte', qty: 1 },
    ],
    flavouring: [
      { id: 'ing-dates', qty: 12, unit: 'g' },
      { id: 'ing-sea-salt', qty: 0.3, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-konjac-jelly', qty: 30, unit: 'g' }],
    glass_decoration: [{ id: 'ing-gula-melaka', qty: 4, unit: 'g', notes: 'Delicate caramel lace swirl' }],
    topping: [
      { id: 'ing-cornflakes', qty: 5, unit: 'g' },
      { id: 'ing-almonds', qty: 4, unit: 'g' },
    ],
    substitutions: '4g raw honey or Biscoff spread can substitute for the Gula Melaka swirl.',
    tips: 'Blending Medjool date with Vanilla F1 mimics salted caramel syrup naturally with fibre intact.',
    visual_spec: {
      shakeColorHex: '#E3CCA8',
      bottomLayerColorHex: '#EFEFEF',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#75411D',
      swirlStyle: 'caramel_ring',
      toppingTokens: ['cornflakes', 'nuts'],
    },
  },
  {
    id: 'rec-28',
    name_en: 'Banana Cream Latte',
    name_zh: '香蕉奶油拿铁',
    description:
      'Tokyo-style Banana Milk Coffee: 2 scoops Vanilla + 1 scoop Café Latte whipped with chilled Pisang Berangan and Greek yogurt swirls.',
    flavour_profile: 'Velvety Japanese banana milk with a gentle roasted coffee undertone',
    category: 'Japanese Café',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-fruit'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 2 },
      { id: 'ing-f1-latte', qty: 1 },
    ],
    flavouring: [{ id: 'ing-banana', qty: 60, unit: 'g' }],
    bottom_layer: [{ id: 'ing-banana', qty: 20, unit: 'g', notes: 'Small banana dice' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 20, unit: 'g' }],
    topping: [
      { id: 'ing-banana', qty: 15, unit: 'g' },
      { id: 'ing-cinnamon', qty: 0.3, unit: 'g' },
    ],
    substitutions: 'Freeze the banana slices ahead for soft-serve ice cream consistency.',
    tips: '2 scoops Vanilla keeps the banana bright and creamy without coffee overpowering the fruit.',
    visual_spec: {
      shakeColorHex: '#EAD8B8',
      bottomLayerColorHex: '#F3E39A',
      bottomLayerTexture: 'fruit_cubes',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['banana', 'cocoa_dust'],
    },
  },
  {
    id: 'rec-29',
    name_en: 'Coconut Cloud Latte',
    name_zh: '椰香云朵拿铁',
    description:
      'Balanced 1.5 Vanilla + 1.5 Café Latte shaken with coconut water and light coconut milk over yogurt clouds and crystal konjac jelly.',
    flavour_profile: 'Airy tropical coconut cream, balanced vanilla-espresso harmony',
    category: 'Mixed Signature',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-asian'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 1.5 },
      { id: 'ing-f1-latte', qty: 1.5 },
    ],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 280, unit: 'ml' },
      { id: 'ing-coconut-water', qty: 80, unit: 'ml' },
      { id: 'ing-coconut-milk', qty: 20, unit: 'ml' },
      { id: 'ing-ice', qty: 75, unit: 'g' },
    ],
    flavouring: [],
    bottom_layer: [{ id: 'ing-konjac-jelly', qty: 35, unit: 'g' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 25, unit: 'g', notes: 'Broad cloud patches inside glass' }],
    topping: [{ id: 'ing-coconut-flakes', qty: 5, unit: 'g' }],
    substitutions: 'Plain cold water + 25 ml coconut milk works if coconut water isn’t on hand.',
    tips: 'Press flat spoonfuls of thick Greek yogurt onto the glass wall to create floating "clouds".',
    visual_spec: {
      shakeColorHex: '#D8C3AB',
      bottomLayerColorHex: '#EFEFEF',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['cornflakes'],
    },
  },
  {
    id: 'rec-30',
    name_en: 'Vanilla Mocha',
    name_zh: '香草摩卡',
    description:
      'Espresso-forward 2-scoop Café Latte softened by 1 scoop Vanilla and dark Dutch cocoa over black coffee jelly and crisp cacao nibs.',
    flavour_profile: 'Balanced café mocha—dark cocoa depth rounded out by sweet vanilla cream',
    category: 'Coffeehouse',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-chocolate'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 1 },
      { id: 'ing-f1-latte', qty: 2 },
    ],
    flavouring: [{ id: 'ing-cocoa', qty: 5, unit: 'g' }],
    bottom_layer: [{ id: 'ing-coffee-jelly', qty: 35, unit: 'g' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 18, unit: 'g' }],
    topping: [
      { id: 'ing-cacao-nibs', qty: 4, unit: 'g' },
      { id: 'ing-almonds', qty: 4, unit: 'g' },
    ],
    substitutions: 'Add 30g frozen banana for a creamier mocha frappe.',
    tips: '1 scoop Vanilla removes any bitterness from unsweetened cocoa without needing syrup.',
    visual_spec: {
      shakeColorHex: '#8C6D58',
      bottomLayerColorHex: '#3B261D',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['nuts', 'cocoa_dust'],
    },
  },
  {
    id: 'rec-31',
    name_en: 'Honey Oat Latte',
    name_zh: '蜂蜜燕麦拿铁',
    description:
      '2 scoops Vanilla + 1 scoop Café Latte blended with rolled oats and oat milk, poured into a glass traced with 5g floral rainforest honey.',
    flavour_profile: 'Wildflower honey aroma, creamy toasted oats, gentle morning coffee',
    category: 'Wellness Coffee',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-wellness'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 2 },
      { id: 'ing-f1-latte', qty: 1 },
    ],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 335, unit: 'ml' },
      { id: 'ing-oat-milk', qty: 45, unit: 'ml' },
      { id: 'ing-ice', qty: 65, unit: 'g' },
    ],
    flavouring: [{ id: 'ing-rolled-oats', qty: 14, unit: 'g' }],
    bottom_layer: [{ id: 'ing-chia-seeds', qty: 6, unit: 'g' }],
    glass_decoration: [{ id: 'ing-raw-honey', qty: 5, unit: 'g', notes: 'Fine golden honey spiral' }],
    topping: [
      { id: 'ing-cornflakes', qty: 5, unit: 'g' },
      { id: 'ing-rolled-oats', qty: 3, unit: 'g' },
    ],
    substitutions: 'Omit raw honey drizzle if you prefer zero added sweetener.',
    tips: 'Warm and comforting even with room-temperature water on cool mornings.',
    visual_spec: {
      shakeColorHex: '#E5D1B5',
      bottomLayerColorHex: '#4F4C4A',
      bottomLayerTexture: 'chia',
      swirlColorHex: '#E5A93B',
      swirlStyle: 'caramel_ring',
      toppingTokens: ['cornflakes'],
    },
  },
  {
    id: 'rec-32',
    name_en: 'Brown Sugar Soy Latte',
    name_zh: '黑糖豆乳拿铁',
    description:
      'Taiwanese-Malaysian café fusion: 1.5 Vanilla + 1.5 Café Latte blended with extra unsweetened soy milk over coffee jelly and a 5g Gula Melaka tiger-stripe swirl.',
    flavour_profile: 'Silky soy milk foam, smoky Gula Melaka molasses aroma, balanced latte',
    category: 'Asian Coffeehouse',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-asian', 'tag-dessert'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 1.5 },
      { id: 'ing-f1-latte', qty: 1.5 },
    ],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 320, unit: 'ml' },
      { id: 'ing-soy-milk', qty: 65, unit: 'ml' },
      { id: 'ing-ice', qty: 70, unit: 'g' },
    ],
    flavouring: [],
    bottom_layer: [{ id: 'ing-coffee-jelly', qty: 35, unit: 'g', notes: 'Light alternative to tapioca pearls!' }],
    glass_decoration: [{ id: 'ing-gula-melaka', qty: 5, unit: 'g', notes: 'Tiger-stripe brush inside glass' }],
    topping: [{ id: 'ing-brown-rice', qty: 5, unit: 'g', notes: 'Toasted rice puffs' }],
    substitutions: 'Konjac jelly pearls make an even closer visual double for boba at 8 kcal!',
    tips: 'Coffee jelly or konjac pearls give all the chew of brown-sugar boba without refined starch heavy calories.',
    visual_spec: {
      shakeColorHex: '#D4BEA7',
      bottomLayerColorHex: '#3B261D',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#5C3317',
      swirlStyle: 'caramel_ring',
      toppingTokens: ['cornflakes'],
    },
  },
  {
    id: 'rec-33',
    name_en: 'Vanilla Black Sesame',
    name_zh: '香草黑芝麻',
    description:
      'Mellow 2-scoop Vanilla + 1-scoop Café Latte blended with pure roasted black sesame over tender red beans—nutty, fragrant, and wonderfully smooth.',
    flavour_profile: 'Creamy vanilla halva-like sesame richness with a whisper of espresso',
    category: 'Asian Comfort',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-nut', 'tag-asian', 'tag-wellness'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 2 },
      { id: 'ing-f1-latte', qty: 1 },
    ],
    flavouring: [{ id: 'ing-black-sesame', qty: 9, unit: 'g' }],
    bottom_layer: [{ id: 'ing-red-beans', qty: 25, unit: 'g' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 20, unit: 'g' }],
    topping: [
      { id: 'ing-black-sesame', qty: 2, unit: 'g' },
      { id: 'ing-brown-rice', qty: 4, unit: 'g' },
    ],
    substitutions: 'Swap red beans for chia pudding if keeping carbs lower.',
    tips: '2 scoops Vanilla softens black sesame’s roasted edge into a dessert-like paste aroma.',
    visual_spec: {
      shakeColorHex: '#8E8884',
      bottomLayerColorHex: '#6E2E2B',
      bottomLayerTexture: 'beans',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['sesame', 'cornflakes'],
    },
  },
  {
    id: 'rec-34',
    name_en: 'Coffee Jelly Cream',
    name_zh: '咖啡冻奶昔',
    description:
      'Inspired by Japanese kissaten coffee jelly parfaits: cubes of dark espresso agar jelly suspended below a velvety 1.5 Vanilla + 1.5 Café Latte shake.',
    flavour_profile: 'Snappy bittersweet espresso jelly contrasting against sweet vanilla-latte cream',
    category: 'Japanese Café',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-asian', 'tag-dessert'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 1.5 },
      { id: 'ing-f1-latte', qty: 1.5 },
    ],
    flavouring: [],
    bottom_layer: [{ id: 'ing-coffee-jelly', qty: 50, unit: 'g', notes: 'Generous 1cm espresso jelly cubes' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 22, unit: 'g' }],
    topping: [
      { id: 'ing-coffee-jelly', qty: 15, unit: 'g', notes: '3 glossy cubes perched on foam' },
      { id: 'ing-cacao-nibs', qty: 3, unit: 'g' },
    ],
    substitutions: 'Switch to 2 Vanilla + 1 Café Latte for stronger colour contrast against dark jelly.',
    tips: 'Prepare a 500g tray of unsweetened agar coffee jelly on Sunday—it keeps 5 days in the fridge!',
    visual_spec: {
      shakeColorHex: '#D1BAA3',
      bottomLayerColorHex: '#2B1B14',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['wafer', 'sesame'],
    },
  },
  {
    id: 'rec-35',
    name_en: 'Almond Vanilla Latte',
    name_zh: '杏仁香草拿铁',
    description:
      '2 scoops Vanilla + 1 scoop Café Latte blended with unsweetened almond milk and natural almond butter, finished with crisp toasted almond flakes.',
    flavour_profile: 'Fragrant marzipan-like roasted almond, silky vanilla bean, light coffee finish',
    category: 'Coffeehouse',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-nut'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 2 },
      { id: 'ing-f1-latte', qty: 1 },
    ],
    base: [
      { id: 'ing-f3-protein', qty: 2, unit: 'scoop' },
      { id: 'ing-water', qty: 330, unit: 'ml' },
      { id: 'ing-almond-milk', qty: 50, unit: 'ml' },
      { id: 'ing-ice', qty: 70, unit: 'g' },
    ],
    flavouring: [{ id: 'ing-almond-butter', qty: 8, unit: 'g' }],
    bottom_layer: [{ id: 'ing-konjac-jelly', qty: 30, unit: 'g' }],
    glass_decoration: [{ id: 'ing-almond-butter', qty: 5, unit: 'g' }],
    topping: [{ id: 'ing-almonds', qty: 7, unit: 'g', notes: 'Golden toasted almond slices' }],
    substitutions: 'Cashew or peanut butter works if almond butter is out of stock.',
    tips: 'Dry-toast sliced almonds in a pan for 90 seconds until golden—the aroma transforms the entire glass.',
    visual_spec: {
      shakeColorHex: '#E0CCB4',
      bottomLayerColorHex: '#EFEFEF',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#B5835A',
      swirlStyle: 'caramel_ring',
      toppingTokens: ['nuts'],
    },
  },
  {
    id: 'rec-36',
    name_en: 'Sweet Potato Latte',
    name_zh: '番薯拿铁',
    description:
      'Korean Goguma Latte with a coffee twist: steamed honey sweet potato blended with 1.5 Vanilla + 1.5 Café Latte and dusted with Ceylon cinnamon.',
    flavour_profile: 'Honeyed roasted sweet potato, cozy autumn cinnamon, velvety café latte',
    category: 'Korean Café',
    prep_time: 7,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-asian', 'tag-wellness'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 1.5 },
      { id: 'ing-f1-latte', qty: 1.5 },
    ],
    flavouring: [
      { id: 'ing-orange-sweet-potato', qty: 55, unit: 'g', notes: 'Steamed Japanese/honey sweet potato' },
      { id: 'ing-cinnamon', qty: 0.5, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-orange-sweet-potato', qty: 20, unit: 'g', notes: 'Soft golden cubes' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 18, unit: 'g' }],
    topping: [
      { id: 'ing-almonds', qty: 5, unit: 'g' },
      { id: 'ing-cinnamon', qty: 0.3, unit: 'g' },
    ],
    substitutions: 'Purple sweet potato creates a gorgeous violet Goguma Latte variation!',
    tips: 'Roasting or air-frying the sweet potato caramelises its natural sugars even further.',
    visual_spec: {
      shakeColorHex: '#E2BD87',
      bottomLayerColorHex: '#D99B43',
      bottomLayerTexture: 'fruit_cubes',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['nuts', 'cocoa_dust'],
    },
  },
  {
    id: 'rec-37',
    name_en: 'Cinnamon Roll Shake',
    name_zh: '肉桂卷奶昔',
    description:
      'Fresh-baked Nordic cinnamon bun in a glass: 2 scoops Vanilla + 1 scoop Café Latte blended with light cream cheese Frosting notes, oats, and generous Ceylon cinnamon swirls.',
    flavour_profile: 'Cream-cheese frosting tang, warm bakery cinnamon swirl, sweet vanilla dough',
    category: 'Bakery & Seasonal',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-dessert', 'tag-seasonal'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 2 },
      { id: 'ing-f1-latte', qty: 1 },
    ],
    flavouring: [
      { id: 'ing-rolled-oats', qty: 12, unit: 'g' },
      { id: 'ing-cream-cheese', qty: 12, unit: 'g' },
      { id: 'ing-cinnamon', qty: 1.5, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-graham-cracker', qty: 5, unit: 'g' }],
    glass_decoration: [
      { id: 'ing-greek-yogurt', qty: 20, unit: 'g', notes: 'Cream cheese glaze swirl' },
      { id: 'ing-cinnamon', qty: 0.4, unit: 'g' },
    ],
    topping: [
      { id: 'ing-cornflakes', qty: 5, unit: 'g' },
      { id: 'ing-almonds', qty: 4, unit: 'g' },
    ],
    substitutions: 'Add 10g Medjool date if craving a sweeter brown-sugar cinnamon centre.',
    tips: 'Swirl Greek yogurt mixed with a pinch of cinnamon inside the glass for authentic cinnamon-roll spirals.',
    visual_spec: {
      shakeColorHex: '#E3CEB4',
      bottomLayerColorHex: '#C9A26B',
      bottomLayerTexture: 'oats',
      swirlColorHex: '#9C623E',
      swirlStyle: 'cocoa_drip',
      toppingTokens: ['cornflakes', 'nuts'],
    },
  },
  {
    id: 'rec-38',
    name_en: 'Chocolate Banana Cream',
    name_zh: '巧克力香蕉奶昔',
    description:
      '1 scoop Vanilla + 2 scoops Café Latte whipped with ripe banana and unsweetened cocoa into a velvety chocolate-banana café malt shake.',
    flavour_profile: 'Creamy chocolate-dipped banana, smooth mocha backbone, crisp cacao finish',
    category: 'Café Signature',
    prep_time: 5,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-chocolate', 'tag-fruit', 'tag-dessert'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 1 },
      { id: 'ing-f1-latte', qty: 2 },
    ],
    flavouring: [
      { id: 'ing-banana', qty: 55, unit: 'g' },
      { id: 'ing-cocoa', qty: 5, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-banana', qty: 20, unit: 'g' }],
    glass_decoration: [{ id: 'ing-greek-yogurt', qty: 20, unit: 'g' }],
    topping: [
      { id: 'ing-banana', qty: 15, unit: 'g' },
      { id: 'ing-cacao-nibs', qty: 4, unit: 'g' },
    ],
    substitutions: 'Add 8g peanut butter to turn it into a Chocolate-PB-Banana supreme.',
    tips: 'Frozen banana slices turn this blend thick enough to hold toppings effortlessly.',
    visual_spec: {
      shakeColorHex: '#846653',
      bottomLayerColorHex: '#EFE29C',
      bottomLayerTexture: 'fruit_cubes',
      swirlColorHex: '#FFFFFF',
      swirlStyle: 'yogurt_marble',
      toppingTokens: ['banana', 'wafer'],
    },
  },
  {
    id: 'rec-39',
    name_en: 'Biscoff Cheesecake Latte',
    name_zh: '焦糖饼干芝士拿铁',
    description:
      'Decadent café dessert glass: balanced 1.5 Vanilla + 1.5 Café Latte blended with light cream cheese, layered with yogurt & Biscoff ribbons, and crowned with a Lotus Biscoff biscuit.',
    flavour_profile: 'Tangy baked cheesecake, spiced speculoos caramel, balanced iced latte',
    category: 'Patisserie',
    prep_time: 7,
    difficulty: 'Moderate',
    tags: ['tag-coffee', 'tag-dessert'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 1.5 },
      { id: 'ing-f1-latte', qty: 1.5 },
    ],
    flavouring: [{ id: 'ing-cream-cheese', qty: 14, unit: 'g' }],
    bottom_layer: [{ id: 'ing-graham-cracker', qty: 6, unit: 'g', notes: 'Biscuit crust base' }],
    glass_decoration: [
      { id: 'ing-greek-yogurt', qty: 15, unit: 'g' },
      { id: 'ing-biscoff-spread', qty: 7, unit: 'g' },
    ],
    topping: [{ id: 'ing-biscoff-biscuit', qty: 1, unit: 'pc' }],
    substitutions: 'Use 30g strained Greek yogurt in place of cream cheese for an everyday lighter version.',
    tips: 'Alternate white yogurt streaks and amber Biscoff streaks along the glass for boutique patisserie contrast.',
    visual_spec: {
      shakeColorHex: '#D1B89E',
      bottomLayerColorHex: '#C9A26B',
      bottomLayerTexture: 'oats',
      swirlColorHex: '#C87D3B',
      swirlStyle: 'caramel_ring',
      toppingTokens: ['biscoff'],
    },
  },
  {
    id: 'rec-40',
    name_en: 'Salted Peanut Cream Latte',
    name_zh: '海盐花生拿铁',
    description:
      '1 scoop Vanilla + 2 scoops Café Latte blended with 100% natural roasted peanut butter and a pinch of flaky sea salt over dark coffee jelly.',
    flavour_profile: 'Savory-sweet salted peanut cream, bold roasted espresso, snappy coffee jelly',
    category: 'Coffeehouse',
    prep_time: 6,
    difficulty: 'Easy',
    tags: ['tag-coffee', 'tag-nut'],
    f1: [
      { id: 'ing-f1-vanilla', qty: 1 },
      { id: 'ing-f1-latte', qty: 2 },
    ],
    flavouring: [
      { id: 'ing-peanut-butter', qty: 12, unit: 'g' },
      { id: 'ing-sea-salt', qty: 0.4, unit: 'g' },
    ],
    bottom_layer: [{ id: 'ing-coffee-jelly', qty: 35, unit: 'g' }],
    glass_decoration: [
      { id: 'ing-peanut-butter', qty: 6, unit: 'g' },
      { id: 'ing-greek-yogurt', qty: 14, unit: 'g' },
    ],
    topping: [
      { id: 'ing-cornflakes', qty: 5, unit: 'g' },
      { id: 'ing-cacao-nibs', qty: 3, unit: 'g' },
    ],
    substitutions: 'Swap coffee jelly for konjac jelly cubes if caffeine-sensitive.',
    tips: 'Sea salt unlocks roasted umami in pure peanut butter without needing any added sugar.',
    visual_spec: {
      shakeColorHex: '#B89A7E',
      bottomLayerColorHex: '#3B261D',
      bottomLayerTexture: 'jelly',
      swirlColorHex: '#C68B59',
      swirlStyle: 'caramel_ring',
      toppingTokens: ['cornflakes', 'nuts'],
    },
  },
];

function generateStandardSteps(bp: RecipeSeedBlueprint): RecipeStep[] {
  const hasBottom = bp.bottom_layer.length > 0;
  const hasDeco = bp.glass_decoration.length > 0;
  const hasTopping = bp.topping.length > 0;

  const rawSteps: Array<{ instruction: string; duration_seconds: number | null }> = bp.customSteps
    ? bp.customSteps.map((s) => ({
        instruction: s.instruction,
        duration_seconds: s.duration_seconds ?? null,
      }))
    : [
        {
          instruction:
            'Measure your Formula 1 scoops, F3 Protein Powder, chilled liquids, and fresh ingredients. Chill a tall 450 ml footed glass.',
          duration_seconds: 60,
        },
        {
          instruction: hasBottom
            ? 'Spoon the prepared bottom layer neatly into the base of the tall glass, keeping the upper walls clean.'
            : 'Inspect the chilled footed glass base so it is clean and ready for layering.',
          duration_seconds: hasBottom ? 45 : null,
        },
        {
          instruction: hasDeco
            ? 'Using the back of a small café spoon, create artistic interior glass-wall swirls or press fruit slices flat against the glass.'
            : 'Lightly mist or chill the interior glass wall to preserve thick shake aeration.',
          duration_seconds: hasDeco ? 45 : null,
        },
        {
          instruction:
            'Pour cold water and base milk into the blender first, add Formula 1, F3, flavourings, and ice, then blend until thick, creamy, and micro-aerated.',
          duration_seconds: 40,
        },
        {
          instruction:
            'Pour the blended shake slowly down the centre of the glass so the bottom layer and wall marbling remain crisp and distinct.',
          duration_seconds: 20,
        },
        {
          instruction: hasTopping
            ? 'Arrange the toppings gently across the dense shake crown right before serving so crunchy elements stay crisp.'
            : 'Tap the glass lightly on a wooden coaster to settle the creamy foam crown.',
          duration_seconds: hasTopping ? 30 : null,
        },
        {
          instruction:
            'Place on a wooden coaster, snap a café photo if desired, and enjoy immediately while chilled and velvety.',
          duration_seconds: null,
        },
      ];

  return rawSteps.map((step, idx) => ({
    id: `${bp.id}-step-${idx + 1}`,
    recipe_id: bp.id,
    step_number: idx + 1,
    instruction: step.instruction,
    duration_seconds: step.duration_seconds,
    image_url: null,
  }));
}

export function buildInitialRecipesSeed(): {
  recipes: Recipe[];
  recipe_ingredients: RecipeIngredient[];
  recipe_steps: RecipeStep[];
  recipe_tags: RecipeTag[];
} {
  const recipes: Recipe[] = [];
  const recipe_ingredients: RecipeIngredient[] = [];
  const recipe_steps: RecipeStep[] = [];
  const recipe_tags: RecipeTag[] = [];

  BLUEPRINTS.forEach((bp, index) => {
    const createdDate = new Date(Date.UTC(2026, 11, 1, 8, index, 0)).toISOString();

    recipes.push({
      id: bp.id,
      user_id: LOCAL_USER_ID,
      name_en: bp.name_en,
      name_zh: bp.name_zh,
      description: bp.description,
      flavour_profile: bp.flavour_profile,
      category: bp.category,
      preparation_time: bp.prep_time,
      difficulty: bp.difficulty,
      servings: 1,
      status: 'published',
      is_creative_suggestion: true, // Strictly labeled as creative, untested recipe suggestions
      cover_image_id: null,
      parent_recipe_id: null,
      personal_notes: {
        tasting_notes: '',
        preparation_tips: bp.tips,
        substitutions: bp.substitutions,
        texture_adjustments: 'Add 30–50 ml extra cold water for a lighter sip, or 40g extra ice for spoonable thickness.',
        variations: '',
        improve_next_time: '',
      },
      visual_spec: bp.visual_spec,
      created_at: createdDate,
      updated_at: createdDate,
      archived_at: null,
    });

    let sortOrder = 1;
    const pushIng = (item: RawIngItem, component_type: RecipeComponentType) => {
      recipe_ingredients.push({
        id: `${bp.id}-ri-${sortOrder}`,
        recipe_id: bp.id,
        ingredient_id: item.id,
        component_type,
        quantity: item.qty,
        unit: item.unit,
        sort_order: sortOrder,
        notes: item.notes ?? null,
      });
      sortOrder += 1;
    };

    for (const f1 of bp.f1) {
      pushIng({ id: f1.id, qty: f1.qty, unit: 'scoop' }, 'f1_flavour');
    }

    const baseItems = bp.base ?? DEFAULT_BASE;
    for (const b of baseItems) {
      pushIng(b, 'base');
    }

    for (const flv of bp.flavouring) {
      pushIng(flv, 'flavouring');
    }

    for (const bot of bp.bottom_layer) {
      pushIng(bot, 'bottom_layer');
    }

    for (const dec of bp.glass_decoration) {
      pushIng(dec, 'glass_decoration');
    }

    for (const top of bp.topping) {
      pushIng(top, 'topping');
    }

    recipe_steps.push(...generateStandardSteps(bp));

    for (const tagId of bp.tags) {
      recipe_tags.push({
        recipe_id: bp.id,
        tag_id: tagId,
      });
    }
  });

  return {
    recipes,
    recipe_ingredients,
    recipe_steps,
    recipe_tags,
  };
}
