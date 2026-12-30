import { useState } from 'react';
import { Link } from 'react-router-dom';
import { UploadCloud, X } from 'lucide-react';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch, CATEGORIES, PRODUCT_CONDITIONS, readImageFileAsDataUrl } from '../lib/api';

export function SellDevicePage() {
  const { user, token } = useAuth();
  const { t, tCategory, tCondition } = useLanguage();
  const [sellerName, setSellerName] = useState(user?.name || '');
  const [sellerEmail, setSellerEmail] = useState(user?.email || '');
  const [sellerPhone, setSellerPhone] = useState(user?.phone || '');
  const [deviceTitle, setDeviceTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Laptops');
  const [condition, setCondition] = useState<(typeof PRODUCT_CONDITIONS)[number]>('Like New');
  const [expectedPriceEtb, setExpectedPriceEtb] = useState('');
  const [specs, setSpecs] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<Array<{ name: string; dataUrl: string }>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setError(null);
    const remaining = Math.max(0, 8 - photos.length);
    for (const file of files.slice(0, remaining)) {
      try {
        const dataUrl = await readImageFileAsDataUrl(file);
        setPhotos((prev) => [...prev, { name: file.name, dataUrl }]);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to add photo.');
      }
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ referenceCode: string }>('/api/inbox', {
        method: 'POST',
        token,
        body: JSON.stringify({
          sellerName,
          sellerEmail,
          sellerPhone,
          deviceTitle,
          brand,
          category,
          condition,
          expectedPriceEtb: Number(expectedPriceEtb),
          specs,
          description,
          photoDataUrls: photos.map((p) => p.dataUrl),
        }),
      });
      setSubmittedRef(res.referenceCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit device inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <StorefrontLayout>
        <div className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 py-10 sm:py-16">
          <div className="max-w-2xl mx-auto bg-white border border-[#E5E2D9] rounded-xl p-5 sm:p-8 md:p-10">
            <p className="text-xs font-medium text-[#0C5A46]">{t('sell.receivedTag')}</p>
            <h1 className="mt-2 font-display text-2xl font-bold text-[#14231E]">
              {t('sell.receivedTitle', { ref: submittedRef })}
            </h1>
            <p className="mt-3 text-sm text-[#5C6964] leading-relaxed">{t('sell.receivedDesc')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/orders"
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0C5A46] rounded-lg"
              >
                {t('sell.viewMine')}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSubmittedRef(null);
                  setDeviceTitle('');
                  setBrand('');
                  setExpectedPriceEtb('');
                  setSpecs('');
                  setDescription('');
                  setPhotos([]);
                }}
                className="px-5 py-2.5 text-sm font-semibold text-[#14231E] border border-[#E5E2D9] rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                {t('sell.submitAnother')}
              </button>
            </div>
          </div>
        </div>
      </StorefrontLayout>
    );
  }

  return (
    <StorefrontLayout>
      <div className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 py-5 sm:py-8">
        <div className="mb-5 sm:mb-7">
          <h1 className="font-display text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-[#14231E]">
            {t('sell.title')}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#5C6964] max-w-3xl leading-relaxed">{t('sell.desc')}</p>
        </div>

        <form onSubmit={handleSubmit} className="w-full bg-white border border-[#E5E2D9] rounded-xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6">
          <div className="grid sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#5C6964]">{t('sell.yourName')}</span>
              <input
                type="text"
                required
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C6964]">{t('sell.email')}</span>
              <input
                type="email"
                required
                value={sellerEmail}
                onChange={(e) => setSellerEmail(e.target.value)}
                className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#5C6964]">{t('sell.phone')}</span>
              <input
                type="tel"
                required
                value={sellerPhone}
                onChange={(e) => setSellerPhone(e.target.value)}
                placeholder="+251 9XX XXX XXX"
                className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
              />
            </label>
          </div>

          <div className="pt-5 border-t border-[#E5E2D9] grid sm:grid-cols-2 gap-4">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#5C6964]">{t('sell.deviceName')}</span>
              <input
                type="text"
                required
                value={deviceTitle}
                onChange={(e) => setDeviceTitle(e.target.value)}
                placeholder="e.g. MacBook Pro 14 M3 (18GB / 512GB)"
                className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C6964]">{t('sell.brand')}</span>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Apple, Lenovo, Sony"
                className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C6964]">{t('sell.category')}</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
              >
                {CATEGORIES.filter((c) => c !== 'All' && c !== 'Bundles').map((cat) => (
                  <option key={cat} value={cat}>
                    {tCategory(cat)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C6964]">{t('sell.condition')}</span>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as (typeof PRODUCT_CONDITIONS)[number])}
                className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
              >
                {PRODUCT_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {tCondition(cond)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C6964]">{t('sell.expectedPrice')}</span>
              <input
                type="number"
                required
                min={100}
                step={1}
                value={expectedPriceEtb}
                onChange={(e) => setExpectedPriceEtb(e.target.value)}
                placeholder="e.g. 95000"
                className="mt-1.5 w-full px-3 py-2.5 text-sm font-mono border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#5C6964]">{t('sell.specs')}</span>
            <input
              type="text"
              required
              value={specs}
              onChange={(e) => setSpecs(e.target.value)}
              placeholder="16GB RAM, 512GB SSD, 94% battery health, original box and charger"
              className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#5C6964]">{t('sell.notes')}</span>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
            />
          </label>

          <div>
            <span className="text-xs font-medium text-[#5C6964] block mb-1.5">{t('sell.photos')}</span>
            <div className="flex flex-wrap gap-3">
              {photos.map((photo, idx) => (
                <div
                  key={`${photo.name}-${idx}`}
                  className="relative w-24 h-24 rounded-lg overflow-hidden border border-[#E5E2D9]"
                >
                  <img src={photo.dataUrl} alt={photo.name} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    aria-label="Remove photo"
                    onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1 right-1 p-1 bg-white/90 rounded text-[#14231E] hover:text-red-700 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {photos.length < 8 && (
                <label className="w-24 h-24 rounded-lg border border-dashed border-slate-300 bg-[#F7F6F2] hover:bg-slate-100 flex flex-col items-center justify-center text-[#5C6964] cursor-pointer text-center px-1">
                  <UploadCloud className="w-5 h-5 stroke-[1.5]" />
                  <span className="text-[11px] mt-1 leading-tight">{t('sell.addPhoto')}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </div>

          {error && (
            <div className="border border-red-200 bg-red-50 rounded-lg px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-4 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#0C5A46] hover:bg-[#084435] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? t('sell.submitting') : t('sell.submit')}
            </button>
          </div>
        </form>
      </div>
    </StorefrontLayout>
  );
}
