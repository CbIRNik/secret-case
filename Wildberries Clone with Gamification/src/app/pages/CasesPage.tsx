import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Zap, Plus, Trophy, Gift, Star, Coins, Package, X, Sparkles } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent } from '../components/ui/dialog';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import { ScrollArea } from '../components/ui/scroll-area';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';
import { useApp } from '../context/AppContext';
import {
  wbCases, RARITY_CONFIG, selectWeightedPrize, generateReel,
  type WBCase, type Prize, type Rarity,
} from '../data/mockData';

const ITEM_WIDTH = 130;
const ITEM_GAP = 8;
const STRIDE = ITEM_WIDTH + ITEM_GAP;
const VISIBLE = 5;
const CENTER = 2;
const PRIZE_INDEX = 21;

type Phase = 'idle' | 'ready' | 'spinning' | 'reveal';

function RarityBadge({ rarity }: { rarity: Rarity }) {
  const cfg = RARITY_CONFIG[rarity];
  return (
    <span
      className="text-xs px-2 py-0.5 rounded-full border"
      style={{ color: cfg.color, background: cfg.bg, borderColor: cfg.border, fontSize: '10px' }}
    >
      {cfg.label}
    </span>
  );
}

function PrizeItem({ prize, highlight = false }: { prize: Prize; highlight?: boolean }) {
  const cfg = RARITY_CONFIG[prize.rarity];
  return (
    <div
      className="flex-shrink-0 flex flex-col items-center justify-center rounded-xl overflow-hidden transition-all"
      style={{
        width: `${ITEM_WIDTH}px`,
        height: '140px',
        background: cfg.bg,
        border: `2px solid ${highlight ? cfg.color : cfg.border}`,
        boxShadow: highlight ? `0 0 20px ${cfg.color}80` : 'none',
      }}
    >
      {prize.image ? (
        <ImageWithFallback
          src={prize.image}
          alt={prize.name}
          className="w-16 h-16 object-cover rounded-lg mb-1"
        />
      ) : (
        <span className="text-3xl mb-1">{prize.emoji || '🎁'}</span>
      )}
      <p className="text-center text-xs px-1.5 line-clamp-2" style={{ color: cfg.color, fontWeight: 600 }}>
        {prize.name}
      </p>
      <span className="text-xs mt-0.5" style={{ color: cfg.color, opacity: 0.7 }}>
        {prize.type === 'coupon' ? 'Купон' : prize.type === 'coins' ? 'Монеты' : `${prize.value.toLocaleString('ru-RU')} ₽`}
      </span>
    </div>
  );
}

