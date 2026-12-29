import type { InquiryStatus, OrderStatus } from '../types';

export function formatEtb(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `ETB ${safe.toLocaleString('en-US')}`;
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; colorClass: string }> = {
  PENDING_VERIFICATION: { label: 'Pending Verification', colorClass: 'text-amber-700' },
  PAYMENT_VERIFIED: { label: 'Payment Verified', colorClass: 'text-[#0A4D3C]' },
  PAYMENT_REJECTED: { label: 'Payment Rejected', colorClass: 'text-red-700' },
  SHIPPED: { label: 'Shipped', colorClass: 'text-slate-800' },
  DELIVERED: { label: 'Delivered', colorClass: 'text-[#0A4D3C]' },
  CANCELLED: { label: 'Cancelled', colorClass: 'text-slate-500' },
};

export const INQUIRY_STATUS_META: Record<InquiryStatus, { label: string; colorClass: string }> = {
  NEW: { label: 'New Inquiry', colorClass: 'text-amber-700' },
  REVIEWING: { label: 'Under Review', colorClass: 'text-slate-700' },
  OFFER_SENT: { label: 'Offer Sent', colorClass: 'text-[#0A4D3C]' },
  ACCEPTED: { label: 'Accepted', colorClass: 'text-[#0A4D3C]' },
  DECLINED: { label: 'Declined', colorClass: 'text-red-700' },
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, headers, ...rest } = options;
  const mergedHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((headers as Record<string, string>) || {}),
  };
  if (token) {
    mergedHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...rest,
    headers: mergedHeaders,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message = data?.error || `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

export function readImageFileAsDataUrl(file: File, maxBytes = 4 * 1024 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Please choose a JPEG, PNG, or WebP image file.'));
      return;
    }
    if (file.size > maxBytes) {
      reject(new Error('Image file must be 4 MB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export const CATEGORIES = [
  'All',
  'Laptops',
  'Desktops',
  'Mice',
  'Smartphones',
  'Audio',
  'Cameras',
  'Tablets',
  'Bundles',
  'Others',
];

export const PRODUCT_CONDITIONS = [
  'Brand New',
  'Like New',
  'Open Box',
  'Good',
  'Refurbished',
] as const;

export const STUDIO_PRESET_IMAGES = [
  { label: 'Pro Laptop', url: '/src/assets/images/prod_laptop_pro_1798554830343.jpg' },
  { label: 'Titanium Phone', url: '/src/assets/images/prod_smartphone_flagship_1798554831236.jpg' },
  { label: 'Studio Headphones', url: '/src/assets/images/prod_headphones_studio_1798554832307.jpg' },
  { label: 'Mirrorless Camera', url: '/src/assets/images/prod_camera_mirrorless_1798554832570.jpg' },
  { label: 'Tablet & Stylus', url: '/src/assets/images/prod_tablet_stylus_1798554832954.jpg' },
  { label: 'Workstation Bundle', url: '/src/assets/images/hero_electronics_studio_1798554830741.jpg' },
];
