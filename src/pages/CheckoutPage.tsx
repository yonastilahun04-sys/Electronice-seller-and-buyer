import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Copy, UploadCloud } from 'lucide-react';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch, formatEtb, readImageFileAsDataUrl } from '../lib/api';
import type { Order, PaymentMethod, PublicSettings } from '../types';

export function CheckoutPage() {
  const { user, token } = useAuth();
  const { items, subtotalEtb, clearCart } = useCart();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [city, setCity] = useState('Addis Ababa');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('TELEBIRR');
  const [transactionRef, setTransactionRef] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerPhone((prev) => prev || user.phone);
    }
  }, [user]);

  useEffect(() => {
    apiFetch<PublicSettings>('/api/settings/public')
      .then(setSettings)
      .catch(() => {});
  }, []);

  const deliveryFee =
    settings && subtotalEtb >= settings.freeDeliveryThresholdEtb
      ? 0
      : settings?.deliveryFeeEtb ?? 350;
  const totalEtb = subtotalEtb + deliveryFee;

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      setReceiptDataUrl(dataUrl);
      setReceiptFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read receipt file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !token || user.role !== 'USER') {
      navigate('/login?next=/checkout');
      return;
    }
    if (!receiptDataUrl) {
      setError('Please upload your Telebirr or CBE transfer receipt screenshot.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ order: Order }>('/api/orders', {
        method: 'POST',
        token,
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          customerName,
          customerPhone,
          shippingAddress,
          city,
          paymentMethod,
          transactionRef,
          receiptDataUrl,
        }),
      });
      setConfirmedOrder(res.order);
      clearCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <StorefrontLayout>
        <div className="max-w-2xl mx-auto px-6 py-16">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 md:p-10">
            <p className="text-xs font-medium text-[#0A4D3C]">{t('checkout.confirmedTag')}</p>
            <h1 className="mt-2 font-display text-2xl font-bold text-[#0F172A]">
              {t('checkout.confirmedTitle', { num: confirmedOrder.orderNumber })}
            </h1>
            <p className="mt-3 text-sm text-[#475569] leading-relaxed">
              {t('checkout.confirmedDesc')}
            </p>

            <dl className="mt-6 pt-6 border-t border-[#E2E8F0] space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#475569]">{t('trust.paymentLabel')}</dt>
                <dd className="font-medium text-[#0F172A]">
                  {confirmedOrder.paymentMethod === 'TELEBIRR' ? 'Telebirr' : t('checkout.cbeTitle')}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#475569]">{t('checkout.txRef')}</dt>
                <dd className="font-mono text-[#0F172A]">{confirmedOrder.transactionRef}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#475569]">{t('checkout.totalDue')}</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#0F172A]">
                  {formatEtb(confirmedOrder.totalEtb)}
                </dd>
              </div>
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/orders"
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg"
              >
                {t('checkout.trackBtn')}
              </Link>
              <Link
                to="/"
                className="px-5 py-2.5 text-sm font-semibold text-[#0F172A] border border-[#E2E8F0] rounded-lg hover:bg-slate-50"
              >
                {t('checkout.continueBtn')}
              </Link>
            </div>
          </div>
        </div>
      </StorefrontLayout>
    );
  }

  return (
    <StorefrontLayout>
      <div className="max-w-[1200px] mx-auto px-6 py-10">
        <div className="mb-8">
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#0F172A]">
            {t('checkout.title')}
          </h1>
          <p className="mt-1 text-sm text-[#475569]">{t('checkout.desc')}</p>
        </div>

        {items.length === 0 ? (
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 text-center">
            <p className="text-sm font-medium text-[#0F172A]">{t('checkout.emptyBag')}</p>
            <Link
              to="/"
              className="inline-block mt-4 px-5 py-2.5 text-sm font-semibold text-white bg-[#0A4D3C] rounded-lg"
            >
              {t('checkout.browseBtn')}
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-6">
              {(!user || user.role !== 'USER') && (
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {t('checkout.signInPrompt')}
                    </p>
                    <p className="text-xs text-[#475569] mt-0.5">{t('checkout.signInSub')}</p>
                  </div>
                  <Link
                    to="/login?next=/checkout"
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg whitespace-nowrap shrink-0 text-center"
                  >
                    {t('checkout.signInBtn')}
                  </Link>
                </div>
              )}

              <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  {t('checkout.step1')}
                </h2>

                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="text-xs font-medium text-[#475569]">{t('checkout.fullName')}</span>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A4D3C]/20 focus:border-[#0A4D3C]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#475569]">{t('checkout.phone')}</span>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+251 9XX XXX XXX"
                      className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A4D3C]/20 focus:border-[#0A4D3C]"
                    />
                  </label>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <label className="block">
                    <span className="text-xs font-medium text-[#475569]">{t('checkout.city')}</span>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A4D3C]/20 focus:border-[#0A4D3C]"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-medium text-[#475569]">{t('checkout.address')}</span>
                    <input
                      type="text"
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Bole Sub-city, near Edna Mall"
                      className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A4D3C]/20 focus:border-[#0A4D3C]"
                    />
                  </label>
                </div>
              </div>

              <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  {t('checkout.step2')}
                </h2>

                <div className="grid sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('TELEBIRR')}
                    className={`p-4 text-left rounded-lg border transition-colors cursor-pointer ${
                      paymentMethod === 'TELEBIRR'
                        ? 'border-[#0A4D3C] bg-[#0A4D3C]/[0.04]'
                        : 'border-[#E2E8F0] hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#0F172A]">Telebirr</p>
                    <p className="text-xs text-[#475569] mt-0.5">{t('checkout.telebirrSub')}</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CBE')}
                    className={`p-4 text-left rounded-lg border transition-colors cursor-pointer ${
                      paymentMethod === 'CBE'
                        ? 'border-[#0A4D3C] bg-[#0A4D3C]/[0.04]'
                        : 'border-[#E2E8F0] hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#0F172A]">{t('checkout.cbeTitle')}</p>
                    <p className="text-xs text-[#475569] mt-0.5">{t('checkout.cbeSub')}</p>
                  </button>
                </div>

                <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-sm">
                  {paymentMethod === 'TELEBIRR' ? (
                    <>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[#475569]">{t('checkout.accountName')}</span>
                        <span className="font-medium text-[#0F172A]">
                          {settings?.telebirrAccountName || 'Electronics Seller And buyer'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[#475569]">{t('checkout.telebirrPhone')}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-[#0F172A]">
                            {settings?.telebirrPhoneNumber || '+251 911 204 890'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              copyText('tb', settings?.telebirrPhoneNumber || '+251 911 204 890')
                            }
                            className="p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                            aria-label="Copy Telebirr phone number"
                          >
                            {copiedKey === 'tb' ? (
                              <Check className="w-3.5 h-3.5 text-[#0A4D3C]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[#475569]">{t('checkout.accountName')}</span>
                        <span className="font-medium text-[#0F172A]">
                          {settings?.cbeAccountName || 'Electronics Seller And buyer'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[#475569]">{t('checkout.cbeAccount')}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-[#0F172A]">
                            {settings?.cbeAccountNumber || '1000482917364'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              copyText('cbe', settings?.cbeAccountNumber || '1000482917364')
                            }
                            className="p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                            aria-label="Copy CBE account number"
                          >
                            {copiedKey === 'cbe' ? (
                              <Check className="w-3.5 h-3.5 text-[#0A4D3C]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                  <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#E2E8F0]">
                    <span className="text-[#475569]">{t('checkout.amountTransfer')}</span>
                    <span className="font-mono font-semibold tabular-nums text-[#0A4D3C]">
                      {formatEtb(totalEtb)}
                    </span>
                  </div>
                </div>

                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">{t('checkout.txRef')}</span>
                  <input
                    type="text"
                    required
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder={
                      paymentMethod === 'TELEBIRR' ? 'e.g. BL94X82K10' : 'e.g. FT26363ABCD9'
                    }
                    className="mt-1.5 w-full px-3 py-2.5 text-sm font-mono border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A4D3C]/20 focus:border-[#0A4D3C]"
                  />
                </label>

                <div>
                  <span className="text-xs font-medium text-[#475569] block mb-1.5">
                    {t('checkout.receiptLabel')}
                  </span>
                  <label className="flex flex-col items-center justify-center p-6 border border-dashed border-slate-300 rounded-lg bg-[#F8FAFC] hover:bg-slate-100/70 transition-colors cursor-pointer">
                    <UploadCloud className="w-6 h-6 text-[#475569] stroke-[1.5] mb-2" />
                    <span className="text-xs font-medium text-[#0F172A]">
                      {receiptFileName || t('checkout.receiptPrompt')}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleReceiptChange}
                      className="sr-only"
                    />
                  </label>
                  {receiptDataUrl && (
                    <div className="mt-3 flex items-center gap-3">
                      <img
                        src={receiptDataUrl}
                        alt="Uploaded receipt preview"
                        className="w-16 h-16 object-cover rounded border border-[#E2E8F0]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setReceiptDataUrl('');
                          setReceiptFileName('');
                        }}
                        className="text-xs text-red-700 hover:underline cursor-pointer"
                      >
                        {t('checkout.removeReceipt')}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {error && (
                <div className="border border-red-200 bg-red-50 rounded-lg px-4 py-3 text-sm text-red-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-5 text-sm font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? t('checkout.submitting')
                  : t('checkout.submit', { total: formatEtb(totalEtb) })}
              </button>
            </form>

            <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E2E8F0] rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-[#0F172A] mb-4">
                {t('checkout.summary')}
              </h2>
              <div className="divide-y divide-[#E2E8F0]">
                {items.map((item) => (
                  <div key={item.productId} className="py-3.5 flex gap-3.5">
                    <div className="w-16 h-12 rounded bg-slate-100 overflow-hidden shrink-0">
                      <SafeImage src={item.image} alt={item.title} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#0F172A] truncate">{item.title}</p>
                      <p className="text-xs text-[#475569]">× {item.quantity}</p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#0F172A] shrink-0">
                      {formatEtb(item.priceEtb * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <dl className="mt-4 pt-4 border-t border-[#E2E8F0] space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#475569]">{t('checkout.itemsSubtotal')}</dt>
                  <dd className="font-mono tabular-nums text-[#0F172A]">
                    {formatEtb(subtotalEtb)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#475569]">{t('checkout.delivery')}</dt>
                  <dd className="font-mono tabular-nums text-[#0F172A]">
                    {deliveryFee === 0 ? t('checkout.free') : formatEtb(deliveryFee)}
                  </dd>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-[#E2E8F0] font-semibold">
                  <dt className="text-[#0F172A]">{t('checkout.totalDue')}</dt>
                  <dd className="font-mono tabular-nums text-[#0F172A]">{formatEtb(totalEtb)}</dd>
                </div>
              </dl>
              <p className="mt-4 text-xs text-[#475569]">{t('checkout.serverNote')}</p>
            </aside>
          </div>
        )}
      </div>
    </StorefrontLayout>
  );
}
