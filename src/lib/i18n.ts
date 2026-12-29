import { IngredientCategory, LanguageCode, RecipeComponentType } from './types';

export const CATEGORY_LABELS: Record<IngredientCategory, { en: string; zh: string }> = {
  f1_product: { en: 'Formula 1 Products', zh: 'Formula 1 奶昔粉' },
  protein_powder: { en: 'Protein Powders', zh: '蛋白质粉' },
  fruit: { en: 'Fruits', zh: '新鲜水果' },
  vegetable: { en: 'Vegetables & Roots', zh: '根茎与蔬菜' },
  dairy_alternative: { en: 'Dairy & Plant Milks', zh: '酸奶与植物奶' },
  grain: { en: 'Grains & Oats', zh: '谷物与燕麦' },
  nut_seed: { en: 'Nuts & Seeds', zh: '坚果与奇亚籽' },
  flavouring_powder: { en: 'Flavouring Powders & Spices', zh: '风味粉与香料' },
  jelly_bottom: { en: 'Jelly & Bottom Layers', zh: '冻类与杯底小料' },
  spread: { en: 'Spreads & Drizzle', zh: '坚果酱与挂壁抹酱' },
  topping: { en: 'Toppings & Biscuits', zh: '顶部装饰与脆片' },
  other: { en: 'Water, Ice & Pantry Basics', zh: '水、冰块与基础配料' },
};

export const COMPONENT_LABELS: Record<RecipeComponentType, { en: string; zh: string; letter: string }> = {
  f1_flavour: { letter: 'A1', en: 'Formula 1 Flavour Blend', zh: 'F1 奶昔口味配比' },
  base: { letter: 'A2', en: 'Shake Base', zh: '奶昔基底 (F3 / 水 / 植物奶)' },
  flavouring: { letter: 'B', en: 'Flavouring Ingredients (Blended)', zh: '搅打风味食材' },
  bottom_layer: { letter: 'C', en: 'Bottom Layer', zh: '杯底层次小料' },
  glass_decoration: { letter: 'D', en: 'Glass Wall Decoration', zh: '挂壁装饰与果片' },
  topping: { letter: 'E', en: 'Toppings', zh: '顶部装饰' },
};

export const NAV_LABELS = {
  home: { en: 'Home', zh: '今日咖啡馆' },
  recipes: { en: 'Recipe Library', zh: '食谱馆' },
  builder: { en: 'Shake Lab', zh: '特调实验室' },
  journal: { en: 'My Journal', zh: '早餐手帐' },
  planner: { en: 'Meal Planner', zh: '早餐计划' },
  pantry: { en: 'Pantry', zh: '食材库' },
  shopping: { en: 'Shopping List', zh: '采购清单' },
  analytics: { en: 'Analytics', zh: '习惯洞察' },
  settings: { en: 'Settings', zh: '偏好设置' },
  logShake: { en: 'Log a Shake', zh: '记录一杯奶昔' },
};

export const CAFE_ROTATING_MESSAGES: Array<{ en: string; zh: string }> = [
  {
    en: 'A chilled footed glass, soft morning daylight, and a little happiness in every sip.',
    zh: '冰镇高脚杯与清晨自然光，每一口都是微小的幸福。',
  },
  {
    en: 'Tip: Swirl thick Greek yogurt along a chilled glass wall before pouring for crisp café marbling.',
    zh: '小贴士：倒入奶昔前先在冰镇杯壁抹上希腊酸奶，轻松做出咖啡馆大理石挂壁。',
  },
  {
    en: 'Mix Vanilla and Café Latte in 0.5-scoop steps to craft your signature house blend.',
    zh: '以 0.5 勺为单位自由混搭香草与拿铁 F1，调配专属你的主理人配方。',
  },
  {
    en: 'Add crunchy cornflakes or biscuits right before serving so your crown stays crisp.',
    zh: '享用前最后一刻再放上玉米脆片或焦糖饼干，留住最佳酥脆层次。',
  },
];

export function tText(lang: LanguageCode, en: string, zh: string): string {
  return lang === 'zh' ? zh : en;
}