function CaseCard({ wbCase, onOpen }: { wbCase: WBCase; onOpen: () => void }) {
  const [hovered, setHovered] = useState(false);
  const { coins } = useApp();
  const canAfford = coins >= wbCase.price;

  return (
    <motion.div
      whileHover={{ scale: 1.04, y: -4 }}
      whileTap={{ scale: 0.97 }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      className="rounded-2xl overflow-hidden cursor-pointer relative"
      style={{
        background: wbCase.gradient,
        boxShadow: hovered ? `0 20px 60px ${wbCase.glowColor}` : `0 8px 30px ${wbCase.glowColor}50`,
        transition: 'box-shadow 0.3s ease',
      }}
    >
      {/* Shimmer */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={hovered ? { x: ['−100%', '200%'] } : { x: '-100%' }}
          transition={{ duration: 0.7, ease: 'easeInOut' }}
          className="absolute inset-y-0 w-1/3"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.15), transparent)', transform: 'skewX(-15deg)' }}
        />
      </div>

      <div className="p-5 relative z-10">
        {/* Icon */}
        <div className="text-5xl mb-3 text-center">{wbCase.iconEmoji}</div>

        {/* Name */}
        <h3 className="text-white text-center mb-1" style={{ fontWeight: 800 }}>
          {wbCase.name} кейс
        </h3>
        <p className="text-white/60 text-xs text-center mb-4">{wbCase.subtitle}</p>

        {/* Possible prizes preview */}
        <div className="mb-4">
          <p className="text-white/50 text-xs mb-2 text-center">Возможные призы</p>
          <div className="flex flex-wrap gap-1 justify-center">
            {wbCase.prizes.slice(0, 4).map(prize => (
              <span
                key={prize.id}
                className="text-xs px-1.5 py-0.5 rounded-md"
                style={{
                  background: RARITY_CONFIG[prize.rarity].bg,
                  color: RARITY_CONFIG[prize.rarity].color,
                  border: `1px solid ${RARITY_CONFIG[prize.rarity].border}`,
                  fontSize: '10px',
                }}
              >
                {prize.name}
              </span>
            ))}
          </div>
        </div>

        {/* Price & button */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5">
            <Zap className="w-4 h-4" style={{ color: '#fbbf24' }} />
            <span className="text-white" style={{ fontWeight: 700 }}>{wbCase.price} монет</span>
          </div>
          <Badge
            className="text-xs"
            style={{
              background: 'rgba(255,255,255,0.15)',
              color: 'rgba(255,255,255,0.8)',
              border: '1px solid rgba(255,255,255,0.2)',
            }}
          >
            {wbCase.prizes.length} призов
          </Badge>
        </div>

        <Button
          onClick={onOpen}
          disabled={!canAfford}
          className="w-full h-10 text-white rounded-xl transition-all"
          style={{
            background: canAfford ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.3)',
            border: '1px solid rgba(255,255,255,0.3)',
            color: canAfford ? 'white' : 'rgba(255,255,255,0.4)',
          }}
        >
          {canAfford ? '🎲 Открыть кейс' : '❌ Не хватает монет'}
        </Button>
      </div>
    </motion.div>
  );
}

