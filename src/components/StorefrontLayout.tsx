import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CircleDollarSign,
  ClipboardList,
  Home,
  LayoutGrid,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { formatEtb } from '../lib/api';
import { LanguageSelect } from './LanguageSelect';
import { SafeImage } from './SafeImage';

interface StorefrontLayoutProps {
  children: React.ReactNode;
  onSearchClick?: () => void;
  isSearchActive?: boolean;
}

function BrandMark() {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className="w-8 h-8 sm:w-9 sm:h-9 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="8"
        y="3"
        width="20"
        height="30"
        rx="4"
        stroke="#E4F2EC"
        strokeWidth="2"
        fill="rgba(255,255,255,0.06)"
      />
      <path d="M15 7.5H21" stroke="#E4F2EC" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="18" cy="28.5" r="1.4" fill="#E4F2EC" />
      <path
        d="M12.5 16L22.5 16M22.5 16L19.5 13M22.5 16L19.5 19"
        stroke="#86EFAC"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 21.5L13.5 21.5M13.5 21.5L16.5 18.5M13.5 21.5L16.5 24.5"
        stroke="#E4F2EC"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="5" cy="14" r="1.8" fill="#86EFAC" />
      <path d="M6.8 14H8" stroke="#86EFAC" strokeWidth="1.4" />
      <circle cx="31" cy="22" r="1.8" fill="#E4F2EC" />
      <path d="M28 22H29.2" stroke="#E4F2EC" strokeWidth="1.4" />
    </svg>
  );
}

