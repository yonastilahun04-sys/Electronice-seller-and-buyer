import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { SafeImage } from '../components/SafeImage';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch, CATEGORIES, formatEtb } from '../lib/api';
import type { Product, PublicSettings } from '../types';

export function HomePage() {
  const { addItem } = useCart();
  const { t, tCategory, tCondition } = useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiFetch<{ products: Product[] }>('/api/products'),
      apiFetch<PublicSettings>('/api/settings/public'),
    ])
      .then(([prodRes, setRes]) => {
        if (!active) return;
        setProducts(prodRes.products);
        setSettings(setRes);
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

  return (
    <StorefrontLayout>
      {/* Split Campaign Hero */}
      <section className="max-w-[1200px] mx-auto px-6 pt-10 pb-8">
        <div className="grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center py-4 lg:py-10">
            <h1
              className="font-display font-bold text-[#0F172A] tracking-tight leading-[1.15]"
              style={{ fontSize: 'clamp(2.1rem, 3.6vw, 3.25rem)', textWrap: 'balance' }}
            >
              {t('hero.title')}
            </h1>
            <p className="mt-5 text-[15px] leading-[1.7] text-[#475569] max-w-md">
              {t('hero.desc')}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#catalog"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg transition-colors whitespace-nowrap"
              >
                {t('hero.explore')}
                <ArrowRight className="w-4 h-4" />
              </a>
              <Link
                to="/sell"
                className="inline-flex items-center px-5 py-3 text-sm font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                {t('hero.sell')}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl overflow-hidden bg-slate-200 border border-[#E2E8F0] min-h-[280px] lg:min-h-[420px]">
            <SafeImage
              src="/src/assets/images/hero_electronics_studio_1798554830741.jpg"
              alt="Curated aluminum laptop, titanium smartphone, and wireless studio headphones on slate stone"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Full-width 4-column summary strip */}
        <div className="mt-8 pt-8 border-t border-[#E2E8F0] grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs text-[#475569]">{t('trust.paymentLabel')}</p>
            <p className="mt-1 font-display text-sm font-semibold text-[#0F172A]">
              {t('trust.paymentVal')}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#475569]">{t('trust.warrantyLabel')}</p>
            <p className="mt-1 font-display text-sm font-semibold text-[#0F172A]">
              {t('trust.warrantyVal')}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#475569]">{t('trust.deliveryLabel')}</p>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0F172A]">
              {settings ? formatEtb(settings.freeDeliveryThresholdEtb) : 'Addis Ababa'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#475569]">{t('trust.reviewLabel')}</p>
            <p className="mt-1 font-display text-sm font-semibold text-[#0F172A]">
              {t('trust.reviewVal')}
            </p>
          </div>
        </div>
      </section>

      {/* Featured Catalog Section */}
      <section id="catalog" className="max-w-[1200px] mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
              {t('catalog.title')}
            </h2>
            <p className="text-sm text-[#475569] mt-1">
              {filteredProducts.length === 1
                ? t('catalog.countOne', { count: filteredProducts.length })
                : t('catalog.countMany', { count: filteredProducts.length })}
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('catalog.searchPlaceholder')}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A4D3C]/20 focus:border-[#0A4D3C]"
            />
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto mb-8 w-fit max-w-full">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {tCategory(cat)}
            </button>
          ))}
        </div>

        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-100" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-slate-100 rounded" />
                  <div className="h-4 w-3/4 bg-slate-100 rounded" />
                  <div className="h-4 w-1/3 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        )}

        {error && !loading && (
          <div className="border border-red-200 bg-red-50/60 rounded-xl p-6 text-sm text-red-800">
            {error}
          </div>
        )}

        {!loading && !error && filteredProducts.length === 0 && (
          <div className="border border-[#E2E8F0] bg-white rounded-xl p-12 text-center">
            <p className="text-sm font-medium text-[#0F172A]">{t('catalog.emptyTitle')}</p>
            <p className="text-xs text-[#475569] mt-1">{t('catalog.emptyDesc')}</p>
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setSearch('');
              }}
              className="mt-4 px-4 py-2 text-xs font-semibold text-[#0F172A] border border-[#E2E8F0] rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              {t('catalog.resetFilters')}
            </button>
          </div>
        )}

        {!loading && !error && filteredProducts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredProducts.map((product) => (
              <article
                key={product.id}
                className="group bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <Link to={`/product/${product.id}`} className="block aspect-[4/3] bg-slate-100 overflow-hidden">
                  <SafeImage
                    src={product.images[0]}
                    alt={product.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </Link>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-xs text-[#475569] flex-wrap">
                    <span>{tCategory(product.category)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tCondition(product.condition)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {product.stock > 0
                        ? t('catalog.inStock', { count: product.stock })
                        : t('catalog.soldOut')}
                    </span>
                  </div>

                  <Link
                    to={`/product/${product.id}`}
                    className="mt-2 font-display text-base font-semibold text-[#0F172A] hover:text-[#0A4D3C] transition-colors leading-snug"
                  >
                    {product.title}
                  </Link>

                  <p className="mt-1.5 text-xs text-[#475569] line-clamp-2">{product.summary}</p>

                  <div className="mt-auto pt-5 flex items-center justify-between gap-3">
                    <span className="font-mono text-[15px] font-semibold tabular-nums text-[#0F172A]">
                      {formatEtb(product.priceEtb)}
                    </span>
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => addItem(product, 1)}
                      className="px-3.5 py-2 text-xs font-semibold text-[#0F172A] border border-[#E2E8F0] rounded-lg hover:bg-[#0A4D3C] hover:text-white hover:border-[#0A4D3C] transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                    >
                      {product.stock > 0 ? t('catalog.addToBag') : t('catalog.soldOut')}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Secondary editorial section */}
      <section className="max-w-[1200px] mx-auto px-6 py-12">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 md:p-12 grid md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7">
            <h2
              className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A]"
              style={{ textWrap: 'balance' }}
            >
              {t('sellBand.title')}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#475569] max-w-xl">
              {t('sellBand.desc')}
            </p>
          </div>
          <div className="md:col-span-5 flex md:justify-end">
            <Link
              to="/sell"
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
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
