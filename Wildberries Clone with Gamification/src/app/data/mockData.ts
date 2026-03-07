export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export const RARITY_CONFIG: Record<Rarity, { label: string; color: string; bg: string; border: string; weight: number }> = {
  common:    { label: 'Обычный',     color: '#9ca3af', bg: '#1f2937', border: '#374151', weight: 60 },
  uncommon:  { label: 'Необычный',   color: '#22c55e', bg: '#14532d', border: '#16a34a', weight: 25 },
  rare:      { label: 'Редкий',      color: '#60a5fa', bg: '#1e3a5f', border: '#3b82f6', weight: 10 },
  epic:      { label: 'Эпический',   color: '#c084fc', bg: '#3b0764', border: '#a855f7', weight: 4  },
  legendary: { label: 'Легендарный', color: '#fbbf24', bg: '#451a03', border: '#f59e0b', weight: 1  },
};

export interface Product {
  id: string;
  name: string;
  brand: string;
  price: number;
  originalPrice?: number;
  rating: number;
  reviews: number;
  image: string;
  category: string;
  badge?: string;
}

export interface Prize {
  id: string;
  name: string;
  rarity: Rarity;
  value: number;
  type: 'product' | 'coupon' | 'coins';
  image?: string;
  emoji?: string;
}

export interface WBCase {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  gradient: string;
  glowColor: string;
  accentColor: string;
  iconEmoji: string;
  prizes: Prize[];
}

export const products: Product[] = [
  {
    id: '1',
    name: 'Смартфон Ultra Pro 256GB',
    brand: 'TechPlus',
    price: 64990,
    originalPrice: 84990,
    rating: 4.8,
    reviews: 3421,
    image: 'https://images.unsplash.com/photo-1759588071782-b2091e07d737?w=500',
    category: 'Электроника',
    badge: 'Хит',
  },
  {
    id: '2',
    name: 'Ноутбук SlimBook 15" i7',
    brand: 'CompuMax',
    price: 89990,
    originalPrice: 109990,
    rating: 4.7,
    reviews: 1876,
    image: 'https://images.unsplash.com/photo-1770278932445-f92d8871f018?w=500',
    category: 'Электроника',
    badge: 'Акция',
  },
  {
    id: '3',
    name: 'Наушники Premium ANC',
    brand: 'SoundMax',
    price: 12490,
    originalPrice: 17990,
    rating: 4.9,
    reviews: 5632,
    image: 'https://images.unsplash.com/photo-1765279360461-e6b8199b906c?w=500',
    category: 'Электроника',
    badge: 'Хит',
  },
  {
    id: '4',
    name: 'Платье вечернее Luxe',
    brand: 'ModaStyle',
    price: 4990,
    originalPrice: 7990,
    rating: 4.5,
    reviews: 892,
    image: 'https://images.unsplash.com/photo-1763771444851-4fa902534f04?w=500',
    category: 'Одежда',
    badge: 'Новинка',
  },
  {
    id: '5',
    name: 'Кроссовки беговые Air+',
    brand: 'SportRun',
    price: 7490,
    originalPrice: 9990,
    rating: 4.6,
    reviews: 2341,
    image: 'https://images.unsplash.com/photo-1761575074217-f6049a1cb0df?w=500',
    category: 'Обувь',
    badge: 'Акция',
  },
  {
    id: '6',
    name: 'Умные часы SmartWatch Pro',
    brand: 'TimeX',
    price: 24990,
    originalPrice: 34990,
    rating: 4.4,
    reviews: 1123,
    image: 'https://images.unsplash.com/photo-1762331209443-5622649215e8?w=500',
    category: 'Электроника',
    badge: 'Хит',
  },
  {
    id: '7',
    name: 'Куртка горнолыжная Ski Pro',
    brand: 'AlpineGear',
    price: 8990,
    originalPrice: 14990,
    rating: 4.7,
    reviews: 654,
    image: 'https://images.unsplash.com/photo-1559278092-640149b5a287?w=500',
    category: 'Одежда',
  },
  {
    id: '8',
    name: 'Набор косметики Beauty Box',
    brand: 'GlowLab',
    price: 3490,
    originalPrice: 4990,
    rating: 4.8,
    reviews: 4521,
    image: 'https://images.unsplash.com/photo-1600417098578-1e858e93dc88?w=500',
    category: 'Красота',
    badge: 'Хит',
  },
  {
    id: '9',
    name: 'Диван угловой Comfy Max',
    brand: 'HomeStyle',
    price: 49990,
    originalPrice: 69990,
    rating: 4.3,
    reviews: 312,
    image: 'https://images.unsplash.com/photo-1567016546367-c27a0d56712e?w=500',
    category: 'Дом',
    badge: 'Акция',
  },
  {
    id: '10',
    name: 'Смартфон Lite 128GB',
    brand: 'TechPlus',
    price: 24990,
    originalPrice: 31990,
    rating: 4.5,
    reviews: 2187,
    image: 'https://images.unsplash.com/photo-1759588071782-b2091e07d737?w=500',
    category: 'Электроника',
  },
  {
    id: '11',
    name: 'Кроссовки Urban Style',
    brand: 'UrbanStep',
    price: 5490,
    rating: 4.4,
    reviews: 987,
    image: 'https://images.unsplash.com/photo-1761575074217-f6049a1cb0df?w=500',
    category: 'Обувь',
    badge: 'Новинка',
  },
  {
    id: '12',
    name: 'Наушники Wireless Buds',
    brand: 'SoundMax',
    price: 6990,
    originalPrice: 9990,
    rating: 4.6,
    reviews: 3211,
    image: 'https://images.unsplash.com/photo-1765279360461-e6b8199b906c?w=500',
    category: 'Электроника',
  },
];

