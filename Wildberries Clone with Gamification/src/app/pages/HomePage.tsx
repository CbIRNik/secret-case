import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ChevronLeft, ChevronRight, Zap, Star, TrendingUp, Gift } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { ProductCard } from '../components/ProductCard';
import { products, wbCases, categories } from '../data/mockData';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';
import { useApp } from '../context/AppContext';

const heroSlides = [
  {
    id: 1,
    title: 'Мегаскидки до -70%',
    subtitle: 'Тысячи товаров по невероятным ценам',
    cta: 'Смотреть акции',
    ctaLink: '/catalog',
    bg: 'linear-gradient(135deg, #1a0533 0%, #4c1d95 50%, #7c3aed 100%)',
    accent: '#9b30ff',
    img: 'https://images.unsplash.com/photo-1763771444851-4fa902534f04?w=600',
    emoji: '🛍️',
  },
  {
    id: 2,
    title: 'WB Cases — открой и выиграй!',
    subtitle: 'Испытай удачу и получи крутые призы',
    cta: 'Открыть кейс',
    ctaLink: '/cases',
    bg: 'linear-gradient(135deg, #1a0533 0%, #3b0764 50%, #9b30ff 100%)',
    accent: '#e879f9',
    img: 'https://images.unsplash.com/photo-1769120062844-090ec8b5b200?w=600',
    emoji: '🎮',
  },
  {
    id: 3,
    title: 'Электроника от брендов',
    subtitle: 'Смартфоны, ноутбуки, наушники и многое другое',
    cta: 'В каталог',
    ctaLink: '/catalog',
    bg: 'linear-gradient(135deg, #0c1445 0%, #1e3a8a 50%, #3b82f6 100%)',
    accent: '#60a5fa',
    img: 'https://images.unsplash.com/photo-1770278932445-f92d8871f018?w=600',
    emoji: '📱',
  },
];

function HeroCarousel() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrent(prev => (prev + 1) % heroSlides.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const slide = heroSlides[current];

  return (
    <div className="relative overflow-hidden rounded-2xl" style={{ background: slide.bg, minHeight: '280px', transition: 'background 0.5s ease' }}>
      <div className="relative z-10 flex items-center justify-between p-8 md:p-12 h-full min-h-[280px]">
        <div className="flex-1 max-w-lg">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-2xl">{slide.emoji}</span>
            <Badge className="text-white border-white/30 bg-white/20">Актуально</Badge>
          </div>
          <h1 className="text-3xl md:text-4xl text-white mb-3" style={{ fontWeight: 800, lineHeight: 1.2 }}>
            {slide.title}
          </h1>
          <p className="text-white/70 mb-6">{slide.subtitle}</p>
          <Link to={slide.ctaLink}>
            <Button
              className="text-white px-6 h-11 rounded-xl"
              style={{ background: slide.accent, boxShadow: `0 4px 20px ${slide.accent}60` }}
            >
              {slide.cta}
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
        <div className="hidden md:block w-56 h-56 relative flex-shrink-0">
          <ImageWithFallback
            src={slide.img}
            alt={slide.title}
            className="w-full h-full object-cover rounded-2xl opacity-90"
            style={{ filter: 'drop-shadow(0 0 30px rgba(155,48,255,0.4))' }}
          />
        </div>
      </div>

      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-black/20" />

      {/* Navigation */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-20">
        {heroSlides.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrent(i)}
            className="h-1.5 rounded-full transition-all"
            style={{ width: i === current ? '24px' : '8px', background: i === current ? 'white' : 'rgba(255,255,255,0.4)' }}
          />
        ))}
      </div>

      <button
        onClick={() => setCurrent(prev => (prev - 1 + heroSlides.length) % heroSlides.length)}
        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/20 backdrop-blur flex items-center justify-center text-white hover:bg-white/30 transition-colors z-20"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button
        onClick={() => setCurrent(prev => (prev + 1) % heroSlides.length)}
        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/20 backdrop-blur flex items-center justify-center text-white hover:bg-white/30 transition-colors z-20"
      >
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
}

