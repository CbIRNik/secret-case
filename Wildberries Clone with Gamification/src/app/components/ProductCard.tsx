import { Star, Heart, ShoppingCart, Zap } from 'lucide-react';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { useApp } from '../context/AppContext';
import type { Product } from '../data/mockData';
import { ImageWithFallback } from './figma/ImageWithFallback';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export function ProductCard({ product, compact = false }: ProductCardProps) {
  const { addToCart, toggleWishlist, wishlist } = useApp();
  const isWishlisted = wishlist.includes(product.id);
  const discount = product.originalPrice
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : null;

  const badgeColors: Record<string, string> = {
    'Хит': 'bg-rose-600 text-white',
    'Новинка': 'bg-emerald-600 text-white',
    'Акция': 'bg-violet-600 text-white',
  };

  return (
    <div className="group bg-white rounded-xl border border-gray-100 overflow-hidden hover:shadow-xl hover:shadow-violet-100 transition-all duration-300 hover:-translate-y-1 flex flex-col">
      {/* Image */}
      <div className="relative overflow-hidden bg-gray-50" style={{ height: compact ? '160px' : '220px' }}>
        <ImageWithFallback
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {/* Badges */}
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {discount && (
            <span className="text-white text-xs px-2 py-0.5 rounded-full" style={{ background: '#9b30ff', fontSize: '11px' }}>
              -{discount}%
            </span>
          )}
          {product.badge && (
            <span className={`text-xs px-2 py-0.5 rounded-full ${badgeColors[product.badge] || 'bg-gray-700 text-white'}`} style={{ fontSize: '11px' }}>
              {product.badge}
            </span>
          )}
        </div>
        {/* Wishlist */}
        <button
          onClick={() => toggleWishlist(product.id)}
          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-all hover:scale-110"
        >
          <Heart
            className="w-4 h-4 transition-colors"
            fill={isWishlisted ? '#f43f5e' : 'none'}
            stroke={isWishlisted ? '#f43f5e' : '#6b7280'}
          />
        </button>
        {/* Quick buy */}
        <div className="absolute bottom-0 left-0 right-0 opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0 p-2">
          <Button
            onClick={() => addToCart(product)}
            className="w-full h-8 text-xs text-white"
            style={{ background: '#9b30ff' }}
          >
            <ShoppingCart className="w-3 h-3 mr-1" />
            В корзину
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="p-3 flex flex-col flex-1">
        <div className="flex items-center gap-1 mb-1">
          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
          <span className="text-xs text-gray-600">{product.rating}</span>
          <span className="text-xs text-gray-400">({product.reviews.toLocaleString('ru-RU')})</span>
        </div>

        <p className="text-xs text-gray-400 mb-0.5">{product.brand}</p>
        <p className="text-sm text-gray-800 mb-2 line-clamp-2 flex-1" style={{ lineHeight: '1.4' }}>
          {product.name}
        </p>

        <div className="mt-auto">
          <div className="flex items-baseline gap-2">
            <span className="text-base text-gray-900" style={{ fontWeight: 700 }}>
              {product.price.toLocaleString('ru-RU')} ₽
            </span>
            {product.originalPrice && (
              <span className="text-xs text-gray-400 line-through">
                {product.originalPrice.toLocaleString('ru-RU')} ₽
              </span>
            )}
          </div>
          {!compact && (
            <div className="flex items-center gap-1 mt-1">
              <Zap className="w-3 h-3 text-violet-500" />
              <span className="text-xs text-violet-600">
                +{Math.round(product.price * 0.005)} монет
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
