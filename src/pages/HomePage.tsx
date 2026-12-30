import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Headphones,
  Laptop,
  LayoutGrid,
  Monitor,
  Mouse,
  Package,
  PlusCircle,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Tablet,
  Truck,
  X,
} from 'lucide-react';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { SafeImage } from '../components/SafeImage';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch, CATEGORIES, formatEtb } from '../lib/api';
import type { Product } from '../types';

function CategoryIcon({ category, className }: { category: string; className?: string }) {
  switch (category) {
    case 'Smartphones':
      return <Smartphone className={className} />;
    case 'Laptops':
      return <Laptop className={className} />;
    case 'Cameras':
      return <Camera className={className} />;
    case 'Audio':
      return <Headphones className={className} />;
    case 'Desktops':
      return <Monitor className={className} />;
    case 'Mice':
      return <Mouse className={className} />;
    case 'Tablets':
      return <Tablet className={className} />;
    case 'Bundles':
      return <Package className={className} />;
    case 'Others':
      return <Settings className={className} />;
    default:
      return <LayoutGrid className={className} />;
  }
}

export function HomePage() {
  const { addItem } = useCart();
  const { t, tCategory, tCondition } = useLanguage();
  const location = useLocation();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ products: Product[] }>('/api/products')
      .then((prodRes) => {
        if (!active) return;
        setProducts(prodRes.products);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load catalog.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const state = location.state as { openSearch?: boolean; scrollToCatalog?: boolean } | null;
    if (state?.openSearch) {
      setSearchOpen(true);
      setTimeout(() => searchInputRef.current?.focus(), 60);
    } else if (state?.scrollToCatalog) {
      setTimeout(() => {
        document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, [location.state]);

  const toggleSearch = () => {
    setSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => searchInputRef.current?.focus(), 60);
      }
      return next;
    });
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch = category === 'All' || p.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, category, search]);

  const orderedCategories = useMemo(() => {
    const priority = ['Smartphones', 'Laptops', 'Cameras', 'Audio', 'Tablets', 'Desktops', 'Mice', 'Bundles', 'Others', 'All'];
    return priority.filter((c) => CATEGORIES.includes(c));
  }, []);

  const features = [
    {
      title: t('why.testedTitle'),
      sub: t('why.testedSub'),
      icon: BadgeCheck,
      iconBg: 'bg-[#FBEAE8] text-[#B9382C]',
    },
    {
      title: t('why.paymentTitle'),
      sub: t('why.paymentSub'),
      icon: CreditCard,
      iconBg: 'bg-[#E6F2EC] text-[#0C5A46]',
    },
    {
      title: t('why.deliveryTitle'),
      sub: t('why.deliverySub'),
      icon: Truck,
      iconBg: 'bg-[#F1EFE9] text-[#283B35]',
    },
    {
      title: t('why.safeTitle'),
      sub: t('why.safeSub'),
      icon: ShieldCheck,
      iconBg: 'bg-[#EBF1EE] text-[#0C4F3E]',
    },
  ];

  return (
    <StorefrontLayout onSearchClick={toggleSearch} isSearchActive={searchOpen}>
      {/* Horizontal Category Chip Bar */}
      <div className="w-full bg-white border-b border-[#E5E2D9]">
        <div className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {orderedCategories.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0C4F3E] text-white border-[#0C4F3E]'
                    : 'bg-white text-[#24342F] border-[#DDD9CE] hover:border-[#0C4F3E]/50 hover:bg-[#F7F6F2]'
                }`}
              >
                <CategoryIcon
                  category={cat}
                  className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#A7F3D0]' : 'text-[#5C6964]'}`}
                />
                <span>{tCategory(cat)}</span>
              </button>
            );
          })}
        </div>

        {/* Expandable Search Bar (Mobile header search toggle) */}
        {searchOpen && (
          <div className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 pb-3 pt-0.5">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#5C6964] absolute left-3 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('catalog.searchPlaceholder')}
                className="w-full pl-9 pr-9 py-2.5 text-sm bg-[#F7F6F2] border border-[#DDD9CE] rounded-xl text-[#14231E] placeholder:text-[#76827D] focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/25 focus:border-[#0C5A46]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 p-1 text-[#5C6964] hover:text-[#14231E] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Hero Dark Teal-Slate Showcase Card */}
      <section className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 pt-3.5 sm:pt-6">
        <div
          className="relative rounded-2xl overflow-hidden text-white shadow-[0_8px_24px_rgba(12,42,35,0.14)]"
          style={{
            background:
              'linear-gradient(125deg, #13463A 0%, #173740 52%, #1D3540 100%)',
          }}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
            {/* Hero Copy */}
            <div className="relative z-10 md:col-span-7 p-5 sm:p-8 lg:p-11 flex flex-col justify-center">
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.18]"
                style={{ fontSize: 'clamp(1.45rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
              >
                {t('hero.title')}
              </h1>
              <p className="mt-2.5 sm:mt-4 text-[13px] sm:text-[15px] leading-[1.55] text-[#DCE7E3] max-w-xl">
                {t('hero.desc')}
              </p>

              {/* Translucent Verification Strip */}
              <div className="mt-4 sm:mt-6 inline-flex items-center gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-white/10 border border-white/15 backdrop-blur-sm w-fit max-w-full">
                <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
                <span className="text-[11px] sm:text-xs font-medium text-[#EEF5F2] leading-snug">
                  {t('hero.verifiedBadge')}
                </span>
              </div>
            </div>

            {/* Hero Electronics Visual */}
            <div className="relative md:col-span-5 min-h-[165px] sm:min-h-[220px] md:min-h-[300px] lg:min-h-[340px] overflow-hidden">
              <SafeImage
                src="/src/assets/images/hero_verified_bundle_1798618821339.jpg"
                alt="Verified silver laptop, titanium smartphone, and wireless headphones"
                className="w-full h-full object-cover object-center"
              />
              {/* Soft edge blend into card gradient */}
              <div
                aria-hidden="true"
                className="hidden md:block absolute inset-y-0 left-0 w-24 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(to right, #173740 0%, rgba(23,55,64,0) 100%)',
                }}
              />
              <div
                aria-hidden="true"
                className="md:hidden absolute inset-x-0 top-0 h-10 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(to bottom, #173740 0%, rgba(23,55,64,0) 100%)',
                }}
              />
            </div>
          </div>
        </div>

        {/* Side-by-Side Primary Action Buttons */}
        <div className="mt-3.5 sm:mt-5 grid grid-cols-2 md:flex md:items-center gap-2.5 sm:gap-3.5">
          <a
            href="#catalog"
            className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 text-[12px] sm:text-sm font-semibold text-white bg-[#0C5A46] hover:bg-[#084435] rounded-xl shadow-[0_2px_6px_rgba(12,90,70,0.2)] transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('hero.explore')}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
          </a>
          <Link
            to="/sell"
            className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 text-[12px] sm:text-sm font-semibold text-[#14231E] bg-white hover:bg-[#F7F6F2] border border-[#D8D4C9] rounded-xl transition-colors whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4 shrink-0 text-[#0C5A46]" />
            <span className="truncate">{t('hero.sell')}</span>
          </Link>
        </div>
      </section>

      {/* Why Choose Us? — 2x2 Mobile / 4-col Desktop Feature Cards */}
      <section className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 pt-6 sm:pt-9">
        <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#14231E] mb-3.5 sm:mb-4">
          {t('why.title')}
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="bg-white border border-[#E5E2D9] rounded-xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 shadow-[0_1px_2px_rgba(20,35,30,0.04)]"
              >
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center shrink-0 ${feat.iconBg}`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2]" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[12.5px] sm:text-sm font-bold text-[#14231E] leading-tight truncate">
                    {feat.title}
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#5C6964] mt-0.5 leading-snug line-clamp-2">
                    {feat.sub}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Products Catalog Grid */}
      <section id="catalog" className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 pt-7 sm:pt-11">
        <div className="flex items-center justify-between gap-4 mb-4 sm:mb-6">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-[#14231E] truncate">
              {category === 'All' ? t('catalog.title') : tCategory(category)}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#5C6964] mt-0.5">
              {filteredProducts.length === 1
                ? t('catalog.countOne', { count: filteredProducts.length })
                : t('catalog.countMany', { count: filteredProducts.length })}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Desktop Inline Search */}
            <div className="relative hidden md:block w-64">
              <Search className="w-4 h-4 text-[#5C6964] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('catalog.searchPlaceholder')}
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DDD9CE] rounded-xl text-[#14231E] placeholder:text-[#76827D] focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setSearch('');
              }}
              className="inline-flex items-center gap-0.5 text-xs sm:text-sm font-semibold text-[#0C5A46] hover:text-[#084435] whitespace-nowrap cursor-pointer"
            >
              <span>{t('catalog.viewAll')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-white border border-[#E5E2D9] rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#EAE7DF]" />
                <div className="p-3 sm:p-4 space-y-2.5">
                  <div className="h-3.5 w-3/4 bg-[#EAE7DF] rounded" />
                  <div className="h-4 w-1/2 bg-[#EAE7DF] rounded" />
                  <div className="h-7 w-full bg-[#EAE7DF] rounded" />
                </div>
              </div>
            ))}
          </div>
        )}

        {error && !loading && (
          <div className="border border-red-200 bg-red-50/80 rounded-xl p-5 text-sm text-red-800">
            {error}
          </div>
        )}

        {!loading && !error && filteredProducts.length === 0 && (
          <div className="border border-[#E5E2D9] bg-white rounded-xl p-10 text-center">
            <p className="text-sm font-semibold text-[#14231E]">{t('catalog.emptyTitle')}</p>
            <p className="text-xs text-[#5C6964] mt-1">{t('catalog.emptyDesc')}</p>
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setSearch('');
              }}
              className="mt-4 px-4 py-2 text-xs font-semibold text-[#14231E] border border-[#D8D4C9] rounded-lg hover:bg-[#F7F6F2] cursor-pointer"
            >
              {t('catalog.resetFilters')}
            </button>
          </div>
        )}

        {!loading && !error && filteredProducts.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-5">
            {filteredProducts.map((product) => (
              <article
                key={product.id}
                className="group bg-white border border-[#E5E2D9] rounded-xl overflow-hidden flex flex-col shadow-[0_1px_2px_rgba(20,35,30,0.04)] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <Link
                  to={`/product/${product.id}`}
                  className="relative block aspect-[4/3] bg-[#F7F6F2] overflow-hidden"
                >
                  <SafeImage
                    src={product.images[0]}
                    alt={product.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span
                    className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-semibold tracking-tight ${
                      product.stock > 0
                        ? 'bg-[#E3EFEA]/95 text-[#0C5A46]'
                        : 'bg-[#ECEAE3]/95 text-[#5C6964]'
                    }`}
                  >
                    {product.stock > 0 ? t('catalog.verified') : t('catalog.soldOut')}
                  </span>
                </Link>

                <div className="p-3 sm:p-4 flex-1 flex flex-col">
                  <Link
                    to={`/product/${product.id}`}
                    className="font-display text-[13px] sm:text-[15px] font-semibold text-[#14231E] hover:text-[#0C5A46] transition-colors leading-snug line-clamp-1 sm:line-clamp-2"
                  >
                    {product.title}
                  </Link>

                  <p className="mt-1 font-mono text-[13px] sm:text-[15px] font-bold tabular-nums text-[#0C5A46]">
                    {formatEtb(product.priceEtb)}
                  </p>

                  <div className="mt-auto pt-2.5 flex items-center justify-between gap-2">
                    <span className="text-[10.5px] sm:text-xs text-[#5C6964] truncate">
                      {tCondition(product.condition)}
                    </span>
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => addItem(product, 1)}
                      className="px-3 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold text-white bg-[#0C5A46] hover:bg-[#084435] rounded-lg transition-colors disabled:bg-[#C7C2B6] disabled:text-[#5C6964] disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {product.stock > 0 ? t('catalog.buy') : t('catalog.soldOut')}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Secondary Editorial Callout — Sell Your Device */}
      <section className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 pt-9 sm:pt-12">
        <div className="bg-white border border-[#E5E2D9] rounded-2xl p-6 sm:p-9 md:p-11 grid md:grid-cols-12 gap-6 items-center shadow-[0_1px_2px_rgba(20,35,30,0.04)]">
          <div className="md:col-span-8">
            <h2
              className="font-display text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-[#14231E]"
              style={{ textWrap: 'balance' }}
            >
              {t('sellBand.title')}
            </h2>
            <p className="mt-2.5 text-[13px] sm:text-sm leading-relaxed text-[#5C6964] max-w-2xl">
              {t('sellBand.desc')}
            </p>
          </div>
          <div className="md:col-span-4 flex md:justify-end">
            <Link
              to="/sell"
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#14231E] hover:bg-[#0C4F3E] rounded-xl transition-colors whitespace-nowrap"
            >
              {t('sellBand.cta')}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </StorefrontLayout>
  );
}
