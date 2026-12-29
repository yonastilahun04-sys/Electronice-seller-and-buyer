import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, UploadCloud, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SafeImage } from '../SafeImage';
import {
  apiFetch,
  CATEGORIES,
  formatEtb,
  PRODUCT_CONDITIONS,
  readImageFileAsDataUrl,
  STUDIO_PRESET_IMAGES,
} from '../../lib/api';
import type { Product, ProductCondition } from '../../types';

interface InventoryPanelProps {
  canUpload: boolean;
  canEditPrices: boolean;
  commissionRatePercent: number;
  isManager?: boolean;
  onChanged?: () => void;
}

type StockFilter = 'ALL' | 'IN_STOCK' | 'SOLD_OUT';

export function InventoryPanel({
  canUpload,
  canEditPrices,
  commissionRatePercent,
  isManager = false,
  onChanged,
}: InventoryPanelProps) {
  const { token } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [stockFilter, setStockFilter] = useState<StockFilter>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkWorking, setBulkWorking] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  // Price-only quick edit modal for Admins with ONLY canEditPrices
  const [priceEditTarget, setPriceEditTarget] = useState<Product | null>(null);
  const [quickBasePrice, setQuickBasePrice] = useState('');

  // Form fields for full product upload / edit
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Laptops');
  const [condition, setCondition] = useState<ProductCondition>('Like New');
  const [basePriceEtb, setBasePriceEtb] = useState('');
  const [stock, setStock] = useState('1');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [specsText, setSpecsText] = useState('');
  const [presetUrl, setPresetUrl] = useState(STUDIO_PRESET_IMAGES[0].url);
  const [images, setImages] = useState<string[]>([STUDIO_PRESET_IMAGES[0].url]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ products: Product[] }>('/api/staff/products', { token });
      setProducts(res.products);
      setSelectedIds((prev) => {
        const valid = new Set(res.products.map((p) => p.id));
        const next = new Set<string>();
        prev.forEach((id) => {
          if (valid.has(id)) next.add(id);
        });
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inventory.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setBrand('');
    setCategory('Laptops');
    setCondition('Like New');
    setBasePriceEtb('');
    setStock('1');
    setSummary('');
    setDescription('');
    setSpecsText('');
    setPresetUrl(STUDIO_PRESET_IMAGES[0].url);
    setImages([STUDIO_PRESET_IMAGES[0].url]);
    setError(null);
    setShowModal(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setTitle(p.title);
    setBrand(p.brand);
    setCategory(p.category);
    setCondition(p.condition);
    setBasePriceEtb(String(p.basePriceEtb ?? Math.round(p.priceEtb / (1 + commissionRatePercent / 100))));
    setStock(String(p.stock));
    setSummary(p.summary);
    setDescription(p.description);
    setSpecsText(p.specs.map((s) => `${s.label}: ${s.value}`).join('\n'));
    const existingImages = p.images.length > 0 ? p.images : [STUDIO_PRESET_IMAGES[0].url];
    setPresetUrl(STUDIO_PRESET_IMAGES[0].url);
    setImages(existingImages);
    setError(null);
    setShowModal(true);
  };

  const openPriceOnly = (p: Product) => {
    setPriceEditTarget(p);
    setQuickBasePrice(
      String(p.basePriceEtb ?? Math.round(p.priceEtb / (1 + commissionRatePercent / 100))),
    );
    setError(null);
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !token) return;
    const remaining = Math.max(0, 8 - images.length);
    if (remaining === 0) {
      setError('You can attach up to 8 photos per product.');
      e.target.value = '';
      return;
    }

    setUploadingPhotos(true);
    setError(null);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const dataUrl = await readImageFileAsDataUrl(file);
        const res = await apiFetch<{ url: string }>('/api/staff/upload-image', {
          method: 'POST',
          token,
          body: JSON.stringify({ imageDataUrl: dataUrl }),
        });
        uploadedUrls.push(res.url);
      }
      setImages((prev) => [...prev, ...uploadedUrls].slice(0, 8));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload photo(s).');
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const addPresetPhoto = () => {
    setImages((prev) => {
      if (prev.length >= 8) return prev;
      if (prev.includes(presetUrl)) return prev;
      return [...prev, presetUrl];
    });
  };

  const setCoverPhoto = (idx: number) => {
    setImages((prev) => {
      if (idx <= 0 || idx >= prev.length) return prev;
      const chosen = prev[idx];
      return [chosen, ...prev.filter((_, i) => i !== idx)];
    });
  };

  const removePhoto = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (images.length === 0) {
      setError('Please add at least one product photo.');
      return;
    }
    setSaving(true);
    setError(null);
    const specs = specsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const idx = line.indexOf(':');
        if (idx === -1) return { label: 'Detail', value: line };
        return { label: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
      });

    try {
      const payload = {
        title,
        brand,
        category,
        condition,
        basePriceEtb: Number(basePriceEtb),
        stock: Number(stock),
        summary,
        description,
        specs,
        images,
      };

      if (editing) {
        await apiFetch(`/api/products/${editing.id}`, {
          method: 'PUT',
          token,
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/products', {
          method: 'POST',
          token,
          body: JSON.stringify(payload),
        });
      }
      setShowModal(false);
      await loadProducts();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePriceOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !priceEditTarget) return;
    setSaving(true);
    setError(null);
    try {
      await apiFetch(`/api/products/${priceEditTarget.id}`, {
        method: 'PUT',
        token,
        body: JSON.stringify({ basePriceEtb: Number(quickBasePrice) }),
      });
      setPriceEditTarget(null);
      await loadProducts();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update price.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    if (!token) return;
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/products/${p.id}`, { method: 'DELETE', token });
      setNotice(`Deleted "${p.title}".`);
      await loadProducts();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product.');
    }
  };

  const soldCount = products.filter((p) => p.stock === 0).length;
  const inStockCount = products.length - soldCount;
  const visibleProducts = products.filter((p) => {
    if (stockFilter === 'SOLD_OUT') return p.stock === 0;
    if (stockFilter === 'IN_STOCK') return p.stock > 0;
    return true;
  });

  const allVisibleSelected =
    visibleProducts.length > 0 && visibleProducts.every((p) => selectedIds.has(p.id));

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
        visibleProducts.forEach((p) => next.delete(p.id));
      } else {
        visibleProducts.forEach((p) => next.add(p.id));
      }
      return next;
    });
  };

  const selectAllSoldOut = () => {
    setConfirmBulkDelete(false);
    const soldIds = products.filter((p) => p.stock === 0).map((p) => p.id);
    setSelectedIds(new Set(soldIds));
    setStockFilter('SOLD_OUT');
  };

  const handleBulkMarkSold = async () => {
    if (!token || selectedIds.size === 0) return;
    setBulkWorking(true);
    setError(null);
    setNotice(null);
    setConfirmBulkDelete(false);
    try {
      const res = await apiFetch<{ updatedCount: number }>('/api/products/bulk-mark-sold', {
        method: 'POST',
        token,
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      setNotice(
        res.updatedCount > 0
          ? `Marked ${res.updatedCount} item(s) as sold out.`
          : 'Selected items are already marked as sold out.',
      );
      await loadProducts();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark selected items as sold.');
    } finally {
      setBulkWorking(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!token || selectedIds.size === 0) return;
    setBulkWorking(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ deletedCount: number }>('/api/products/bulk-delete', {
        method: 'POST',
        token,
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      setSelectedIds(new Set());
      setConfirmBulkDelete(false);
      setNotice(`Deleted ${res.deletedCount} selected product(s).`);
      await loadProducts();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete selected products.');
    } finally {
      setBulkWorking(false);
    }
  };

  const previewFinalPrice = Math.round(
    (Number(basePriceEtb) || 0) * (1 + commissionRatePercent / 100),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A]">Inventory Management</h1>
          <p className="text-xs text-[#475569] mt-1">
            Platform commission rate: {commissionRatePercent}% applied automatically on top of base
            price.
          </p>
        </div>

        {canUpload && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Upload Product
          </button>
        )}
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
        const selectedProducts = products.filter((p) => selectedIds.has(p.id));
        const selectedTotalEtb = selectedProducts.reduce((sum, p) => sum + p.priceEtb, 0);
        const selectedSoldCount = selectedProducts.filter((p) => p.stock === 0).length;
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStockFilter('ALL');
                    setConfirmBulkDelete(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                    stockFilter === 'ALL'
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  All ({products.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStockFilter('IN_STOCK');
                    setConfirmBulkDelete(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                    stockFilter === 'IN_STOCK'
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  In Stock ({inStockCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStockFilter('SOLD_OUT');
                    setConfirmBulkDelete(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                    stockFilter === 'SOLD_OUT'
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  Sold Out ({soldCount})
                </button>
                {soldCount > 0 && (
                  <button
                    type="button"
                    onClick={selectAllSoldOut}
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0A4D3C] font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    Select All Sold Out
                  </button>
                )}
              </div>

              {selectedProducts.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    {selectedProducts.length} selected
                  </span>
                  <button
                    type="button"
                    disabled={bulkWorking}
                    onClick={handleBulkMarkSold}
                    className="px-3 py-1 rounded border border-[#E2E8F0] bg-white font-semibold text-[#0F172A] hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                  >
                    Mark as Sold
                  </button>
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

            {selectedProducts.length > 0 && (
              <div className="bg-white border border-[#0A4D3C]/30 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                  <div>
                    <h2 className="text-xs font-semibold text-[#0F172A]">
                      Ticked Materials ({selectedProducts.length})
                    </h2>
                    <p className="text-[11px] text-[#475569]">
                      {selectedSoldCount} sold out · {selectedProducts.length - selectedSoldCount}{' '}
                      in stock
                    </p>
                  </div>
                  <p className="text-xs font-mono font-semibold tabular-nums text-[#0A4D3C]">
                    Total Value: {formatEtb(selectedTotalEtb)}
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {selectedProducts.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 p-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]"
                    >
                      <div className="w-12 h-9 rounded overflow-hidden bg-slate-100 shrink-0">
                        <SafeImage src={item.images[0]} alt={item.title} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#0F172A] truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#475569] font-mono truncate">
                          {item.sku} · {item.category}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                          <span className="font-mono font-semibold text-[#0F172A]">
                            {formatEtb(item.priceEtb)}
                          </span>
                          <span
                            className={`font-semibold ${
                              item.stock === 0 ? 'text-red-700' : 'text-[#0A4D3C]'
                            }`}
                          >
                            {item.stock === 0 ? 'Sold Out' : `${item.stock} left`}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        aria-label={`Remove ${item.title} from selection`}
                        className="p-1 text-slate-400 hover:text-[#0F172A] shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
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
                      aria-label="Select all visible products"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      className="accent-[#0A4D3C] w-4 h-4 cursor-pointer"
                    />
                  </th>
                )}
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Condition</th>
                <th className="py-3 px-4 text-right">Stock</th>
                <th className="py-3 px-4 text-right">Base Price</th>
                <th className="py-3 px-4 text-right">List Price</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {loading && (
                <tr>
                  <td
                    colSpan={isManager ? 7 : 6}
                    className="py-10 px-4 text-center text-xs text-[#475569]"
                  >
                    Loading inventory...
                  </td>
                </tr>
              )}
              {!loading && visibleProducts.length === 0 && (
                <tr>
                  <td
                    colSpan={isManager ? 7 : 6}
                    className="py-10 px-4 text-center text-xs text-[#475569]"
                  >
                    {products.length === 0
                      ? 'No products listed yet.'
                      : 'No products match the selected filter.'}
                  </td>
                </tr>
              )}
              {!loading &&
                visibleProducts.map((p) => {
                  const isChecked = selectedIds.has(p.id);
                  return (
                    <tr
                      key={p.id}
                      className={isChecked ? 'bg-[#0A4D3C]/5' : 'hover:bg-slate-50/70'}
                    >
                      {isManager && (
                        <td className="py-3 pl-4 pr-2">
                          <input
                            type="checkbox"
                            aria-label={`Select ${p.title}`}
                            checked={isChecked}
                            onChange={() => toggleSelect(p.id)}
                            className="accent-[#0A4D3C] w-4 h-4 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <div className="w-12 h-9 rounded overflow-hidden bg-slate-100 shrink-0">
                            <SafeImage src={p.images[0]} alt={p.title} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[#0F172A] truncate">{p.title}</p>
                            <p className="text-xs text-[#475569] font-mono">
                              {p.sku} · {p.category}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#475569] whitespace-nowrap">
                        {p.condition}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {p.stock === 0 ? (
                          <span className="font-sans font-semibold text-red-700">Sold Out (0)</span>
                        ) : (
                          <span className="text-[#0F172A]">{p.stock}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#475569] whitespace-nowrap">
                        {formatEtb(p.basePriceEtb ?? p.priceEtb)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                        {formatEtb(p.priceEtb)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          {canUpload ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(p)}
                                className="text-xs font-semibold text-[#0A4D3C] hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(p)}
                                aria-label={`Delete ${p.title}`}
                                className="text-xs text-slate-400 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          ) : canEditPrices ? (
                            <button
                              type="button"
                              onClick={() => openPriceOnly(p)}
                              className="text-xs font-semibold text-[#0A4D3C] hover:underline cursor-pointer"
                            >
                              Edit Price
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">Read only</span>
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

      {/* Price-Only Edit Modal */}
      {priceEditTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45">
          <form
            onSubmit={handleSavePriceOnly}
            className="bg-white border border-[#E2E8F0] rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Update Product Price
              </h2>
              <button
                type="button"
                onClick={() => setPriceEditTarget(null)}
                className="p-1 text-[#475569] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#475569]">{priceEditTarget.title}</p>
            <label className="block">
              <span className="text-xs font-medium text-[#475569]">Base Price (ETB)</span>
              <input
                type="number"
                required
                min={1}
                value={quickBasePrice}
                onChange={(e) => setQuickBasePrice(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-lg"
              />
            </label>
            <p className="text-xs text-[#475569]">
              Final listed price ({commissionRatePercent}% commission):{' '}
              <span className="font-mono font-semibold text-[#0F172A]">
                {formatEtb(Math.round((Number(quickBasePrice) || 0) * (1 + commissionRatePercent / 100)))}
              </span>
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPriceEditTarget(null)}
                className="px-4 py-2 text-xs font-medium border border-[#E2E8F0] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0A4D3C] rounded-lg cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Price'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full Upload / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white border border-[#E2E8F0] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {editing ? 'Edit Product Listing' : 'Upload New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 text-[#475569] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#475569]">Product Title</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Brand</span>
                <input
                  type="text"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Condition</span>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as ProductCondition)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
                >
                  {PRODUCT_CONDITIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Stock Quantity</span>
                <input
                  type="number"
                  required
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-lg"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#475569]">
                  Base Price (ETB) — Listing price with {commissionRatePercent}% commission:{' '}
                  <strong className="font-mono text-[#0A4D3C]">
                    {formatEtb(previewFinalPrice)}
                  </strong>
                </span>
                <input
                  type="number"
                  required
                  min={1}
                  value={basePriceEtb}
                  onChange={(e) => setBasePriceEtb(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-lg"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#475569]">One-line Summary</span>
                <input
                  type="text"
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="14-inch aluminum · 16GB RAM · 512GB NVMe"
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#475569]">Full Description</span>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#475569]">
                  Specifications (one per line as Label: Value)
                </span>
                <textarea
                  rows={3}
                  value={specsText}
                  onChange={(e) => setSpecsText(e.target.value)}
                  placeholder={'Memory: 16 GB\nStorage: 512 GB SSD'}
                  className="mt-1 w-full px-3 py-2 text-xs font-mono border border-[#E2E8F0] rounded-lg"
                />
              </label>

              <div className="sm:col-span-2 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#475569]">
                    Product Photos ({images.length}/8) — upload front, back, sides, screen, or
                    accessories
                  </span>
                  {uploadingPhotos && (
                    <span className="text-xs font-medium text-[#0A4D3C]">Uploading photos...</span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <select
                    value={presetUrl}
                    onChange={(e) => setPresetUrl(e.target.value)}
                    className="flex-1 min-w-[180px] px-3 py-2 text-xs border border-[#E2E8F0] rounded-lg bg-white"
                  >
                    {STUDIO_PRESET_IMAGES.map((img) => (
                      <option key={img.url} value={img.url}>
                        Studio Preset: {img.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={images.length >= 8}
                    onClick={addPresetPhoto}
                    className="px-3 py-2 text-xs font-medium border border-[#E2E8F0] rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                  >
                    Add Preset
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg cursor-pointer">
                    <UploadCloud className="w-4 h-4" />
                    Upload Photos
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      disabled={uploadingPhotos || images.length >= 8}
                      onChange={handleImagePick}
                      className="sr-only"
                    />
                  </label>
                </div>

                {images.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {images.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative rounded-lg border border-[#E2E8F0] overflow-hidden bg-slate-100"
                      >
                        <div className="aspect-[4/3]">
                          <SafeImage src={url} alt={`Angle ${idx + 1}`} />
                        </div>
                        <button
                          type="button"
                          onClick={() => removePhoto(idx)}
                          aria-label={`Remove photo ${idx + 1}`}
                          className="absolute top-1.5 right-1.5 p-1 bg-white/95 rounded text-[#0F172A] hover:text-red-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <div className="px-2 py-1.5 bg-white border-t border-[#E2E8F0] flex items-center justify-between text-[10px]">
                          {idx === 0 ? (
                            <span className="font-semibold text-[#0A4D3C]">Cover Photo</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCoverPhoto(idx)}
                              className="font-medium text-[#475569] hover:text-[#0A4D3C] cursor-pointer"
                            >
                              Set as Cover
                            </button>
                          )}
                          <span className="font-mono text-slate-400">#{idx + 1}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-xs font-medium border border-[#E2E8F0] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploadingPhotos}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#0A4D3C] rounded-lg cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Publish Listing'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