const PHONE_IMG = 'https://images.unsplash.com/photo-1759588071782-b2091e07d737?w=300';
const LAPTOP_IMG = 'https://images.unsplash.com/photo-1770278932445-f92d8871f018?w=300';
const HEADPHONES_IMG = 'https://images.unsplash.com/photo-1765279360461-e6b8199b906c?w=300';
const WATCH_IMG = 'https://images.unsplash.com/photo-1762331209443-5622649215e8?w=300';
const SNEAKERS_IMG = 'https://images.unsplash.com/photo-1761575074217-f6049a1cb0df?w=300';
const JACKET_IMG = 'https://images.unsplash.com/photo-1559278092-640149b5a287?w=300';
const COSMETICS_IMG = 'https://images.unsplash.com/photo-1600417098578-1e858e93dc88?w=300';
const FASHION_IMG = 'https://images.unsplash.com/photo-1763771444851-4fa902534f04?w=300';

export const wbCases: WBCase[] = [
  {
    id: 'starter',
    name: 'Стартовый',
    subtitle: 'Для новичков',
    price: 99,
    gradient: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
    glowColor: 'rgba(124, 58, 237, 0.6)',
    accentColor: '#7c3aed',
    iconEmoji: '🎁',
    prizes: [
      { id: 's1', name: 'Скидка 5%', rarity: 'common', value: 50, type: 'coupon', emoji: '🎫' },
      { id: 's2', name: '+100 монет', rarity: 'common', value: 100, type: 'coins', emoji: '🪙' },
      { id: 's3', name: '+200 монет', rarity: 'uncommon', value: 200, type: 'coins', emoji: '🪙' },
      { id: 's4', name: 'Скидка 15%', rarity: 'uncommon', value: 150, type: 'coupon', emoji: '🎫' },
      { id: 's5', name: 'Наушники Lite', rarity: 'rare', value: 2990, type: 'product', image: HEADPHONES_IMG },
      { id: 's6', name: 'Набор косметики', rarity: 'epic', value: 3490, type: 'product', image: COSMETICS_IMG },
    ],
  },
  {
    id: 'bronze',
    name: 'Бронзовый',
    subtitle: 'Неплохие призы',
    price: 299,
    gradient: 'linear-gradient(135deg, #92400e 0%, #d97706 100%)',
    glowColor: 'rgba(217, 119, 6, 0.6)',
    accentColor: '#d97706',
    iconEmoji: '🥉',
    prizes: [
      { id: 'b1', name: 'Скидка 10%', rarity: 'common', value: 100, type: 'coupon', emoji: '🎫' },
      { id: 'b2', name: '+150 монет', rarity: 'common', value: 150, type: 'coins', emoji: '🪙' },
      { id: 'b3', name: 'Набор косметики', rarity: 'uncommon', value: 3490, type: 'product', image: COSMETICS_IMG },
      { id: 'b4', name: 'Скидка 20%', rarity: 'uncommon', value: 200, type: 'coupon', emoji: '🎫' },
      { id: 'b5', name: 'Наушники Pro', rarity: 'rare', value: 6990, type: 'product', image: HEADPHONES_IMG },
      { id: 'b6', name: 'Кроссовки Urban', rarity: 'epic', value: 7490, type: 'product', image: SNEAKERS_IMG },
    ],
  },
  {
    id: 'silver',
    name: 'Серебряный',
    subtitle: 'Ценные призы',
    price: 599,
    gradient: 'linear-gradient(135deg, #1e3a5f 0%, #60a5fa 100%)',
    glowColor: 'rgba(96, 165, 250, 0.6)',
    accentColor: '#60a5fa',
    iconEmoji: '🥈',
    prizes: [
      { id: 'si1', name: 'Скидка 15%', rarity: 'common', value: 150, type: 'coupon', emoji: '🎫' },
      { id: 'si2', name: '+200 монет', rarity: 'common', value: 200, type: 'coins', emoji: '🪙' },
      { id: 'si3', name: 'Умные часы', rarity: 'rare', value: 12490, type: 'product', image: WATCH_IMG },
      { id: 'si4', name: 'Скидка 25%', rarity: 'uncommon', value: 250, type: 'coupon', emoji: '🎫' },
      { id: 'si5', name: 'Куртка Ski Pro', rarity: 'rare', value: 8990, type: 'product', image: JACKET_IMG },
      { id: 'si6', name: 'Смартфон Lite', rarity: 'epic', value: 24990, type: 'product', image: PHONE_IMG },
    ],
  },
  {
    id: 'gold',
    name: 'Золотой',
    subtitle: 'Премиум призы',
    price: 1499,
    gradient: 'linear-gradient(135deg, #78350f 0%, #fbbf24 100%)',
    glowColor: 'rgba(251, 191, 36, 0.7)',
    accentColor: '#fbbf24',
    iconEmoji: '🥇',
    prizes: [
      { id: 'g1', name: 'Скидка 20%', rarity: 'common', value: 200, type: 'coupon', emoji: '🎫' },
      { id: 'g2', name: '+300 монет', rarity: 'uncommon', value: 300, type: 'coins', emoji: '🪙' },
      { id: 'g3', name: 'SmartWatch Pro', rarity: 'rare', value: 24990, type: 'product', image: WATCH_IMG },
      { id: 'g4', name: 'Ноутбук SlimBook', rarity: 'epic', value: 89990, type: 'product', image: LAPTOP_IMG },
      { id: 'g5', name: 'Смартфон Ultra', rarity: 'epic', value: 64990, type: 'product', image: PHONE_IMG },
      { id: 'g6', name: 'Скидка 40%', rarity: 'uncommon', value: 400, type: 'coupon', emoji: '🎫' },
    ],
  },
  {
    id: 'platinum',
    name: 'Платиновый',
    subtitle: 'Легендарные призы',
    price: 2999,
    gradient: 'linear-gradient(135deg, #1a0533 0%, #9b30ff 50%, #e879f9 100%)',
    glowColor: 'rgba(155, 48, 255, 0.8)',
    accentColor: '#9b30ff',
    iconEmoji: '💎',
    prizes: [
      { id: 'p1', name: 'Скидка 30%', rarity: 'uncommon', value: 300, type: 'coupon', emoji: '🎫' },
      { id: 'p2', name: 'Ноутбук Pro', rarity: 'epic', value: 89990, type: 'product', image: LAPTOP_IMG },
      { id: 'p3', name: 'Смартфон Ultra', rarity: 'rare', value: 64990, type: 'product', image: PHONE_IMG },
      { id: 'p4', name: 'Скидка 50%', rarity: 'rare', value: 500, type: 'coupon', emoji: '🎫' },
      { id: 'p5', name: '+1000 монет', rarity: 'uncommon', value: 1000, type: 'coins', emoji: '🪙' },
      { id: 'p6', name: 'MacBook Pro M3', rarity: 'legendary', value: 199990, type: 'product', image: LAPTOP_IMG },
    ],
  },
];

