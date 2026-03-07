import { Outlet } from 'react-router';
import { Navbar } from '../components/Navbar';

export function Root() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#f5f5f7' }}>
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="text-white py-10 mt-8" style={{ background: '#0f0220' }}>
        <div className="max-w-screen-xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            <div>
              <h3 className="text-sm mb-3" style={{ color: '#c084fc' }}>Покупателям</h3>
              <ul className="space-y-2 text-xs text-white/50">
                <li><a href="#" className="hover:text-white transition-colors">Как сделать заказ</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Условия доставки</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Возврат товаров</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Оплата</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm mb-3" style={{ color: '#c084fc' }}>Продавцам</h3>
              <ul className="space-y-2 text-xs text-white/50">
                <li><a href="#" className="hover:text-white transition-colors">Стать продавцом</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Личный кабинет</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Аналитика</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Реклама</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm mb-3" style={{ color: '#c084fc' }}>WB Cases</h3>
              <ul className="space-y-2 text-xs text-white/50">
                <li><a href="#" className="hover:text-white transition-colors">Как работает</a></li>
                <li><a href="#" className="hover:text-white transition-colors">WB Монеты</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Таблица призов</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Правила</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm mb-3" style={{ color: '#c084fc' }}>Компания</h3>
              <ul className="space-y-2 text-xs text-white/50">
                <li><a href="#" className="hover:text-white transition-colors">О нас</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Вакансии</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Пресс-центр</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Реквизиты</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10 pt-6 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded flex items-center justify-center" style={{ background: '#9b30ff' }}>
                <span className="text-white text-xs font-black">W</span>
              </div>
              <span className="text-white/40 text-xs">© 2024 Wildberries Clone. Все права защищены.</span>
            </div>
            <div className="flex gap-4 text-xs text-white/30">
              <a href="#" className="hover:text-white/60 transition-colors">Политика конфиденциальности</a>
              <a href="#" className="hover:text-white/60 transition-colors">Пользовательское соглашение</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
