import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { AuthenticatedReceiptImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  apiFetch,
  formatDate,
  formatDateTime,
  formatEtb,
  INQUIRY_STATUS_META,
  ORDER_STATUS_META,
} from '../lib/api';
import type { InboxMessage, Order } from '../types';

export function OrdersPage() {
  const { user, token } = useAuth();
  const { t, tCondition, tOrderStatus, tInquiryStatus } = useLanguage();
  const [tab, setTab] = useState<'orders' | 'inquiries'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<InboxMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewingReceiptOrder, setViewingReceiptOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!user || !token || user.role !== 'USER') return;
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      apiFetch<{ orders: Order[] }>('/api/orders/mine', { token }),
      apiFetch<{ messages: InboxMessage[] }>('/api/inbox/mine', { token }),
    ])
      .then(([ordRes, inqRes]) => {
        if (!active) return;
        setOrders(ordRes.orders);
        setInquiries(inqRes.messages);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load account records.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, token]);

  if (!user || user.role !== 'USER') {
    return (
      <StorefrontLayout>
        <div className="max-w-lg mx-auto px-6 py-20 text-center">
          <h1 className="font-display text-2xl font-bold text-[#14231E]">
            {t('orders.guestTitle')}
          </h1>
          <p className="mt-2 text-sm text-[#5C6964]">{t('orders.guestDesc')}</p>
          <Link
            to="/login?next=/orders"
            className="inline-block mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#0C5A46] rounded-lg"
          >
            {t('nav.signIn')}
          </Link>
        </div>
      </StorefrontLayout>
    );
  }

  return (
    <StorefrontLayout>
      <div className="w-full px-3 sm:px-6 lg:px-8 xl:px-10 py-5 sm:py-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#14231E]">
              {t('orders.welcome', { name: user.name })}
            </h1>
            <p className="text-sm text-[#5C6964] mt-1">{user.email}</p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setTab('orders')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'orders' ? 'bg-white text-[#14231E] shadow-sm' : 'text-[#5C6964]'
              }`}
            >
              {t('orders.tabOrders', { count: orders.length })}
            </button>
            <button
              type="button"
              onClick={() => setTab('inquiries')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'inquiries' ? 'bg-white text-[#14231E] shadow-sm' : 'text-[#5C6964]'
              }`}
            >
              {t('orders.tabInquiries', { count: inquiries.length })}
            </button>
          </div>
        </div>

        {loading && (
          <div className="bg-white border border-[#E5E2D9] rounded-xl p-10 text-sm text-[#5C6964]">
            {t('auth.pleaseWait')}
          </div>
        )}

        {error && !loading && (
          <div className="border border-red-200 bg-red-50 rounded-xl p-5 text-sm text-red-800">
            {error}
          </div>
        )}

        {!loading && !error && tab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="bg-white border border-[#E5E2D9] rounded-xl p-12 text-center">
                <p className="text-sm font-medium text-[#14231E]">{t('orders.emptyOrders')}</p>
                <Link
                  to="/"
                  className="inline-block mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#0C5A46] rounded-lg"
                >
                  {t('hero.explore')}
                </Link>
              </div>
            ) : (
              orders.map((order) => {
                const statusMeta = ORDER_STATUS_META[order.status];
                return (
                  <div key={order.id} className="bg-white border border-[#E5E2D9] rounded-xl p-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-[#E5E2D9]">
                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <span className="font-mono text-sm font-semibold text-[#14231E]">
                          {order.orderNumber}
                        </span>
                        <span className="text-xs text-[#5C6964]">
                          {formatDate(order.createdAt)}
                        </span>
                        <span className="text-xs text-[#5C6964]">·</span>
                        <span className="text-xs text-[#5C6964]">
                          {order.paymentMethod === 'TELEBIRR' ? 'Telebirr' : 'CBE'} ({order.transactionRef})
                        </span>
                      </div>
                      <span className={`text-xs font-semibold ${statusMeta.colorClass}`}>
                        {tOrderStatus(order.status)}
                      </span>
                    </div>

                    <div className="py-4 space-y-2">
                      {order.items.map((item) => (
                        <div key={item.productId} className="flex justify-between gap-4 text-sm">
                          <span className="text-[#14231E]">
                            {item.quantity} × {item.title}
                          </span>
                          <span className="font-mono tabular-nums text-[#5C6964]">
                            {formatEtb(item.lineTotalEtb)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-4 border-t border-[#E5E2D9] flex flex-wrap items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => setViewingReceiptOrder(order)}
                        className="text-xs font-semibold text-[#0C5A46] hover:underline cursor-pointer"
                      >
                        {t('orders.viewReceipt')}
                      </button>
                      <span className="font-mono text-sm font-semibold tabular-nums text-[#14231E]">
                        {t('checkout.totalDue')}: {formatEtb(order.totalEtb)}
                      </span>
                    </div>

                    {order.reviewNote && (
                      <p className="mt-3 text-xs text-[#5C6964] bg-[#F7F6F2] border border-[#E5E2D9] rounded-lg px-3.5 py-2.5">
                        {t('orders.verificationNote')}: {order.reviewNote}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {!loading && !error && tab === 'inquiries' && (
          <div className="space-y-4">
            {inquiries.length === 0 ? (
              <div className="bg-white border border-[#E5E2D9] rounded-xl p-12 text-center">
                <p className="text-sm font-medium text-[#14231E]">{t('orders.emptyInquiries')}</p>
                <Link
                  to="/sell"
                  className="inline-block mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#0C5A46] rounded-lg"
                >
                  {t('orders.sellBtn')}
                </Link>
              </div>
            ) : (
              inquiries.map((inq) => {
                const statusMeta = INQUIRY_STATUS_META[inq.status];
                return (
                  <div key={inq.id} className="bg-white border border-[#E5E2D9] rounded-xl p-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-3">
                      <div className="flex flex-wrap items-baseline gap-2 text-xs text-[#5C6964]">
                        <span className="font-mono font-semibold text-[#14231E]">
                          {inq.referenceCode}
                        </span>
                        <span>·</span>
                        <span>{tCondition(inq.condition)}</span>
                        <span>·</span>
                        <span>{formatDate(inq.createdAt)}</span>
                      </div>
                      <span className={`text-xs font-semibold ${statusMeta.colorClass}`}>
                        {tInquiryStatus(inq.status)}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-semibold text-[#14231E]">
                      {inq.deviceTitle}
                    </h3>
                    <p className="mt-1 font-mono text-xs tabular-nums text-[#5C6964]">
                      {t('orders.expectedPrice')}: {formatEtb(inq.expectedPriceEtb)}
                    </p>

                    {inq.replies.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-[#E5E2D9] space-y-3">
                        {inq.replies.map((rep) => (
                          <div
                            key={rep.id}
                            className="bg-[#F7F6F2] border border-[#E5E2D9] rounded-lg p-3.5 text-sm"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs text-[#5C6964] mb-1">
                              <span className="font-medium text-[#14231E]">{t('orders.reviewTeam')}</span>
                              <span>{formatDateTime(rep.createdAt)}</span>
                            </div>
                            <p className="text-[#14231E]">{rep.message}</p>
                            {rep.offerPriceEtb && (
                              <p className="mt-1.5 font-mono text-xs font-semibold text-[#0C5A46]">
                                {t('orders.proposedOffer')}: {formatEtb(rep.offerPriceEtb)}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {viewingReceiptOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14231E]/50">
            <div className="bg-white rounded-xl border border-[#E5E2D9] max-w-lg w-full p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-semibold text-[#14231E]">
                  {viewingReceiptOrder.orderNumber}
                </h2>
                <button
                  type="button"
                  onClick={() => setViewingReceiptOrder(null)}
                  className="text-xs font-medium text-[#5C6964] hover:text-[#14231E] cursor-pointer"
                >
                  {t('orders.close')}
                </button>
              </div>
              <AuthenticatedReceiptImage
                filename={viewingReceiptOrder.receiptFilename}
                token={token}
                alt={`Payment receipt for ${viewingReceiptOrder.orderNumber}`}
              />
            </div>
          </div>
        )}
      </div>
    </StorefrontLayout>
  );
}