export function HomePage() {
  const { addCoins } = useApp();
  const hotDeals = products.slice(0, 4);
  const newArrivals = products.slice(4, 8);
  const topRated = [...products].sort((a, b) => b.rating - a.rating).slice(0, 4);

  return (
    <div className="max-w-screen-xl mx-auto px-4 py-6 space-y-10">
      {/* Hero */}
      <HeroCarousel />

      {/* Categories */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-gray-900">Категории</h2>
          <Link to="/catalog" className="text-sm flex items-center gap-1 hover:opacity-80 transition-opacity" style={{ color: '#9b30ff' }}>
            Все категории <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="grid grid-cols-5 md:grid-cols-10 gap-2">
          {categories.map(cat => (
            <Link
              key={cat.id}
              to={`/catalog?category=${cat.id}`}
              className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-white hover:shadow-lg hover:shadow-violet-100 transition-all hover:-translate-y-0.5 group"
            >
              <span className="text-2xl group-hover:scale-110 transition-transform">{cat.emoji}</span>
              <span className="text-xs text-gray-600 text-center leading-tight">{cat.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Promo banners */}
      <section className="grid md:grid-cols-3 gap-4">
        <div className="col-span-2 rounded-2xl p-6 flex items-center justify-between relative overflow-hidden" style={{ background: 'linear-gradient(135deg, #1a0533 0%, #4c1d95 100%)' }}>
          <div className="relative z-10">
            <p className="text-violet-300 text-sm mb-1">🎮 WB Cases — новый уровень шопинга</p>
            <h3 className="text-white mb-2" style={{ fontWeight: 700 }}>Открывай кейсы<br />и выигрывай призы!</h3>
            <Link to="/cases">
              <Button size="sm" className="text-white rounded-xl" style={{ background: '#9b30ff' }}>
                Попробовать
              </Button>
            </Link>
          </div>
          <div className="text-6xl absolute right-6 opacity-30">🎲</div>
        </div>
        <div className="rounded-2xl p-6 flex flex-col justify-between relative overflow-hidden" style={{ background: 'linear-gradient(135deg, #065f46 0%, #10b981 100%)' }}>
          <div>
            <p className="text-emerald-200 text-sm mb-1">💰 Кэшбэк</p>
            <h3 className="text-white mb-2" style={{ fontWeight: 700 }}>До 30% монетами<br />с каждого заказа</h3>
          </div>
          <button
            onClick={() => addCoins(200)}
            className="text-sm text-emerald-200 hover:text-white transition-colors text-left flex items-center gap-1"
          >
            <Zap className="w-3 h-3" /> Получить бонус →
          </button>
        </div>
      </section>

      {/* Hot deals */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" style={{ color: '#f43f5e' }} />
            <h2 className="text-gray-900">Горячие предложения</h2>
            <Badge className="bg-rose-100 text-rose-700 border-rose-200">-70%</Badge>
          </div>
          <Link to="/catalog" className="text-sm flex items-center gap-1 hover:opacity-80 transition-opacity" style={{ color: '#9b30ff' }}>
            Все товары <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {hotDeals.map(product => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Cases promo */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5" style={{ color: '#9b30ff' }} />
            <h2 className="text-gray-900">WB Cases — Испытай удачу!</h2>
          </div>
          <Link to="/cases" className="text-sm flex items-center gap-1 hover:opacity-80 transition-opacity" style={{ color: '#9b30ff' }}>
            Все кейсы <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {wbCases.map(wbCase => (
            <Link key={wbCase.id} to="/cases">
              <div
                className="rounded-2xl p-4 text-center cursor-pointer hover:scale-105 transition-all duration-300 relative overflow-hidden"
                style={{
                  background: wbCase.gradient,
                  boxShadow: `0 8px 32px ${wbCase.glowColor}`,
                }}
              >
                <div className="text-4xl mb-2">{wbCase.iconEmoji}</div>
                <p className="text-white text-sm mb-1" style={{ fontWeight: 700 }}>{wbCase.name}</p>
                <div className="flex items-center justify-center gap-1">
                  <Zap className="w-3 h-3" style={{ color: '#fbbf24' }} />
                  <span className="text-white/80 text-xs">{wbCase.price} монет</span>
                </div>
                {/* Glow shimmer */}
                <div
                  className="absolute inset-0 opacity-20"
                  style={{ background: 'linear-gradient(45deg, transparent 30%, rgba(255,255,255,0.3) 50%, transparent 70%)', backgroundSize: '200% 200%' }}
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* New arrivals */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
            <h2 className="text-gray-900">Новинки</h2>
          </div>
          <Link to="/catalog" className="text-sm flex items-center gap-1 hover:opacity-80 transition-opacity" style={{ color: '#9b30ff' }}>
            Смотреть все <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {newArrivals.map(product => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Top rated */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" style={{ color: '#9b30ff' }} />
            <h2 className="text-gray-900">Лучшие по рейтингу</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {topRated.map(product => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </div>
  );
}
