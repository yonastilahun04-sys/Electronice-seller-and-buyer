import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, formatDateTime, formatEtb } from '../../lib/api';
import type { ActivityCategory, ActivityLog, DailyActivitySummary } from '../../types';

const CATEGORY_LABELS: Record<ActivityCategory, string> = {
  INVENTORY: 'Inventory',
  ORDER: 'Order',
  INBOX: 'Seller Inbox',
  ADMIN: 'Admin',
  SETTINGS: 'Settings',
};

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ActivitiesPanel() {
  const { token } = useAuth();
  const [date, setDate] = useState<string>(todayUtc());
  const [summary, setSummary] = useState<DailyActivitySummary | null>(null);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadActivities = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{
        summary: DailyActivitySummary;
        activities: ActivityLog[];
      }>(`/api/manager/activities?date=${encodeURIComponent(date)}`, { token });
      setSummary(res.summary);
      setActivities(res.activities);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load daily activities.');
    } finally {
      setLoading(false);
    }
  }, [token, date]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  const handleDownloadCsv = async () => {
    if (!token) return;
    setDownloading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/manager/activities/export?date=${encodeURIComponent(date)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || 'Failed to download daily activity report.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `addisvolt-daily-activity-${date}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download report.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A]">Daily Activities</h1>
          <p className="text-xs text-[#475569] mt-1">
            Review every inventory change, sold/deleted item, order update, and seller inquiry for a
            selected day and download it as CSV (UTC date).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-xs text-[#475569]">
            <span className="font-medium">Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2 text-xs font-mono border border-[#E2E8F0] rounded-lg bg-white text-[#0F172A]"
            />
          </label>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {downloading ? 'Preparing CSV...' : 'Download Daily CSV'}
          </button>
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 rounded-lg px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <p className="text-xs text-[#475569]">Activities Logged</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {summary?.totalActivities ?? 0}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <p className="text-xs text-[#475569]">Verified Sales</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {formatEtb(summary?.verifiedSalesEtb ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#475569]">
            {summary?.verifiedOrdersCount ?? 0} verified · {summary?.ordersPlaced ?? 0} placed
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <p className="text-xs text-[#475569]">Commission Earned</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0A4D3C]">
            {formatEtb(summary?.commissionEarnedEtb ?? 0)}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <p className="text-xs text-[#475569]">Sold Out / Deleted Actions</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {summary?.itemsMarkedSoldOrDeleted ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-[#475569]">
            {summary?.inquiriesReceived ?? 0} seller inquiries
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#475569]">
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Activity</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {loading && (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center text-xs text-[#475569]">
                    Loading activities...
                  </td>
                </tr>
              )}
              {!loading && activities.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center text-xs text-[#475569]">
                    No activities recorded on {date}. Actions such as marking items sold, deleting
                    listings or orders, and verifying payments will appear here automatically.
                  </td>
                </tr>
              )}
              {!loading &&
                activities.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-[11px] font-mono text-[#475569] whitespace-nowrap">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                      {CATEGORY_LABELS[item.category]}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs text-[#0F172A]">{item.summary}</p>
                      <p className="text-[11px] font-mono text-[#475569]">{item.action}</p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="text-xs font-medium text-[#0F172A]">{item.actorName}</p>
                      <p className="text-[11px] text-[#475569]">{item.actorRole}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#0F172A] whitespace-nowrap">
                      {item.amountEtb !== null ? formatEtb(item.amountEtb) : '—'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
