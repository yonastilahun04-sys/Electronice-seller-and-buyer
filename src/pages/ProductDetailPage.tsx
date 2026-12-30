import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { SafeImage } from '../components/SafeImage';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch, formatEtb } from '../lib/api';
import type { Product } from '../types';

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { t, tCategory, tCondition } = useLanguage();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setActiveImageIndex(0);
    apiFetch<{ product: Product }>(`/api/products/${encodeURIComponent(id)}`)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Product unavailable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <StorefrontLayout>
      <div className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 py-5 sm:py-8">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C6964] hover:text-[#14231E] mb-8"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t('pdp.back')}
        </Link>

        {loading && (
          <div className="grid lg:grid-cols-12 gap-10 animate-pulse">
            <div className="lg:col-span-7 aspect-[4/3] bg-[#F7F6F2] rounded-xl" />
            <div className="lg:col-span-5 space-y-4">
              <div className="h-4 w-32 bg-[#F7F6F2] rounded" />
              <div className="h-8 w-3/4 bg-[#F7F6F2] rounded" />
              <div className="h-6 w-1/3 bg-[#F7F6F2] rounded" />
              <div className="h-24 w-full bg-[#F7F6F2] rounded" />
            </div>
          </div>
        )}

        {error && !loading && (
          <div className="bg-white border border-[#E5E2D9] rounded-xl p-10 text-center">
            <p className="text-sm font-medium text-[#14231E]">{error}</p>
            <Link
              to="/"
              className="inline-block mt-4 text-xs font-semibold text-[#0C5A46] underline underline-offset-4"
            >
              {t('pdp.back')}
            </Link>
          </div>
        )}

        {product && !loading && (
          <div className="grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 lg:sticky lg:top-24">
              {(() => {
                const gallery = product.images.length > 0 ? product.images : [''];
                const safeIdx = Math.min(activeImageIndex, gallery.length - 1);
                const hasMultiple = gallery.length > 1;
                return (
                  <div className="space-y-3">
                    <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#F7F6F2] border border-[#E5E2D9]">
                      <SafeImage
                        src={gallery[safeIdx]}
                        alt={`${product.title} — photo ${safeIdx + 1}`}
                      />
                      {hasMultiple && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveImageIndex((safeIdx - 1 + gallery.length) % gallery.length)
                            }
                            aria-label="Previous photo"
                            className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#E5E2D9] flex items-center justify-center text-[#14231E] cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveImageIndex((safeIdx + 1) % gallery.length)}
                            aria-label="Next photo"
                            className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#E5E2D9] flex items-center justify-center text-[#14231E] cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded bg-[#14231E]/75 text-white font-mono text-[11px] tabular-nums">
                            {safeIdx + 1} / {gallery.length}
                          </span>
                        </>
                      )}
                    </div>

                    {hasMultiple && (
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                        {gallery.map((imgUrl, idx) => {
                          const isActive = idx === safeIdx;
                          return (
                            <button
                              key={`${imgUrl}-${idx}`}
                              type="button"
                              onClick={() => setActiveImageIndex(idx)}
                              aria-label={`View photo ${idx + 1}`}
                              className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-colors cursor-pointer bg-[#F7F6F2] ${
                                isActive
                                  ? 'border-[#0C5A46]'
                                  : 'border-[#E5E2D9] opacity-75 hover:opacity-100'
                              }`}
                            >
                              <SafeImage
                                src={imgUrl}
                                alt={`${product.title} thumbnail ${idx + 1}`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {product.specs.length > 0 && (
                <div className="mt-10 bg-white border border-[#E5E2D9] rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#E5E2D9]">
                    <h2 className="font-display text-sm font-semibold text-[#14231E]">
                      {t('pdp.specs')}
                    </h2>
                  </div>
                  <dl className="divide-y divide-[#E5E2D9]">
                    {product.specs.map((spec) => (
                      <div key={spec.label} className="px-6 py-3.5 grid grid-cols-3 gap-4 text-sm">
                        <dt className="text-[#5C6964]">{spec.label}</dt>
                        <dd className="col-span-2 font-medium text-[#14231E]">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E5E2D9] rounded-xl p-7">
              <div className="flex items-center gap-2 text-xs text-[#5C6964] flex-wrap">
                <span>{product.brand}</span>
                <span aria-hidden="true">·</span>
                <span>{tCategory(product.category)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.sku}</span>
              </div>

              <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#14231E] leading-snug">
                {product.title}
              </h1>

              <p className="mt-4 font-mono text-2xl font-semibold tabular-nums text-[#14231E]">
                {formatEtb(product.priceEtb)}
              </p>

              <p className="mt-1 text-xs text-[#5C6964]">
                {t('pdp.condition')}: {tCondition(product.condition)} ·{' '}
                {product.stock > 0
                  ? t('pdp.available', { count: product.stock })
                  : t('pdp.outOfStock')}
              </p>

              <p className="mt-5 text-sm leading-relaxed text-[#5C6964]">{product.description}</p>

              <div className="mt-6 pt-6 border-t border-[#E5E2D9]">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-medium text-[#5C6964]">{t('pdp.quantity')}</span>
                  <div className="inline-flex items-center border border-[#E5E2D9] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="p-2 text-[#5C6964] hover:text-[#14231E] cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="px-4 font-mono text-sm tabular-nums">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                      aria-label="Increase quantity"
                      className="p-2 text-[#5C6964] hover:text-[#14231E] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={product.stock <= 0}
                    onClick={() => {
                      addItem(product, quantity);
                      navigate('/checkout');
                    }}
                    className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0C5A46] hover:bg-[#084435] rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {t('pdp.buyNow')}
                  </button>
                  <button
                    type="button"
                    disabled={product.stock <= 0}
                    onClick={() => addItem(product, quantity)}
                    className="w-full py-3 px-4 text-sm font-semibold text-[#14231E] bg-white border border-[#E5E2D9] hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {t('catalog.addToBag')}
                  </button>
                </div>

                <p className="mt-5 text-xs text-[#5C6964] leading-relaxed">{t('pdp.note')}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </StorefrontLayout>
  );
}
