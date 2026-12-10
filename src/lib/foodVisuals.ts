export interface DishVisualSpec {
  fallbackImage: string;
  origin: string;
  baseScale: number;
  filter?: string;
}

const IMG_IDLI_VADA = '/src/assets/images/food_idli_vada_1796725319833.jpg';
const IMG_DOSA = '/src/assets/images/dish_ghee_dosa_1796720618662.jpg';
const IMG_THALI = '/src/assets/images/food_indian_thali_1796725318736.jpg';
const IMG_CHAI = '/src/assets/images/dish_masala_chai_1796720619490.jpg';
const IMG_RICE = '/src/assets/images/dish_paneer_bowl_1796720617415.jpg';
const IMG_JUICES = '/src/assets/images/food_fruit_juices_1796725320559.jpg';
const IMG_SHAKES = '/src/assets/images/food_oreo_milkshake_1796725319799.jpg';
const IMG_MOCKTAIL = '/src/assets/images/dish_cold_brew_1796720618668.jpg';
const IMG_SNACKS_WRAPS = '/src/assets/images/food_snacks_wraps_1796725319284.jpg';
const IMG_SANDWICH = '/src/assets/images/dish_mushroom_brioche_1796720619037.jpg';
const IMG_PIZZA_BURGER_MAGGIE = '/src/assets/images/food_pizza_burger_maggie_1796725320901.jpg';