function CaseOpeningDialog({
  wbCase,
  open,
  onClose,
}: {
  wbCase: WBCase | null;
  open: boolean;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<Phase>('ready');
  const [reelItems, setReelItems] = useState<Prize[]>([]);
  const [selectedPrize, setSelectedPrize] = useState<Prize | null>(null);
  const { spendCoins, addToInventory, coins } = useApp();
  const animationDoneRef = useRef(false);

  const handleOpen = useCallback(() => {
    if (!wbCase) return;
    const prize = selectWeightedPrize(wbCase.prizes);
    const reel = generateReel(prize, wbCase.prizes);
    setSelectedPrize(prize);
    setReelItems(reel);
    animationDoneRef.current = false;

    const spent = spendCoins(wbCase.price);
    if (!spent) return;

    setPhase('spinning');
  }, [wbCase, spendCoins]);

  const handleAnimationComplete = useCallback(() => {
    if (animationDoneRef.current) return;
    animationDoneRef.current = true;
    setTimeout(() => setPhase('reveal'), 300);
  }, []);

  const handleClaim = useCallback(() => {
    if (!selectedPrize || !wbCase) return;
    addToInventory(selectedPrize, wbCase.id);
    setPhase('ready');
    setSelectedPrize(null);
    setReelItems([]);
    onClose();
  }, [selectedPrize, wbCase, addToInventory, onClose]);

  const handleOpenAgain = useCallback(() => {
    setPhase('ready');
    setSelectedPrize(null);
    setReelItems([]);
  }, []);

  const handleClose = () => {
    setPhase('ready');
    setSelectedPrize(null);
    setReelItems([]);
    onClose();
  };

  if (!wbCase) return null;

  const targetX = -(PRIZE_INDEX - CENTER) * STRIDE;
  const containerWidth = VISIBLE * ITEM_WIDTH + (VISIBLE - 1) * ITEM_GAP;
  const canAffordAgain = coins >= wbCase.price;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className="p-0 border-0 overflow-hidden max-w-2xl w-full [&>button]:text-white [&>button]:opacity-80 [&>button:hover]:opacity-100 [&>button]:top-3 [&>button]:right-3 [&>button]:z-50 flex flex-col"
        style={{ background: '#0a0118', maxHeight: '90vh' }}
      >
        {/* Header */}
        <div className="relative p-6 pb-4 flex-shrink-0" style={{ background: wbCase.gradient }}>
          <div className="flex items-center gap-3">
            <span className="text-4xl">{wbCase.iconEmoji}</span>
            <div>
              <h2 className="text-white" style={{ fontWeight: 800 }}>{wbCase.name} кейс</h2>
              <p className="text-white/60 text-sm">{wbCase.subtitle}</p>
            </div>
            <div className="ml-auto flex items-center gap-2 bg-black/20 rounded-xl px-3 py-1.5">
              <Zap className="w-4 h-4" style={{ color: '#fbbf24' }} />
              <span className="text-white text-sm" style={{ fontWeight: 600 }}>{wbCase.price} монет</span>
            </div>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {/* Ready phase */}
          {phase === 'ready' && (
            <div className="space-y-6">
              <div className="text-center">
                <p className="text-white/60 text-sm mb-4">Возможные призы</p>
                <div className="grid grid-cols-3 gap-2">
                  {wbCase.prizes.map(prize => {
                    const cfg = RARITY_CONFIG[prize.rarity];
                    return (
                      <div
                        key={prize.id}
                        className="rounded-xl p-3 flex flex-col items-center gap-1"
                        style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
                      >
                        {prize.image ? (
                          <ImageWithFallback src={prize.image} alt={prize.name} className="w-10 h-10 object-cover rounded-lg" />
                        ) : (
                          <span className="text-2xl">{prize.emoji || '🎁'}</span>
                        )}
                        <span className="text-xs text-center leading-tight" style={{ color: cfg.color, fontWeight: 600 }}>{prize.name}</span>
                        <RarityBadge rarity={prize.rarity} />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between text-sm rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.05)' }}>
                <div className="flex items-center gap-2 text-white/60">
                  <Zap className="w-4 h-4 text-amber-400" />
                  <span>Ваши монеты: <span className="text-white">{coins}</span></span>
                </div>
                <span className="text-white/40">После: {Math.max(0, coins - wbCase.price)}</span>
              </div>

              <Button
                onClick={handleOpen}
                disabled={coins < wbCase.price}
                className="w-full h-12 text-white text-base rounded-xl"
                style={{ background: 'linear-gradient(135deg, #7c3aed, #9b30ff)', boxShadow: '0 4px 20px rgba(155,48,255,0.4)' }}
              >
                <Sparkles className="w-5 h-5 mr-2" />
                Крутить! ({wbCase.price} монет)
              </Button>
            </div>
          )}

          {/* Spinning phase */}
          {(phase === 'spinning' || phase === 'reveal') && (
            <div className="space-y-6">
              {/* Reel container */}
              <div className="relative mx-auto" style={{ width: `${containerWidth}px`, overflow: 'hidden' }}>
                {/* Center indicator */}
                <div
                  className="absolute top-0 bottom-0 z-20 pointer-events-none"
                  style={{
                    left: `${CENTER * STRIDE + ITEM_WIDTH / 2 - 2}px`,
                    width: '4px',
                    background: 'linear-gradient(to bottom, transparent, #fbbf24, #fbbf24, transparent)',
                    boxShadow: '0 0 10px #fbbf24',
                  }}
                />

                {/* Left/right fade */}
                <div className="absolute inset-y-0 left-0 w-16 z-10 pointer-events-none" style={{ background: 'linear-gradient(to right, #0a0118, transparent)' }} />
                <div className="absolute inset-y-0 right-0 w-16 z-10 pointer-events-none" style={{ background: 'linear-gradient(to left, #0a0118, transparent)' }} />

                {/* Scrolling strip */}
                <motion.div
                  className="flex"
                  style={{ gap: `${ITEM_GAP}px` }}
                  initial={{ x: 0 }}
                  animate={phase === 'spinning' || phase === 'reveal' ? { x: targetX } : { x: 0 }}
                  transition={{ duration: 5, ease: [0.1, 0.9, 0.3, 1.0] }}
                  onAnimationComplete={handleAnimationComplete}
                >
                  {reelItems.map((item, i) => (
                    <PrizeItem
                      key={i}
                      prize={item}
                      highlight={phase === 'reveal' && i === PRIZE_INDEX}
                    />
                  ))}
                </motion.div>
              </div>

              {/* Reveal */}
              <AnimatePresence>
                {phase === 'reveal' && selectedPrize && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    className="text-center space-y-4"
                  >
                    <div className="relative inline-block">
                      <motion.div
                        animate={{ scale: [1, 1.05, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        <p className="text-4xl mb-2">🎉</p>
                      </motion.div>
                    </div>

                    <div>
                      <p className="text-white/60 text-sm mb-1">Вы выиграли!</p>
                      <h3 className="text-white mb-2" style={{ fontWeight: 800, fontSize: '1.2rem' }}>
                        {selectedPrize.name}
                      </h3>
                      <RarityBadge rarity={selectedPrize.rarity} />
                    </div>

                    {selectedPrize.type === 'product' && (
                      <p className="text-white/50 text-sm">
                        Стоимость товара: <span className="text-white">{selectedPrize.value.toLocaleString('ru-RU')} ₽</span>
                      </p>
                    )}
                    {selectedPrize.type === 'coupon' && (
                      <p className="text-white/50 text-sm">
                        Скидочный купон на сумму экономии: <span className="text-white">{selectedPrize.value} ₽</span>
                      </p>
                    )}
                    {selectedPrize.type === 'coins' && (
                      <p className="text-white/50 text-sm">
                        Монеты будут добавлены на ваш счёт
                      </p>
                    )}

                    <div className="flex gap-3">
                      <Button
                        onClick={handleClaim}
                        className="flex-1 h-11 text-white rounded-xl"
                        style={{ background: 'linear-gradient(135deg, #7c3aed, #9b30ff)' }}
                      >
                        <Trophy className="w-4 h-4 mr-2" />
                        Забрать приз
                      </Button>
                      {canAffordAgain && (
                        <Button
                          onClick={handleOpenAgain}
                          variant="outline"
                          className="flex-1 h-11 rounded-xl border-white/20 text-white hover:bg-white/10"
                          style={{ background: 'rgba(255,255,255,0.05)' }}
                        >
                          Ещё раз!
                        </Button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {phase === 'spinning' && (
                <div className="text-center">
                  <p className="text-white/50 text-sm animate-pulse">Определяем ваш приз...</p>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CasesPage() {
  const { coins, addCoins, inventory } = useApp();
  const [selectedCase, setSelectedCase] = useState<WBCase | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const handleOpenCase = (wbCase: WBCase) => {
    setSelectedCase(wbCase);
    setDialogOpen(true);
  };

  const progressToNext = (coins % 500) / 500 * 100;

  return (
    <div className="min-h-screen" style={{ background: '#07010f' }}>
      {/* Hero */}
      <div className="relative overflow-hidden py-14 px-4" style={{ background: 'linear-gradient(180deg, #150030 0%, #07010f 100%)' }}>
        {/* Particles */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {[...Array(20)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute rounded-full"
              style={{
                width: Math.random() * 4 + 2,
                height: Math.random() * 4 + 2,
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                background: i % 3 === 0 ? '#9b30ff' : i % 3 === 1 ? '#fbbf24' : '#60a5fa',
                opacity: 0.6,
              }}
              animate={{ y: [0, -20, 0], opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 2 + Math.random() * 3, repeat: Infinity, delay: Math.random() * 2 }}
            />
          ))}
        </div>

        <div className="max-w-screen-xl mx-auto relative z-10">
          <div className="text-center mb-8">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <Badge className="mb-4 px-4 py-1.5 text-white border-violet-700/50" style={{ background: 'rgba(124,58,237,0.3)' }}>
                <Sparkles className="w-3 h-3 mr-1" />
                WB Cases — Gamification
              </Badge>
              <h1 className="text-white mb-3" style={{ fontSize: '2.5rem', fontWeight: 900, lineHeight: 1.1 }}>
                🎮 Открывай кейсы,<br />
                <span style={{ background: 'linear-gradient(90deg, #9b30ff, #e879f9)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                  выигрывай призы!
                </span>
              </h1>
              <p className="text-white/50 max-w-xl mx-auto">
                Тратьте WB монеты на кейсы и выигрывайте реальные товары, скидки и бонусы
              </p>
            </motion.div>
          </div>

          {/* Coins panel */}
          <div className="max-w-md mx-auto rounded-2xl p-4 mb-2" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(10px)' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(251,191,36,0.2)' }}>
                  <Zap className="w-5 h-5" style={{ color: '#fbbf24' }} />
                </div>
                <div>
                  <p className="text-white/50 text-xs">WB Монеты</p>
                  <p className="text-white" style={{ fontWeight: 800, fontSize: '1.25rem' }}>{coins.toLocaleString('ru-RU')}</p>
                </div>
              </div>
              <Button
                onClick={() => addCoins(500)}
                size="sm"
                className="text-white rounded-xl"
                style={{ background: 'linear-gradient(135deg, #7c3aed, #9b30ff)' }}
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                +500 монет
              </Button>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-white/40">
                <span>До следующего уровня</span>
                <span>{Math.round(progressToNext)}%</span>
              </div>
              <Progress value={progressToNext} className="h-1.5" style={{ background: 'rgba(255,255,255,0.1)' }} />
            </div>
          </div>
        </div>
      </div>

      {/* Cases grid */}
      <div className="max-w-screen-xl mx-auto px-4 py-10">
        <div className="flex items-center gap-2 mb-6">
          <Gift className="w-5 h-5" style={{ color: '#9b30ff' }} />
          <h2 className="text-white" style={{ fontWeight: 700 }}>Доступные кейсы</h2>
          <Badge className="ml-2 text-white/60 border-white/10" style={{ background: 'rgba(255,255,255,0.05)' }}>
            {wbCases.length} кейсов
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {wbCases.map(wbCase => (
            <CaseCard key={wbCase.id} wbCase={wbCase} onOpen={() => handleOpenCase(wbCase)} />
          ))}
        </div>

        {/* How it works */}
        <div className="mt-12 rounded-2xl p-6" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <h3 className="text-white mb-6 text-center" style={{ fontWeight: 700 }}>Как это работает?</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              { step: '01', icon: '🪙', title: 'Получи монеты', desc: 'Зарабатывай WB монеты за покупки или купи их' },
              { step: '02', icon: '🎁', title: 'Выбери кейс', desc: 'Выбери кейс по душе и тратам' },
              { step: '03', icon: '🎲', title: 'Крути и жди', desc: 'Смотри анимацию открытия и жди результата' },
              { step: '04', icon: '🏆', title: 'Забери приз', desc: 'Получи выигранный товар или скидку' },
            ].map(item => (
              <div key={item.step} className="text-center">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3" style={{ background: 'rgba(155,48,255,0.2)' }}>
                  <span className="text-2xl">{item.icon}</span>
                </div>
                <p className="text-white text-sm mb-1" style={{ fontWeight: 700 }}>{item.title}</p>
                <p className="text-white/40 text-xs">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Inventory */}
        {inventory.length > 0 && (
          <div className="mt-10">
            <div className="flex items-center gap-2 mb-4">
              <Trophy className="w-5 h-5" style={{ color: '#fbbf24' }} />
              <h3 className="text-white" style={{ fontWeight: 700 }}>Мой инвентарь</h3>
              <Badge className="ml-1 text-white/60" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
                {inventory.length} предметов
              </Badge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {inventory.map((item, i) => {
                const cfg = RARITY_CONFIG[item.rarity];
                return (
                  <motion.div
                    key={`${item.id}-${i}`}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="rounded-xl p-3 flex flex-col items-center gap-1.5 text-center"
                    style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
                  >
                    {item.image ? (
                      <ImageWithFallback src={item.image} alt={item.name} className="w-12 h-12 object-cover rounded-lg" />
                    ) : (
                      <span className="text-3xl">{item.emoji || '🎁'}</span>
                    )}
                    <p className="text-xs leading-tight line-clamp-2" style={{ color: cfg.color, fontWeight: 600 }}>
                      {item.name}
                    </p>
                    <RarityBadge rarity={item.rarity} />
                    <p className="text-white/30 text-xs">{item.wonAt}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Case opening dialog */}
      <CaseOpeningDialog
        wbCase={selectedCase}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  );
}