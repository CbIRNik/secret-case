import { ShoppingCart, Minus, Plus, Trash2, Package, ArrowRight } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from './ui/sheet';
import { Button } from './ui/button';
import { Separator } from './ui/separator';
import { ScrollArea } from './ui/scroll-area';
import { useApp } from '../context/AppContext';
import { ImageWithFallback } from './figma/ImageWithFallback';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function CartDrawer({ open, onClose }: CartDrawerProps) {
  const { cart, removeFromCart, updateQuantity, cartTotal, cartCount } = useApp();

  const deliveryCost = cartTotal >= 1500 ? 0 : 199;
  const finalTotal = cartTotal + deliveryCost;

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-md p-0 flex flex-col" style={{ background: '#0f0620' }}>
        <SheetHeader className="px-5 py-4 border-b border-white/10">
          <SheetTitle className="text-white flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" style={{ color: '#9b30ff' }} />
            Корзина
            {cartCount > 0 && (
              <span className="ml-auto text-sm px-2.5 py-0.5 rounded-full text-white" style={{ background: '#9b30ff' }}>
                {cartCount}
              </span>
            )}
          </SheetTitle>
        </SheetHeader>

        {cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8">
            <div className="w-20 h-20 rounded-full flex items-center justify-center" style={{ background: 'rgba(155,48,255,0.15)' }}>
              <Package className="w-10 h-10" style={{ color: '#9b30ff' }} />
            </div>
            <p className="text-white/60 text-center">Корзина пуста.<br />Добавьте товары для покупки!</p>
            <Button onClick={onClose} style={{ background: '#9b30ff' }} className="text-white">
              Перейти в каталог
            </Button>
          </div>
        ) : (
          <>
            <ScrollArea className="flex-1 px-4 py-3">
              <div className="space-y-3">
                {cart.map(item => (
                  <div key={item.id} className="flex gap-3 p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.05)' }}>
                    <div className="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-gray-800">
                      <ImageWithFallback
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm line-clamp-2 mb-1" style={{ lineHeight: '1.3' }}>{item.name}</p>
                      <p className="text-xs mb-2" style={{ color: '#9b30ff' }}>{item.brand}</p>
                      <div className="flex items-center justify-between">
                        <span className="text-white text-sm" style={{ fontWeight: 600 }}>
                          {(item.price * item.quantity).toLocaleString('ru-RU')} ₽
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white transition-colors"
                            style={{ background: 'rgba(155,48,255,0.3)' }}
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-white text-sm w-5 text-center">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white transition-colors"
                            style={{ background: 'rgba(155,48,255,0.3)' }}
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="w-6 h-6 rounded-full flex items-center justify-center ml-1 transition-colors"
                            style={{ color: '#f87171' }}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <div className="px-4 py-4 border-t border-white/10 space-y-3">
              {/* Delivery */}
              <div className="flex justify-between text-sm text-white/60">
                <span>Доставка</span>
                {deliveryCost === 0 ? (
                  <span style={{ color: '#22c55e' }}>Бесплатно</span>
                ) : (
                  <span>{deliveryCost} ₽</span>
                )}
              </div>
              {deliveryCost > 0 && (
                <p className="text-xs text-white/40">
                  Бесплатная доставка от 1 500 ₽ (ещё {(1500 - cartTotal).toLocaleString('ru-RU')} ₽)
                </p>
              )}
              <Separator style={{ background: 'rgba(255,255,255,0.1)' }} />
              <div className="flex justify-between items-center">
                <span className="text-white">Итого</span>
                <span className="text-white text-xl" style={{ fontWeight: 700 }}>
                  {finalTotal.toLocaleString('ru-RU')} ₽
                </span>
              </div>
              <Button
                className="w-full h-12 text-white text-base"
                style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #9b30ff 100%)' }}
              >
                Оформить заказ
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