const ITEM_SPECS: Record<string, DishVisualSpec> = {
  // Breakfast
  'agm-01': { fallbackImage: IMG_IDLI_VADA, origin: '32% 55%', baseScale: 1.32 },
  'agm-02': { fallbackImage: IMG_DOSA, origin: '42% 55%', baseScale: 1.05 },
  'agm-03': { fallbackImage: IMG_DOSA, origin: '35% 58%', baseScale: 1.12 },
  'agm-04': { fallbackImage: IMG_DOSA, origin: '50% 52%', baseScale: 1.08, filter: 'saturate(1.05)' },
  'agm-05': { fallbackImage: IMG_DOSA, origin: '48% 58%', baseScale: 1.15, filter: 'contrast(1.04)' },
  'agm-06': { fallbackImage: IMG_THALI, origin: '50% 48%', baseScale: 1.38 },
  'agm-07': { fallbackImage: IMG_THALI, origin: '55% 42%', baseScale: 1.45, filter: 'saturate(1.06)' },
  'agm-08': { fallbackImage: IMG_IDLI_VADA, origin: '56% 40%', baseScale: 1.15 },
  'agm-09': { fallbackImage: IMG_RICE, origin: '45% 52%', baseScale: 1.12 },
  'agm-10': { fallbackImage: IMG_IDLI_VADA, origin: '48% 60%', baseScale: 1.22 },
  'agm-11': { fallbackImage: IMG_IDLI_VADA, origin: '42% 45%', baseScale: 1.18 },
  'agm-12': { fallbackImage: IMG_IDLI_VADA, origin: '68% 42%', baseScale: 1.25, filter: 'saturate(1.12)' },
  'agm-13': { fallbackImage: IMG_IDLI_VADA, origin: '64% 72%', baseScale: 1.45 },

  // Beverages
  'agm-14': { fallbackImage: IMG_CHAI, origin: '52% 55%', baseScale: 1.08 },
  'agm-15': { fallbackImage: IMG_CHAI, origin: '50% 52%', baseScale: 1.16, filter: 'contrast(1.06)' },
  'agm-16': { fallbackImage: IMG_CHAI, origin: '48% 48%', baseScale: 1.14, filter: 'sepia(0.08)' },
  'agm-17': { fallbackImage: IMG_CHAI, origin: '54% 50%', baseScale: 1.12, filter: 'brightness(1.04)' },
  'agm-18': { fallbackImage: IMG_CHAI, origin: '50% 54%', baseScale: 1.18, filter: 'saturate(1.1)' },
  'agm-19': { fallbackImage: IMG_CHAI, origin: '50% 48%', baseScale: 1.1, filter: 'brightness(1.06) saturate(0.9)' },
  'agm-20': { fallbackImage: IMG_CHAI, origin: '52% 52%', baseScale: 1.15, filter: 'contrast(1.04)' },
  'agm-21': { fallbackImage: IMG_CHAI, origin: '46% 52%', baseScale: 1.05 },

  // Meals
  'agm-22': { fallbackImage: IMG_THALI, origin: '24% 64%', baseScale: 1.22 },
  'agm-23': { fallbackImage: IMG_THALI, origin: '28% 58%', baseScale: 1.32 },
  'agm-24': { fallbackImage: IMG_THALI, origin: '54% 46%', baseScale: 1.35 },
  'agm-25': { fallbackImage: IMG_THALI, origin: '76% 42%', baseScale: 1.35 },

  // Rice
  'agm-26': { fallbackImage: IMG_RICE, origin: '45% 58%', baseScale: 1.12 },
  'agm-27': { fallbackImage: IMG_RICE, origin: '50% 52%', baseScale: 1.06, filter: 'saturate(1.12)' },
  'agm-28': { fallbackImage: IMG_RICE, origin: '36% 58%', baseScale: 1.18, filter: 'brightness(1.04)' },
  'agm-29': { fallbackImage: IMG_RICE, origin: '55% 55%', baseScale: 1.15, filter: 'contrast(1.05)' },
  'agm-30': { fallbackImage: IMG_RICE, origin: '48% 50%', baseScale: 1.04 },
  'agm-31': { fallbackImage: IMG_RICE, origin: '60% 54%', baseScale: 1.14, filter: 'saturate(1.15)' },
  'agm-32': { fallbackImage: IMG_RICE, origin: '42% 56%', baseScale: 1.16, filter: 'brightness(1.03)' },
  'agm-33': { fallbackImage: IMG_RICE, origin: '54% 48%', baseScale: 1.12, filter: 'contrast(1.08) saturate(1.15)' },

  // Fruit Juice
  'agm-34': { fallbackImage: IMG_JUICES, origin: '22% 55%', baseScale: 1.52 },
  'agm-35': { fallbackImage: IMG_JUICES, origin: '50% 56%', baseScale: 1.5, filter: 'brightness(1.05)' },
  'agm-36': { fallbackImage: IMG_JUICES, origin: '78% 56%', baseScale: 1.48, filter: 'saturate(0.95)' },
  'agm-37': { fallbackImage: IMG_JUICES, origin: '48% 54%', baseScale: 1.48, filter: 'sepia(0.18) brightness(0.96)' },
  'agm-38': { fallbackImage: IMG_JUICES, origin: '28% 56%', baseScale: 1.45, filter: 'hue-rotate(-8deg) saturate(1.1)' },
  'agm-39': { fallbackImage: IMG_JUICES, origin: '82% 52%', baseScale: 1.54 },
  'agm-40': { fallbackImage: IMG_JUICES, origin: '20% 52%', baseScale: 1.48, filter: 'brightness(1.03)' },
  'agm-41': { fallbackImage: IMG_JUICES, origin: '50% 52%', baseScale: 1.54, filter: 'saturate(1.12)' },

  // Milk Shake
  'agm-42': { fallbackImage: IMG_MOCKTAIL, origin: '50% 50%', baseScale: 1.12 },
  'agm-43': { fallbackImage: IMG_SHAKES, origin: '36% 48%', baseScale: 1.46 },
  'agm-44': { fallbackImage: IMG_SHAKES, origin: '38% 52%', baseScale: 1.5, filter: 'contrast(1.05)' },
  'agm-45': { fallbackImage: IMG_SHAKES, origin: '68% 48%', baseScale: 1.46 },
  'agm-46': { fallbackImage: IMG_SHAKES, origin: '66% 52%', baseScale: 1.48, filter: 'hue-rotate(-25deg) saturate(1.15)' },
  'agm-47': { fallbackImage: IMG_SHAKES, origin: '68% 54%', baseScale: 1.45, filter: 'brightness(1.04)' },
  'agm-48': { fallbackImage: IMG_SHAKES, origin: '35% 54%', baseScale: 1.52, filter: 'sepia(0.15) contrast(1.06)' },

  // Mocktails
  'agm-49': { fallbackImage: IMG_MOCKTAIL, origin: '50% 52%', baseScale: 1.18, filter: 'hue-rotate(15deg)' },
  'agm-50': { fallbackImage: IMG_JUICES, origin: '24% 52%', baseScale: 1.46, filter: 'saturate(1.12)' },
  'agm-51': { fallbackImage: IMG_MOCKTAIL, origin: '52% 48%', baseScale: 1.14, filter: 'brightness(1.05)' },
  'agm-52': { fallbackImage: IMG_MOCKTAIL, origin: '50% 50%', baseScale: 1.05 },
  'agm-53': { fallbackImage: IMG_MOCKTAIL, origin: '48% 54%', baseScale: 1.2, filter: 'hue-rotate(-30deg) contrast(1.08)' },

  // Snacks
  'agm-54': { fallbackImage: IMG_SNACKS_WRAPS, origin: '85% 74%', baseScale: 1.56 },
  'agm-55': { fallbackImage: IMG_SNACKS_WRAPS, origin: '72% 24%', baseScale: 1.58 },
  'agm-56': { fallbackImage: IMG_SNACKS_WRAPS, origin: '34% 55%', baseScale: 1.38 },
  'agm-57': { fallbackImage: IMG_SNACKS_WRAPS, origin: '42% 58%', baseScale: 1.42, filter: 'saturate(1.08)' },
  'agm-58': { fallbackImage: IMG_IDLI_VADA, origin: '62% 72%', baseScale: 1.44 },
  'agm-59': { fallbackImage: IMG_SNACKS_WRAPS, origin: '68% 28%', baseScale: 1.46 },
  'agm-60': { fallbackImage: IMG_SNACKS_WRAPS, origin: '64% 32%', baseScale: 1.44 },

  // Sandwich
  'agm-61': { fallbackImage: IMG_SANDWICH, origin: '52% 52%', baseScale: 1.08 },
  'agm-62': { fallbackImage: IMG_SANDWICH, origin: '46% 54%', baseScale: 1.14, filter: 'saturate(1.08)' },
  'agm-63': { fallbackImage: IMG_SANDWICH, origin: '58% 56%', baseScale: 1.16, filter: 'brightness(1.04)' },
  'agm-64': { fallbackImage: IMG_SANDWICH, origin: '48% 50%', baseScale: 1.04 },
  'agm-65': { fallbackImage: IMG_SANDWICH, origin: '55% 50%', baseScale: 1.14 },
  'agm-66': { fallbackImage: IMG_SANDWICH, origin: '50% 54%', baseScale: 1.18, filter: 'contrast(1.05)' },
  'agm-67': { fallbackImage: IMG_SANDWICH, origin: '44% 52%', baseScale: 1.16, filter: 'saturate(1.12)' },
  'agm-68': { fallbackImage: IMG_SANDWICH, origin: '38% 58%', baseScale: 1.12 },

  // Rolls & Wraps
  'agm-69': { fallbackImage: IMG_SNACKS_WRAPS, origin: '30% 56%', baseScale: 1.44 },
  'agm-70': { fallbackImage: IMG_SNACKS_WRAPS, origin: '32% 54%', baseScale: 1.48 },
  'agm-71': { fallbackImage: IMG_SNACKS_WRAPS, origin: '34% 58%', baseScale: 1.46, filter: 'contrast(1.05)' },
  'agm-72': { fallbackImage: IMG_SNACKS_WRAPS, origin: '28% 52%', baseScale: 1.42 },
  'agm-73': { fallbackImage: IMG_SNACKS_WRAPS, origin: '36% 54%', baseScale: 1.46, filter: 'brightness(1.03)' },
  'agm-74': { fallbackImage: IMG_SNACKS_WRAPS, origin: '32% 56%', baseScale: 1.5, filter: 'saturate(1.08)' },

  // Pizza
  'agm-75': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '22% 74%', baseScale: 1.52 },
  'agm-76': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '20% 70%', baseScale: 1.56 },
  'agm-77': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '24% 72%', baseScale: 1.54, filter: 'saturate(1.06)' },
  'agm-78': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '26% 76%', baseScale: 1.56, filter: 'brightness(1.04)' },
  'agm-79': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '18% 72%', baseScale: 1.52, filter: 'contrast(1.05)' },
  'agm-80': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '24% 68%', baseScale: 1.55 },
  'agm-81': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '22% 72%', baseScale: 1.58, filter: 'saturate(1.1)' },
  'agm-82': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '20% 76%', baseScale: 1.54 },
  'agm-83': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '23% 70%', baseScale: 1.56, filter: 'contrast(1.06)' },

  // Burgers
  'agm-84': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '66% 28%', baseScale: 1.54 },
  'agm-85': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '64% 32%', baseScale: 1.56 },
  'agm-86': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '68% 30%', baseScale: 1.52, filter: 'saturate(1.06)' },
  'agm-87': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '66% 34%', baseScale: 1.56, filter: 'brightness(1.03)' },
  'agm-88': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '65% 28%', baseScale: 1.58, filter: 'contrast(1.06)' },

  // Maggie
  'agm-89': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '84% 72%', baseScale: 1.58 },
  'agm-90': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '82% 70%', baseScale: 1.62, filter: 'brightness(1.04)' },
  'agm-91': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '86% 74%', baseScale: 1.6, filter: 'contrast(1.06)' },
  'agm-92': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '84% 76%', baseScale: 1.62, filter: 'saturate(1.14)' },
  'agm-93': { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '80% 72%', baseScale: 1.56 },
};