export function StorefrontLayout({
  children,
  onSearchClick,
  isSearchActive = false,
}: StorefrontLayoutProps) {
  const { user, logout } = useAuth();
  const {
    items,
    itemCount,
    subtotalEtb,
    isDrawerOpen,
    openDrawer,
    closeDrawer,
    updateQuantity,
    removeItem,
  } = useCart();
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

  const handleHeaderSearch = () => {
    if (onSearchClick) {
      onSearchClick();
      return;
    }
    navigate('/', { state: { openSearch: true } });
  };

  const handleCategoriesNav = () => {
    if (location.pathname === '/') {
      const el = document.getElementById('catalog');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    navigate('/', { state: { scrollToCatalog: true } });
  };

  const isHomeActive = location.pathname === '/' && !location.hash;
  const isSellActive = location.pathname.startsWith('/sell');
  const isOrdersActive = location.pathname.startsWith('/orders');
  const isAccountActive = location.pathname.startsWith('/login');

  return (
    <div className="min-h-dvh w-full flex flex-col bg-[#F4F3EE] text-[#14231E]">
      {/* Deep Forest Green Top Header */}
      <header className="sticky top-0 z-30 w-full bg-[#0C4F3E] text-white shadow-sm">
        <div className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 h-[56px] sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
          {/* Brand Zone */}
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0 group">
            <BrandMark />
            <div className="leading-tight min-w-0">
              <p className="font-display text-[13px] sm:text-[15px] font-bold tracking-tight text-white whitespace-nowrap">
                <span className="md:hidden block leading-[1.08]">Electronics</span>
                <span className="md:hidden block text-[12px] font-semibold leading-[1.12] text-white/95">
                  Seller &amp; Buyer
                </span>
                <span className="hidden md:inline">Electronics Seller And buyer</span>
              </p>
              <p className="hidden sm:block text-[10px] text-[#B7DDD0] leading-tight truncate">
                {t('brand.subtitle')}
              </p>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-white/80">
            {displayLinks.map((link) => {
              const active =
                link.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                    active ? 'text-white underline underline-offset-8 decoration-[#86EFAC] decoration-2' : ''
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
                className="whitespace-nowrap shrink-0 text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                {t('nav.signOut')}
              </button>
            )}
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleHeaderSearch}
              aria-label={t('catalog.searchPlaceholder')}
              aria-pressed={isSearchActive}
              className={`md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors cursor-pointer ${
                isSearchActive ? 'bg-white/20 text-white' : 'text-white/90 hover:bg-white/10'
              }`}
            >
              <Search className="w-[18px] h-[18px] stroke-[2]" />
            </button>

            <LanguageSelect tone="dark" />

            <button
              type="button"
              onClick={openDrawer}
              aria-label={`${t('nav.bag')} (${itemCount})`}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[1.9]" />
              <span className="tabular-nums hidden sm:inline">
                {t('nav.bag')} ({itemCount})
              </span>
              <span className="tabular-nums sm:hidden">{itemCount}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full min-w-0">{children}</main>

      {/* Quiet Customer Footer — ZERO management panel links */}
      <footer className="w-full border-t border-[#E5E2D9] bg-white mt-10 md:mt-16">
        <div className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 pb-20 md:pb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="font-display text-sm font-bold text-[#14231E]">
              Electronics Seller And buyer
            </p>
            <p className="text-xs text-[#5C6964] mt-1">{t('footer.tagline')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 sm:gap-6 text-xs font-medium text-[#5C6964]">
            <Link to="/" className="hover:text-[#0C4F3E] transition-colors whitespace-nowrap">
              {t('nav.catalog')}
            </Link>
            <Link to="/sell" className="hover:text-[#0C4F3E] transition-colors whitespace-nowrap">
              {t('nav.sellFull')}
            </Link>
            <Link to="/orders" className="hover:text-[#0C4F3E] transition-colors whitespace-nowrap">
              {t('nav.orderTracking')}
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (matching app screenshot) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E2D9] pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-[58px] px-1">
          <Link
            to="/"
            className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
              isHomeActive ? 'text-[#0C4F3E]' : 'text-[#5C6964] hover:text-[#14231E]'
            }`}
          >
            <Home
              className="w-5 h-5"
              strokeWidth={isHomeActive ? 2.25 : 1.75}
              fill={isHomeActive ? 'rgba(12,79,62,0.14)' : 'none'}
            />
            <span className={`text-[10px] mt-1 leading-none truncate max-w-full px-0.5 ${isHomeActive ? 'font-bold' : 'font-medium'}`}>
              {t('nav.home')}
            </span>
          </Link>

          <button
            type="button"
            onClick={handleCategoriesNav}
            className="flex flex-col items-center justify-center h-full min-h-[44px] text-[#5C6964] hover:text-[#0C4F3E] transition-colors cursor-pointer"
          >
            <LayoutGrid className="w-5 h-5" strokeWidth={1.75} />
            <span className="text-[10px] font-medium mt-1 leading-none truncate max-w-full px-0.5">
              {t('nav.categories')}
            </span>
          </button>

          <Link
            to="/sell"
            className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
              isSellActive ? 'text-[#0C4F3E]' : 'text-[#5C6964] hover:text-[#14231E]'
            }`}
          >
            <CircleDollarSign
              className="w-5 h-5"
              strokeWidth={isSellActive ? 2.25 : 1.75}
              fill={isSellActive ? 'rgba(12,79,62,0.14)' : 'none'}
            />
            <span className={`text-[10px] mt-1 leading-none truncate max-w-full px-0.5 ${isSellActive ? 'font-bold' : 'font-medium'}`}>
              {t('nav.sell')}
            </span>
          </Link>

          <Link
            to="/orders"
            className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
              isOrdersActive ? 'text-[#0C4F3E]' : 'text-[#5C6964] hover:text-[#14231E]'
            }`}
          >
            <ClipboardList
              className="w-5 h-5"
              strokeWidth={isOrdersActive ? 2.25 : 1.75}
              fill={isOrdersActive ? 'rgba(12,79,62,0.14)' : 'none'}
            />
            <span className={`text-[10px] mt-1 leading-none truncate max-w-full px-0.5 ${isOrdersActive ? 'font-bold' : 'font-medium'}`}>
              {t('nav.orders')}
            </span>
          </Link>

          <Link
            to={isCustomer ? '/orders' : '/login'}
            className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
              isAccountActive ? 'text-[#0C4F3E]' : 'text-[#5C6964] hover:text-[#14231E]'
            }`}
          >
            <User
              className="w-5 h-5"
              strokeWidth={isAccountActive ? 2.25 : 1.75}
              fill={isAccountActive ? 'rgba(12,79,62,0.14)' : 'none'}
            />
            <span className={`text-[10px] mt-1 leading-none truncate max-w-full px-0.5 ${isAccountActive ? 'font-bold' : 'font-medium'}`}>
              {t('nav.account')}
            </span>
          </Link>
        </div>
      </nav>

      {/* Shopping Bag Slide-Over Drawer */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={t('bag.title')}
        >
          <div className="fixed inset-0 bg-[#14231E]/45 transition-opacity" onClick={closeDrawer} />
          <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-[#E5E2D9] flex flex-col">
            <div className="px-5 sm:px-6 py-4 sm:py-5 border-b border-[#E5E2D9] flex items-center justify-between bg-[#0C4F3E] text-white">
              <h2 className="font-display text-base font-semibold">
                {t('bag.title')} ({itemCount})
              </h2>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label={t('bag.close')}
                className="p-2 -mr-2 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 divide-y divide-[#E5E2D9]">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <ShoppingBag className="w-8 h-8 text-[#C7C2B6] mb-3 stroke-[1.5]" />
                  <p className="text-sm font-semibold text-[#14231E]">{t('bag.empty')}</p>
                  <p className="text-xs text-[#5C6964] mt-1 max-w-[240px]">{t('bag.emptyDesc')}</p>
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      navigate('/');
                    }}
                    className="mt-5 px-4 py-2 text-xs font-semibold text-[#14231E] border border-[#E5E2D9] rounded-lg hover:bg-[#F7F6F2] cursor-pointer"
                  >
                    {t('bag.browse')}
                  </button>
                </div>
              ) : (
                items.map((item) => (
                  <div key={item.productId} className="py-4 flex gap-3.5">
                    <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#F7F6F2] border border-[#E5E2D9] shrink-0">
                      <SafeImage src={item.image} alt={item.title} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] text-[#5C6964]">{item.brand}</p>
                      <p className="text-sm font-semibold text-[#14231E] truncate">{item.title}</p>
                      <p className="font-mono text-xs font-bold tabular-nums text-[#0C5A46] mt-1">
                        {formatEtb(item.priceEtb)}
                      </p>
                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-[#E5E2D9] rounded-lg bg-[#F7F6F2]">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="p-1.5 text-[#5C6964] hover:text-[#14231E] cursor-pointer"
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
                            className="p-1.5 text-[#5C6964] hover:text-[#14231E] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId)}
                          aria-label={`Remove ${item.title}`}
                          className="p-1.5 text-[#5C6964] hover:text-red-700 cursor-pointer"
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
              <div className="px-5 sm:px-6 py-5 border-t border-[#E5E2D9] bg-[#F7F6F2]">
                <div className="flex items-center justify-between text-sm mb-4">
                  <span className="text-[#5C6964]">{t('bag.subtotal')}</span>
                  <span className="font-mono font-bold tabular-nums text-[#14231E]">
                    {formatEtb(subtotalEtb)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    navigate('/checkout');
                  }}
                  className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0C5A46] hover:bg-[#084435] rounded-xl transition-colors cursor-pointer"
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
