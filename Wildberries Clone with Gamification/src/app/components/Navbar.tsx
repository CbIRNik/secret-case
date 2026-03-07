import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router';
import { Search, ShoppingCart, User, MapPin, Zap, Bell, Menu, X, Package } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { CartDrawer } from './CartDrawer';
import { useApp } from '../context/AppContext';

const navCategories = [
  { name: 'Каталог', path: '/catalog' },
  { name: 'Акции', path: '/catalog?tab=sales' },
  { name: 'Новинки', path: '/catalog?tab=new' },
  { name: 'Бренды', path: '/catalog?tab=brands' },
  { name: 'WB Cases 🎮', path: '/cases' },
];

export function Navbar() {
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { cartCount, coins } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/catalog?search=${encodeURIComponent(searchQuery)}`);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-50 shadow-2xl" style={{ background: 'linear-gradient(180deg, #0f0220 0%, #1a0533 100%)' }}>
        {/* Top bar */}
        <div className="px-4 py-2.5 max-w-screen-xl mx-auto">
          <div className="flex items-center gap-3">
            {/* Mobile menu */}
            <button className="md:hidden text-white/70 hover:text-white" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Logo */}
            <Link to="/" className="flex-shrink-0">
              <div className="flex items-center gap-1.5">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #7c3aed, #9b30ff)' }}>
                  <span className="text-white font-black text-sm">W</span>
                </div>
                <span className="text-white font-black text-lg hidden sm:block" style={{ letterSpacing: '-0.5px' }}>
                  Wild<span style={{ color: '#9b30ff' }}>berries</span>
                </span>
              </div>
            </Link>

            {/* Location */}
            <button className="hidden lg:flex items-center gap-1 text-white/60 hover:text-white transition-colors text-xs">
              <MapPin className="w-3.5 h-3.5" style={{ color: '#9b30ff' }} />
              <span>Москва</span>
            </button>

            {/* Search */}
            <form onSubmit={handleSearch} className="flex-1 max-w-2xl">
              <div className="relative">
                <Input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Найти товары, бренды..."
                  className="w-full pl-4 pr-10 py-2 rounded-xl border-0 bg-white/10 text-white placeholder:text-white/40 focus:bg-white/15 focus:ring-1 focus:ring-violet-500 h-10"
                  style={{ backdropFilter: 'blur(10px)' }}
                />
                <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Search className="w-4 h-4 text-white/50 hover:text-white transition-colors" />
                </button>
              </div>
            </form>

            {/* Right actions */}
            <div className="flex items-center gap-1 md:gap-2">
              {/* Coins */}
              <Link to="/cases" className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-colors hover:bg-white/10">
                <Zap className="w-4 h-4" style={{ color: '#fbbf24' }} />
                <span className="text-sm text-white" style={{ fontWeight: 600 }}>{coins.toLocaleString('ru-RU')}</span>
                <span className="text-xs text-white/40 hidden md:block">WB монет</span>
              </Link>

              {/* Notifications */}
              <button className="hidden md:flex w-9 h-9 rounded-xl items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors">
                <Bell className="w-4 h-4" />
              </button>

              {/* Profile */}
              <button className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-colors">
                <User className="w-4 h-4" />
                <span className="text-xs hidden md:block">Войти</span>
              </button>

              {/* Orders */}
              <button className="hidden md:flex w-9 h-9 rounded-xl items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors">
                <Package className="w-4 h-4" />
              </button>

              {/* Cart */}
              <button
                onClick={() => setCartOpen(true)}
                className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-white hover:bg-white/10 transition-colors"
              >
                <ShoppingCart className="w-5 h-5" />
                <span className="text-xs hidden md:block">Корзина</span>
                {cartCount > 0 && (
                  <span
                    className="absolute -top-1 -right-1 w-5 h-5 rounded-full text-white text-xs flex items-center justify-center"
                    style={{ background: '#9b30ff', fontSize: '10px' }}
                  >
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Bottom nav */}
        <div className="border-t border-white/5 hidden md:block">
          <div className="max-w-screen-xl mx-auto px-4">
            <nav className="flex items-center gap-1">
              {navCategories.map(cat => (
                <Link
                  key={cat.path}
                  to={cat.path}
                  className={`px-3 py-2.5 text-sm rounded-lg transition-all whitespace-nowrap ${
                    location.pathname === cat.path.split('?')[0]
                      ? 'text-white'
                      : 'text-white/60 hover:text-white hover:bg-white/10'
                  }`}
                  style={
                    location.pathname === cat.path.split('?')[0]
                      ? { color: '#c084fc' }
                      : {}
                  }
                >
                  {cat.name}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10" style={{ background: '#0f0220' }}>
            <nav className="flex flex-col py-2">
              {navCategories.map(cat => (
                <Link
                  key={cat.path}
                  to={cat.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-3 text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                >
                  {cat.name}
                </Link>
              ))}
              <div className="px-4 py-3 flex items-center gap-2 border-t border-white/10 mt-1">
                <Zap className="w-4 h-4" style={{ color: '#fbbf24' }} />
                <span className="text-white text-sm">{coins} WB монет</span>
              </div>
            </nav>
          </div>
        )}
      </header>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