export function selectWeightedPrize(prizes: Prize[]): Prize {
  const total = prizes.reduce((sum, p) => sum + RARITY_CONFIG[p.rarity].weight, 0);
  let rand = Math.random() * total;
  for (const prize of prizes) {
    rand -= RARITY_CONFIG[prize.rarity].weight;
    if (rand <= 0) return prize;
  }
  return prizes[prizes.length - 1];
}

export function generateReel(selectedPrize: Prize, allPrizes: Prize[], size = 27, prizeIndex = 21): Prize[] {
  return Array.from({ length: size }, (_, i) =>
    i === prizeIndex ? selectedPrize : allPrizes[Math.floor(Math.random() * allPrizes.length)]
  );
}

export const categories = [
  { id: 'all', name: 'Все', emoji: '🛍️' },
  { id: 'electronics', name: 'Электроника', emoji: '📱' },
  { id: 'clothing', name: 'Одежда', emoji: '👗' },
  { id: 'shoes', name: 'Обувь', emoji: '👟' },
  { id: 'beauty', name: 'Красота', emoji: '💄' },
  { id: 'home', name: 'Дом', emoji: '🏠' },
  { id: 'sports', name: 'Спорт', emoji: '⚽' },
  { id: 'kids', name: 'Детям', emoji: '🧸' },
  { id: 'food', name: 'Еда', emoji: '🍎' },
  { id: 'pets', name: 'Животным', emoji: '🐾' },
];
