import { useCallback, useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AuthenticatedReceiptImage } from '../SafeImage';
import { apiFetch, formatDateTime, formatEtb, ORDER_STATUS_META } from '../../lib/api';
import type { Order, OrderStatus } from '../../types';

type OrderFilter = 'ALL' | 'PENDING' | 'COMPLETED' | 'CANCELLED';

function isCompletedOrder(status: OrderStatus): boolean {
  return status === 'PAYMENT_VERIFIED' || status === 'SHIPPED' || status === 'DELIVERED';
}

export function OrdersPanel({
  onChanged,
  isManager = false,
}: {
  onChanged?: () => void;
  isManager?: boolean;
}) {
  const { token } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<OrderFilter>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkWorking, setBulkWorking] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('PAYMENT_VERIFIED');
  const [reviewNote, setReviewNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ orders: Order[] }>('/api/orders', { token });
      setOrders(res.orders);
      setSelectedIds((prev) => {
        const valid = new Set(res.orders.map((o) => o.id));
        const next = new Set<string>();
        prev.forEach((id) => {
          if (valid.has(id)) next.add(id);
        });
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openOrder = (o: Order) => {
    setSelected(o);
    setNextStatus(o.status === 'PENDING_VERIFICATION' ? 'PAYMENT_VERIFIED' : o.status);
    setReviewNote(o.reviewNote || '');
  };

  const handleUpdate = async (statusOverride?: OrderStatus) => {
    if (!token || !selected) return;
    setSaving(true);
    setError(null);
    try {
      await apiFetch(`/api/orders/${selected.id}/status`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status: statusOverride || nextStatus, reviewNote }),
      });
      setSelected(null);
      await loadOrders();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order.');
    } finally {
      setSaving(false);
    }
  };

  const completedCount = orders.filter((o) => isCompletedOrder(o.status)).length;
  const pendingCount = orders.filter((o) => o.status === 'PENDING_VERIFICATION').length;
  const cancelledCount = orders.filter(
    (o) => o.status === 'PAYMENT_REJECTED' || o.status === 'CANCELLED',
  ).length;

  const visibleOrders = orders.filter((o) => {
    if (statusFilter === 'PENDING') return o.status === 'PENDING_VERIFICATION';
    if (statusFilter === 'COMPLETED') return isCompletedOrder(o.status);
    if (statusFilter === 'CANCELLED') {
      return o.status === 'PAYMENT_REJECTED' || o.status === 'CANCELLED';
    }
    return true;
  });

  const allVisibleSelected =
    visibleOrders.length > 0 && visibleOrders.every((o) => selectedIds.has(o.id));

  const toggleSelect = (id: string) => {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleOrders.forEach((o) => next.delete(o.id));
      } else {
        visibleOrders.forEach((o) => next.add(o.id));
      }
      return next;
    });
  };

  const selectAllCompleted = () => {
    setConfirmBulkDelete(false);
    setSelectedIds(new Set(orders.filter((o) => isCompletedOrder(o.status)).map((o) => o.id)));
    setStatusFilter('COMPLETED');
  };

  const handleBulkDelete = async () => {
    if (!token || selectedIds.size === 0) return;
    setBulkWorking(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ deletedCount: number }>('/api/orders/bulk-delete', {
        method: 'POST',
        token,
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      setSelectedIds(new Set());
      setConfirmBulkDelete(false);
      setNotice(`Deleted ${res.deletedCount} selected order(s).`);
      await loadOrders();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete selected orders.');
    } finally {
      setBulkWorking(false);
    }
  };

  const handleDeleteSingle = async (order: Order) => {
    if (!token) return;
    setBulkWorking(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/orders/${order.id}`, { method: 'DELETE', token });
      setConfirmDeleteId(null);
      setNotice(`Deleted order ${order.orderNumber}.`);
      if (selected?.id === order.id) setSelected(null);
      await loadOrders();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete order.');
    } finally {
      setBulkWorking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-bold text-[#0F172A]">
          Orders &amp; Payment Verification
        </h1>
        <p className="text-xs text-[#475569] mt-1">
          Verify Telebirr and Commercial Bank of Ethiopia receipts before dispatching hardware.
        </p>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 rounded-lg px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {notice && (
        <div className="border border-[#0A4D3C]/25 bg-[#0A4D3C]/5 rounded-lg px-4 py-3 text-xs font-medium text-[#0A4D3C]">
          {notice}
        </div>
      )}

      {isManager && (() => {
        const selectedOrders = orders.filter((o) => selectedIds.has(o.id));
        const selectedTotalEtb = selectedOrders.reduce((sum, o) => sum + o.totalEtb, 0);
        const selectedCommissionEtb = selectedOrders.reduce(
          (sum, o) => sum + (o.commissionTotalEtb ?? 0),
          0,
        );
        const selectedItemCount = selectedOrders.reduce(
          (sum, o) => sum + o.items.reduce((s, it) => s + it.quantity, 0),
          0,
        );
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('ALL');
                    setConfirmBulkDelete(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                    statusFilter === 'ALL'
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  All ({orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('PENDING');
                    setConfirmBulkDelete(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                    statusFilter === 'PENDING'
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  Pending ({pendingCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('COMPLETED');
                    setConfirmBulkDelete(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                    statusFilter === 'COMPLETED'
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  Completed / Sold ({completedCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('CANCELLED');
                    setConfirmBulkDelete(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                    statusFilter === 'CANCELLED'
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  Rejected / Cancelled ({cancelledCount})
                </button>
                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={selectAllCompleted}
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0A4D3C] font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    Select All Sold
                  </button>
                )}
              </div>

              {selectedOrders.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    {selectedOrders.length} selected
                  </span>
                  {!confirmBulkDelete ? (
                    <button
                      type="button"
                      disabled={bulkWorking}
                      onClick={() => setConfirmBulkDelete(true)}
                      className="px-3 py-1 rounded border border-red-200 bg-red-50 font-semibold text-red-700 hover:bg-red-100 cursor-pointer disabled:opacity-50"
                    >
                      Delete Selected
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={bulkWorking}
                        onClick={handleBulkDelete}
                        className="px-3 py-1 rounded bg-red-700 font-semibold text-white hover:bg-red-800 cursor-pointer disabled:opacity-50"
                      >
                        {bulkWorking ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        disabled={bulkWorking}
                        onClick={() => setConfirmBulkDelete(false)}
                        className="px-2 py-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds(new Set());
                      setConfirmBulkDelete(false);
                    }}
                    className="px-2 py-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {selectedOrders.length > 0 && (
              <div className="bg-white border border-[#0A4D3C]/30 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                  <div>
                    <h2 className="text-xs font-semibold text-[#0F172A]">
                      Ticked Orders &amp; Sold Materials ({selectedOrders.length} orders ·{' '}
                      {selectedItemCount} units)
                    </h2>
                    <p className="text-[11px] text-[#475569]">
                      Commission included: {formatEtb(selectedCommissionEtb)}
                    </p>
                  </div>
                  <p className="text-xs font-mono font-semibold tabular-nums text-[#0A4D3C]">
                    Total: {formatEtb(selectedTotalEtb)}
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  {selectedOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-mono font-semibold text-[#0F172A]">
                            {ord.orderNumber}{' '}
                            <span
                              className={`font-sans font-semibold ml-1 ${ORDER_STATUS_META[ord.status].colorClass}`}
                            >
                              · {ORDER_STATUS_META[ord.status].label}
                            </span>
                          </p>
                          <p className="text-[11px] text-[#475569] truncate">
                            {ord.customerName} · {formatEtb(ord.totalEtb)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleSelect(ord.id)}
                          aria-label={`Remove order ${ord.orderNumber} from selection`}
                          className="p-1 text-slate-400 hover:text-[#0F172A] shrink-0 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <ul className="space-y-1 border-t border-[#E2E8F0] pt-2">
                        {ord.items.map((item) => (
                          <li
                            key={`${ord.id}-${item.productId}`}
                            className="flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="text-[#0F172A] truncate">
                              {item.quantity} × {item.title}
                            </span>
                            <span className="font-mono text-[#475569] shrink-0">
                              {formatEtb(item.lineTotalEtb)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#475569]">
                {isManager && (
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all visible orders"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      className="accent-[#0A4D3C] w-4 h-4 cursor-pointer"
                    />
                  </th>
                )}
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Method &amp; Ref</th>
                <th className="py-3 px-4 text-right">Commission</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {loading && (
                <tr>
                  <td
                    colSpan={isManager ? 8 : 7}
                    className="py-10 px-4 text-center text-xs text-[#475569]"
                  >
                    Loading orders...
                  </td>
                </tr>
              )}
              {!loading && visibleOrders.length === 0 && (
                <tr>
                  <td
                    colSpan={isManager ? 8 : 7}
                    className="py-10 px-4 text-center text-xs text-[#475569]"
                  >
                    {orders.length === 0
                      ? 'No customer orders yet. Orders placed via Telebirr or CBE will appear here.'
                      : 'No orders match the selected filter.'}
                  </td>
                </tr>
              )}
              {!loading &&
                visibleOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  const isChecked = selectedIds.has(order.id);
                  return (
                    <tr
                      key={order.id}
                      className={isChecked ? 'bg-[#0A4D3C]/5' : 'hover:bg-slate-50/70'}
                    >
                      {isManager && (
                        <td className="py-3 pl-4 pr-2">
                          <input
                            type="checkbox"
                            aria-label={`Select order ${order.orderNumber}`}
                            checked={isChecked}
                            onChange={() => toggleSelect(order.id)}
                            className="accent-[#0A4D3C] w-4 h-4 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-[#0F172A]">
                          {order.orderNumber}
                        </p>
                        <p className="text-[11px] text-[#475569]">
                          {formatDateTime(order.createdAt)}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-medium text-[#0F172A]">{order.customerName}</p>
                        <p className="text-[11px] text-[#475569]">{order.customerPhone}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="text-xs font-medium text-[#0F172A]">
                          {order.paymentMethod === 'TELEBIRR' ? 'Telebirr' : 'CBE'}
                        </p>
                        <p className="font-mono text-[11px] text-[#475569]">
                          {order.transactionRef}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#0A4D3C] whitespace-nowrap">
                        {formatEtb(order.commissionTotalEtb ?? 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                        {formatEtb(order.totalEtb)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`text-xs font-semibold ${meta.colorClass}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => openOrder(order)}
                            className="text-xs font-semibold text-[#0A4D3C] hover:underline cursor-pointer"
                          >
                            Inspect Receipt
                          </button>
                          {isManager && (
                            confirmDeleteId === order.id ? (
                              <span className="inline-flex items-center gap-1.5 text-xs">
                                <button
                                  type="button"
                                  disabled={bulkWorking}
                                  onClick={() => handleDeleteSingle(order)}
                                  className="font-semibold text-red-700 hover:underline cursor-pointer disabled:opacity-50"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-[#475569] hover:text-[#0F172A] cursor-pointer"
                                >
                                  No
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Delete order ${order.orderNumber}`}
                                onClick={() => setConfirmDeleteId(order.id)}
                                className="text-slate-400 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/50">
          <div className="bg-white border border-[#E2E8F0] rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  Order {selected.orderNumber}
                </h2>
                <p className="text-xs text-[#475569]">
                  {selected.paymentMethod === 'TELEBIRR' ? 'Telebirr' : 'Commercial Bank of Ethiopia'} · Ref:{' '}
                  <span className="font-mono text-[#0F172A]">{selected.transactionRef}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 text-[#475569] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[#475569]">Customer</p>
                <p className="font-medium text-[#0F172A] mt-0.5">{selected.customerName}</p>
                <p className="text-[#475569]">{selected.customerEmail}</p>
                <p className="text-[#475569]">{selected.customerPhone}</p>
              </div>
              <div>
                <p className="text-[#475569]">Delivery Destination</p>
                <p className="font-medium text-[#0F172A] mt-0.5">{selected.city}</p>
                <p className="text-[#475569]">{selected.shippingAddress}</p>
              </div>
            </div>

            <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0] text-xs">
              {selected.items.map((item) => (
                <div key={item.productId} className="px-4 py-2.5 flex justify-between gap-4">
                  <span className="text-[#0F172A]">
                    {item.quantity} × {item.title}
                  </span>
                  <span className="font-mono tabular-nums text-[#0F172A]">
                    {formatEtb(item.lineTotalEtb)}
                  </span>
                </div>
              ))}
              <div className="px-4 py-2.5 flex justify-between font-semibold bg-[#F8FAFC]">
                <span>Total (Commission: {formatEtb(selected.commissionTotalEtb ?? 0)})</span>
                <span className="font-mono tabular-nums">{formatEtb(selected.totalEtb)}</span>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#475569] mb-2">
                Uploaded Transfer Receipt (Authenticated Access)
              </p>
              <AuthenticatedReceiptImage
                filename={selected.receiptFilename}
                token={token}
                alt={`Payment receipt for ${selected.orderNumber}`}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2E8F0]">
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Order Status</span>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg bg-white"
                >
                  {(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Verification Note</span>
                <input
                  type="text"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Optional note visible to buyer"
                  className="mt-1 w-full px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg"
                />
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              {selected.status === 'PENDING_VERIFICATION' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleUpdate('PAYMENT_REJECTED')}
                  className="px-4 py-2 text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer disabled:opacity-50"
                >
                  Reject Receipt
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => handleUpdate()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0A4D3C] rounded-lg hover:bg-[#083D30] cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Updating...' : 'Save Verification Status'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
