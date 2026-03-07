import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { SlidersHorizontal, Star, ChevronDown, Grid3X3, List, Search, X } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Checkbox } from '../components/ui/checkbox';
import { Slider } from '../components/ui/slider';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Separator } from '../components/ui/separator';
import { ProductCard } from '../components/ProductCard';
import { products, categories } from '../data/mockData';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '../components/ui/sheet';

const BRANDS = [...new Set(products.map(p => p.brand))];
const CATALOG_CATEGORIES = [...new Set(products.map(p => p.category))];

export function CatalogPage() {
  const [searchParams] = useSearchParams();
  const searchQuery = searchParams.get('search') || '';
  const urlCategory = searchParams.get('category') || '';

  const [priceRange, setPriceRange] = useState([0, 200000]);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    const cat = categories.find(c => c.id === urlCategory);
    return cat ? cat.name : '';
  });
  const [minRating, setMinRating] = useState(0);
  const [sortBy, setSortBy] = useState('popular');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filterOpen, setFilterOpen] = useState(false);

  const toggleBrand = (brand: string) => {
    setSelectedBrands(prev =>
      prev.includes(brand) ? prev.filter(b => b !== brand) : [...prev, brand]
    );
  };

  const filteredProducts = useMemo(() => {
    let result = products.filter(p => {
      if (searchQuery && !p.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !p.brand.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      if (selectedCategory && p.category !== selectedCategory) return false;
      if (selectedBrands.length > 0 && !selectedBrands.includes(p.brand)) return false;
      if (p.price < priceRange[0] || p.price > priceRange[1]) return false;
      if (p.rating < minRating) return false;
      return true;
    });

    switch (sortBy) {
      case 'price_asc': result.sort((a, b) => a.price - b.price); break;
      case 'price_desc': result.sort((a, b) => b.price - a.price); break;
      case 'rating': result.sort((a, b) => b.rating - a.rating); break;
      case 'new': result.sort((a, b) => (b.badge === 'Новинка' ? 1 : 0) - (a.badge === 'Новинка' ? 1 : 0)); break;
      default: result.sort((a, b) => b.reviews - a.reviews); break;
    }
    return result;
  }, [searchQuery, selectedCategory, selectedBrands, priceRange, minRating, sortBy]);

  const activeFiltersCount = [
    selectedCategory,
    selectedBrands.length > 0,
    priceRange[0] > 0 || priceRange[1] < 200000,
    minRating > 0,
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSelectedCategory('');
    setSelectedBrands([]);
    setPriceRange([0, 200000]);
    setMinRating(0);
  };

  const FilterContent = () => (
    <div className="space-y-6">
      {/* Category */}
      <div>
        <h4 className="text-gray-700 mb-3" style={{ fontWeight: 600 }}>Категория</h4>
        <div className="space-y-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox
              checked={selectedCategory === ''}
              onCheckedChange={() => setSelectedCategory('')}
            />
            <span className="text-sm text-gray-600">Все категории</span>
          </label>
          {CATALOG_CATEGORIES.map(cat => (
            <label key={cat} className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={selectedCategory === cat}
                onCheckedChange={() => setSelectedCategory(prev => prev === cat ? '' : cat)}
              />
              <span className="text-sm text-gray-600">{cat}</span>
            </label>
          ))}
        </div>
      </div>

      <Separator />

      {/* Price */}
      <div>
        <h4 className="text-gray-700 mb-3" style={{ fontWeight: 600 }}>Цена, ₽</h4>
        <Slider
          value={priceRange}
          onValueChange={setPriceRange}
          min={0}
          max={200000}
          step={500}
          className="mb-3"
        />
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>{priceRange[0].toLocaleString('ru-RU')} ₽</span>
          <span>{priceRange[1].toLocaleString('ru-RU')} ₽</span>
        </div>
      </div>

      <Separator />

      {/* Brand */}
      <div>
        <h4 className="text-gray-700 mb-3" style={{ fontWeight: 600 }}>Бренд</h4>
        <div className="space-y-2">
          {BRANDS.map(brand => (
            <label key={brand} className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={selectedBrands.includes(brand)}
                onCheckedChange={() => toggleBrand(brand)}
              />
              <span className="text-sm text-gray-600">{brand}</span>
            </label>
          ))}
        </div>
      </div>

      <Separator />

      {/* Rating */}
      <div>
        <h4 className="text-gray-700 mb-3" style={{ fontWeight: 600 }}>Рейтинг</h4>
        <div className="space-y-2">
          {[0, 4, 4.5, 4.8].map(rating => (
            <label key={rating} className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={minRating === rating}
                onCheckedChange={() => setMinRating(rating)}
              />
              <span className="text-sm text-gray-600 flex items-center gap-1">
                {rating === 0 ? 'Любой' : (
                  <>
                    от {rating}
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  </>
                )}
              </span>
            </label>
          ))}
        </div>
      </div>

      {activeFiltersCount > 0 && (
        <Button
          variant="outline"
          onClick={clearFilters}
          className="w-full border-rose-200 text-rose-600 hover:bg-rose-50"
        >
          <X className="w-4 h-4 mr-2" />
          Сбросить фильтры ({activeFiltersCount})
        </Button>
      )}
    </div>
  );

  return (
    <div className="max-w-screen-xl mx-auto px-4 py-6">
      {/* Breadcrumb & title */}
      <div className="mb-4">
        <div className="flex items-center gap-2 text-sm text-gray-400 mb-2">
          <span>Главная</span>
          <ChevronDown className="w-3 h-3 rotate-[-90deg]" />
          <span className="text-gray-700">Каталог</span>
          {selectedCategory && (
            <>
              <ChevronDown className="w-3 h-3 rotate-[-90deg]" />
              <span className="text-gray-700">{selectedCategory}</span>
            </>
          )}
        </div>
        <div className="flex items-center justify-between">
          <h1 className="text-gray-900">
            {searchQuery ? `Поиск: "${searchQuery}"` : selectedCategory || 'Все товары'}
          </h1>
          <span className="text-sm text-gray-400">{filteredProducts.length} товаров</span>
        </div>
      </div>

      {/* Category chips */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
        <button
          onClick={() => setSelectedCategory('')}
          className="flex-shrink-0 px-3 py-1.5 rounded-full text-sm transition-all"
          style={{
            background: selectedCategory === '' ? '#9b30ff' : '#f3f4f6',
            color: selectedCategory === '' ? 'white' : '#374151',
          }}
        >
          Все
        </button>
        {CATALOG_CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(prev => prev === cat ? '' : cat)}
            className="flex-shrink-0 px-3 py-1.5 rounded-full text-sm transition-all"
            style={{
              background: selectedCategory === cat ? '#9b30ff' : '#f3f4f6',
              color: selectedCategory === cat ? 'white' : '#374151',
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="flex gap-6">
        {/* Sidebar - desktop */}
        <aside className="hidden lg:block w-64 flex-shrink-0">
          <div className="sticky top-24 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4" style={{ color: '#9b30ff' }} />
                <span className="text-gray-900" style={{ fontWeight: 600 }}>Фильтры</span>
                {activeFiltersCount > 0 && (
                  <Badge className="text-white text-xs" style={{ background: '#9b30ff' }}>
                    {activeFiltersCount}
                  </Badge>
                )}
              </div>
            </div>
            <FilterContent />
          </div>
        </aside>

        {/* Main */}
        <div className="flex-1 min-w-0">
          {/* Toolbar */}
          <div className="flex items-center gap-3 mb-4 flex-wrap">
            {/* Mobile filter */}
            <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="lg:hidden flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4" />
                  Фильтры
                  {activeFiltersCount > 0 && (
                    <Badge className="text-white text-xs" style={{ background: '#9b30ff', fontSize: '10px' }}>
                      {activeFiltersCount}
                    </Badge>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-80">
                <SheetHeader>
                  <SheetTitle>Фильтры</SheetTitle>
                </SheetHeader>
                <div className="mt-4 overflow-y-auto h-full pb-10">
                  <FilterContent />
                </div>
              </SheetContent>
            </Sheet>

            {/* Sort */}
            <div className="flex items-center gap-2 ml-auto">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-44 h-9 text-sm">
                  <SelectValue placeholder="Сортировка" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="popular">По популярности</SelectItem>
                  <SelectItem value="rating">По рейтингу</SelectItem>
                  <SelectItem value="price_asc">Сначала дешевле</SelectItem>
                  <SelectItem value="price_desc">Сначала дороже</SelectItem>
                  <SelectItem value="new">Новинки</SelectItem>
                </SelectContent>
              </Select>

              {/* View toggle */}
              <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                <button
                  onClick={() => setViewMode('grid')}
                  className="p-2 transition-colors"
                  style={{ background: viewMode === 'grid' ? '#9b30ff' : 'white', color: viewMode === 'grid' ? 'white' : '#6b7280' }}
                >
                  <Grid3X3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className="p-2 transition-colors"
                  style={{ background: viewMode === 'list' ? '#9b30ff' : 'white', color: viewMode === 'list' ? 'white' : '#6b7280' }}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Active filters */}
          {(selectedBrands.length > 0 || selectedCategory) && (
            <div className="flex flex-wrap gap-2 mb-4">
              {selectedCategory && (
                <Badge
                  className="cursor-pointer hover:opacity-80 transition-opacity"
                  style={{ background: 'rgba(155,48,255,0.1)', color: '#9b30ff', border: '1px solid rgba(155,48,255,0.3)' }}
                  onClick={() => setSelectedCategory('')}
                >
                  {selectedCategory} ×
                </Badge>
              )}
              {selectedBrands.map(brand => (
                <Badge
                  key={brand}
                  className="cursor-pointer hover:opacity-80 transition-opacity"
                  style={{ background: 'rgba(155,48,255,0.1)', color: '#9b30ff', border: '1px solid rgba(155,48,255,0.3)' }}
                  onClick={() => toggleBrand(brand)}
                >
                  {brand} ×
                </Badge>
              ))}
            </div>
          )}

          {/* Products */}
          {filteredProducts.length === 0 ? (
            <div className="text-center py-20">
              <Search className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-gray-500 mb-2">Товары не найдены</h3>
              <p className="text-gray-400 text-sm">Попробуйте изменить параметры фильтрации</p>
              <Button
                onClick={clearFilters}
                className="mt-4 text-white"
                style={{ background: '#9b30ff' }}
              >
                Сбросить фильтры
              </Button>
            </div>
          ) : (
            <div className={viewMode === 'grid' ? 'grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4' : 'space-y-3'}>
              {filteredProducts.map(product => (
                <ProductCard key={product.id} product={product} compact={viewMode === 'list'} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
