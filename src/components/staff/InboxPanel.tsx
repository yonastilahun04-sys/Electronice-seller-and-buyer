import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { SafeImage } from '../SafeImage';
import { apiFetch, formatDateTime, formatEtb, INQUIRY_STATUS_META } from '../../lib/api';
import type { InboxMessage, InquiryStatus } from '../../types';

interface InboxPanelProps {
  isManager: boolean;
  commissionRatePercent: number;
  onChanged?: () => void;
}

export function InboxPanel({ isManager, commissionRatePercent, onChanged }: InboxPanelProps) {
  const { token } = useAuth();
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [replyStatus, setReplyStatus] = useState<InquiryStatus>('OFFER_SENT');
  const [sending, setSending] = useState(false);
  const [convertPrice, setConvertPrice] = useState('');
  const [converting, setConverting] = useState(false);

  const loadInbox = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ messages: InboxMessage[] }>('/api/inbox', { token });
      setMessages(res.messages);
      if (res.messages.length > 0) {
        setSelectedId((prev) => prev || res.messages[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inbox.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  const selected = messages.find((m) => m.id === selectedId) || null;

  useEffect(() => {
    if (selected) {
      setConvertPrice(String(selected.expectedPriceEtb));
    }
  }, [selected]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selected) return;
    setSending(true);
    setError(null);
    try {
      const res = await apiFetch<{ message: InboxMessage }>(`/api/inbox/${selected.id}/reply`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          message: replyText,
          status: replyStatus,
          offerPriceEtb: offerPrice ? Number(offerPrice) : null,
        }),
      });
      setMessages((prev) => prev.map((m) => (m.id === res.message.id ? res.message : m)));
      setReplyText('');
      setOfferPrice('');
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  const handleConvert = async () => {
    if (!token || !selected) return;
    setConverting(true);
    setError(null);
    try {
      const res = await apiFetch<{ inquiry: InboxMessage }>(
        `/api/inbox/${selected.id}/convert-to-product`,
        {
          method: 'POST',
          token,
          body: JSON.stringify({ agreedBasePriceEtb: Number(convertPrice) || selected.expectedPriceEtb }),
        },
      );
      setMessages((prev) => prev.map((m) => (m.id === res.inquiry.id ? res.inquiry : m)));
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to convert inquiry to listing.');
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-bold text-[#0F172A]">
          Seller Inquiries Inbox
        </h1>
        <p className="text-xs text-[#475569] mt-1">
          Review devices submitted via &ldquo;Sell Your Device&rdquo;, negotiate valuation, and
          approve items for marketplace listing.
        </p>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 rounded-lg px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Thread list */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0] overflow-hidden">
          {loading && (
            <p className="p-6 text-xs text-[#475569]">Loading seller inquiries...</p>
          )}
          {!loading && messages.length === 0 && (
            <p className="p-6 text-xs text-[#475569]">No seller inquiries received yet.</p>
          )}
          {!loading &&
            messages.map((msg) => {
              const active = msg.id === selectedId;
              const meta = INQUIRY_STATUS_META[msg.status];
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => setSelectedId(msg.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    active ? 'bg-slate-50' : 'hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-[#475569]">{msg.referenceCode}</span>
                    <span className={`font-semibold ${meta.colorClass}`}>{meta.label}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#0F172A] truncate">
                    {msg.deviceTitle}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-[#475569]">
                    <span className="truncate">{msg.sellerName}</span>
                    <span className="font-mono tabular-nums text-[#0F172A] shrink-0">
                      {formatEtb(msg.expectedPriceEtb)}
                    </span>
                  </div>
                </button>
              );
            })}
        </div>

        {/* Thread detail */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-6">
          {!selected ? (
            <p className="text-sm text-[#475569] py-12 text-center">
              Select a seller inquiry to inspect details and respond.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="pb-4 border-b border-[#E2E8F0]">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-mono text-xs text-[#475569]">
                    {selected.referenceCode} · {selected.category} · {selected.condition}
                  </span>
                  <span
                    className={`text-xs font-semibold ${INQUIRY_STATUS_META[selected.status].colorClass}`}
                  >
                    {INQUIRY_STATUS_META[selected.status].label}
                  </span>
                </div>
                <h2 className="mt-1.5 font-display text-lg font-bold text-[#0F172A]">
                  {selected.deviceTitle}
                </h2>
                <p className="mt-1 text-xs text-[#475569]">
                  {selected.sellerName} · {selected.sellerEmail} · {selected.sellerPhone}
                </p>
              </div>

              {selected.photos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {selected.photos.map((photo, idx) => (
                    <div
                      key={`${photo}-${idx}`}
                      className="aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 border border-[#E2E8F0]"
                    >
                      <SafeImage src={photo} alt={`${selected.deviceTitle} photo ${idx + 1}`} />
                    </div>
                  ))}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-4">
                <div>
                  <p className="text-[#475569]">Expected Seller Price</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-[#0F172A] mt-0.5">
                    {formatEtb(selected.expectedPriceEtb)}
                  </p>
                </div>
                <div>
                  <p className="text-[#475569]">Specs Summary</p>
                  <p className="text-[#0F172A] mt-0.5">{selected.specs}</p>
                </div>
                <div className="sm:col-span-2 pt-2 border-t border-[#E2E8F0]">
                  <p className="text-[#475569]">Description</p>
                  <p className="text-[#0F172A] mt-0.5 leading-relaxed">{selected.description}</p>
                </div>
              </div>

              {/* Manager-exclusive one-click conversion to Marketplace Listing */}
              {isManager && (
                <div className="p-4 border border-[#E2E8F0] rounded-lg bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  {selected.convertedProductId ? (
                    <p className="text-xs font-medium text-[#0A4D3C]">
                      Already listed in the marketplace inventory ({selected.convertedProductId}).
                    </p>
                  ) : (
                    <>
                      <label className="block flex-1">
                        <span className="text-xs font-medium text-[#475569]">
                          Agreed Base Price (ETB) → Listed at{' '}
                          <span className="font-mono font-semibold text-[#0F172A]">
                            {formatEtb(
                              Math.round(
                                (Number(convertPrice) || selected.expectedPriceEtb) *
                                  (1 + commissionRatePercent / 100),
                              ),
                            )}
                          </span>
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={convertPrice}
                          onChange={(e) => setConvertPrice(e.target.value)}
                          className="mt-1 w-full px-3 py-1.5 text-xs font-mono border border-[#E2E8F0] rounded-lg bg-white"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={converting}
                        onClick={handleConvert}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {converting ? 'Listing...' : 'List in Marketplace'}
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Reply thread */}
              {selected.replies.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
                  <p className="text-xs font-semibold text-[#0F172A]">Conversation History</p>
                  {selected.replies.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 text-[#475569] mb-1">
                        <span className="font-medium text-[#0F172A]">
                          {rep.senderName} ({rep.senderRole})
                        </span>
                        <span>{formatDateTime(rep.createdAt)}</span>
                      </div>
                      <p className="text-[#0F172A]">{rep.message}</p>
                      {rep.offerPriceEtb && (
                        <p className="mt-1 font-mono font-semibold text-[#0A4D3C]">
                          Offer: {formatEtb(rep.offerPriceEtb)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleReply} className="space-y-3 pt-3 border-t border-[#E2E8F0]">
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-[#475569]">Update Status</span>
                    <select
                      value={replyStatus}
                      onChange={(e) => setReplyStatus(e.target.value as InquiryStatus)}
                      className="mt-1 w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg bg-white"
                    >
                      {(Object.keys(INQUIRY_STATUS_META) as InquiryStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {INQUIRY_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#475569]">
                      Counter-Offer Price (ETB, optional)
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={offerPrice}
                      onChange={(e) => setOfferPrice(e.target.value)}
                      placeholder="e.g. 105000"
                      className="mt-1 w-full px-3 py-2 text-xs font-mono border border-[#E2E8F0] rounded-lg"
                    />
                  </label>
                </div>

                <textarea
                  rows={3}
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write your inspection feedback, branch drop-off request, or price offer..."
                  className="w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={sending}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {sending ? 'Sending...' : 'Send Reply'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