const CATEGORY_FALLBACK: Record<string, DishVisualSpec> = {
  Breakfast: { fallbackImage: IMG_IDLI_VADA, origin: '50% 50%', baseScale: 1.05 },
  Beverages: { fallbackImage: IMG_CHAI, origin: '50% 50%', baseScale: 1.05 },
  Meals: { fallbackImage: IMG_THALI, origin: '50% 50%', baseScale: 1.05 },
  Rice: { fallbackImage: IMG_RICE, origin: '50% 50%', baseScale: 1.05 },
  'Fruit Juice': { fallbackImage: IMG_JUICES, origin: '50% 50%', baseScale: 1.05 },
  'Milk Shake': { fallbackImage: IMG_SHAKES, origin: '50% 50%', baseScale: 1.05 },
  Mocktails: { fallbackImage: IMG_MOCKTAIL, origin: '50% 50%', baseScale: 1.05 },
  Snacks: { fallbackImage: IMG_SNACKS_WRAPS, origin: '50% 50%', baseScale: 1.05 },
  Sandwich: { fallbackImage: IMG_SANDWICH, origin: '50% 50%', baseScale: 1.05 },
  'Rolls & Wraps': { fallbackImage: IMG_SNACKS_WRAPS, origin: '32% 55%', baseScale: 1.44 },
  Pizza: { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '22% 72%', baseScale: 1.52 },
  Burgers: { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '66% 30%', baseScale: 1.54 },
  Maggie: { fallbackImage: IMG_PIZZA_BURGER_MAGGIE, origin: '84% 72%', baseScale: 1.58 },
};

export function getDishVisualSpec(itemId?: string, category?: string): DishVisualSpec {
  if (itemId && ITEM_SPECS[itemId]) {
    return ITEM_SPECS[itemId];
  }
  if (category && CATEGORY_FALLBACK[category]) {
    return CATEGORY_FALLBACK[category];
  }
  return { fallbackImage: IMG_THALI, origin: '50% 50%', baseScale: 1 };
}
