import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { formatEtb } from '../lib/api';
import { LanguageSelect } from './LanguageSelect';
import { SafeImage } from './SafeImage';

export function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { items, itemCount, subtotalEtb, isDrawerOpen, openDrawer, closeDrawer, updateQuantity, removeItem } =
    useCart();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const isCustomer = user?.role === 'USER';

  const displayLinks = isCustomer
    ? [
        { to: '/', label: t('nav.catalog') },
        { to: '/sell', label: t('nav.sell') },
        { to: '/orders', label: t('nav.myOrders') },
      ]
    : [
        { to: '/', label: t('nav.catalog') },
        { to: '/sell', label: t('nav.sell') },
        { to: '/orders', label: t('nav.orders') },
        { to: '/login', label: t('nav.signIn') },
      ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-zone Top Bar Contract: Brand — Nav Links — Primary Action */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            Electronics Seller And buyer
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]">
            {displayLinks.map((link) => {
              const active =
                link.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0F172A] ${
                    active ? 'text-[#0F172A] underline underline-offset-8 decoration-[#0A4D3C] decoration-2' : ''
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            {isCustomer && (
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="whitespace-nowrap shrink-0 text-[#475569] hover:text-[#0F172A] transition-colors cursor-pointer"
              >
                {t('nav.signOut')}
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <LanguageSelect />
            <button
              type="button"
              onClick={openDrawer}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 stroke-[1.75]" />
              <span className="tabular-nums">
                {t('nav.bag')} ({itemCount})
              </span>
            </button>
          </div>
        </div>

        {/* Compact mobile nav row */}
        <nav className="md:hidden flex items-center gap-5 px-6 pb-2.5 text-xs font-medium text-[#475569] overflow-x-auto">
          {displayLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="whitespace-nowrap shrink-0 hover:text-[#0F172A]"
            >
              {link.label}
            </Link>
          ))}
          {isCustomer && (
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="whitespace-nowrap shrink-0 hover:text-[#0F172A]"
            >
              {t('nav.signOut')}
            </button>
          )}
        </nav>
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet Customer Footer — ZERO management panel links */}
      <footer className="border-t border-[#E2E8F0] bg-white mt-20">
        <div className="max-w-[1200px] mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-display text-sm font-semibold text-[#0F172A]">Electronics Seller And buyer</p>
            <p className="text-xs text-[#475569] mt-1">{t('footer.tagline')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#475569]">
            <Link to="/" className="hover:text-[#0F172A] transition-colors whitespace-nowrap">
              {t('nav.catalog')}
            </Link>
            <Link to="/sell" className="hover:text-[#0F172A] transition-colors whitespace-nowrap">
              {t('nav.sellFull')}
            </Link>
            <Link to="/orders" className="hover:text-[#0F172A] transition-colors whitespace-nowrap">
              {t('nav.orderTracking')}
            </Link>
          </div>
        </div>
      </footer>

      {/* Shopping Bag Slide-Over Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={t('bag.title')}>
          <div
            className="fixed inset-0 bg-[#0F172A]/40 transition-opacity"
            onClick={closeDrawer}
          />
          <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-[#E2E8F0] flex flex-col">
            <div className="px-6 py-5 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('bag.title')} ({itemCount})
              </h2>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label={t('bag.close')}
                className="p-2 -mr-2 text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 divide-y divide-[#E2E8F0]">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <ShoppingBag className="w-8 h-8 text-slate-300 mb-3 stroke-[1.5]" />
                  <p className="text-sm font-medium text-[#0F172A]">{t('bag.empty')}</p>
                  <p className="text-xs text-[#475569] mt-1 max-w-[240px]">{t('bag.emptyDesc')}</p>
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      navigate('/');
                    }}
                    className="mt-5 px-4 py-2 text-xs font-semibold text-[#0F172A] border border-[#E2E8F0] rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    {t('bag.browse')}
                  </button>
                </div>
              ) : (
                items.map((item) => (
                  <div key={item.productId} className="py-4 flex gap-4">
                    <div className="w-20 h-16 rounded-md overflow-hidden bg-slate-100 shrink-0">
                      <SafeImage src={item.image} alt={item.title} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-[#475569]">{item.brand}</p>
                      <p className="text-sm font-medium text-[#0F172A] truncate">{item.title}</p>
                      <p className="font-mono text-xs tabular-nums text-[#0F172A] mt-1">
                        {formatEtb(item.priceEtb)}
                      </p>
                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-[#E2E8F0] rounded-md">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="p-1.5 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-mono tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="p-1.5 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId)}
                          aria-label={`Remove ${item.title}`}
                          className="p-1.5 text-[#475569] hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <div className="px-6 py-5 border-t border-[#E2E8F0] bg-[#F8FAFC]">
                <div className="flex items-center justify-between text-sm mb-4">
                  <span className="text-[#475569]">{t('bag.subtotal')}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                    {formatEtb(subtotalEtb)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    navigate('/checkout');
                  }}
                  className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg transition-colors cursor-pointer"
                >
                  {t('bag.checkoutCta')}
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
