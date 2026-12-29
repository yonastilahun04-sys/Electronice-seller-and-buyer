export type UserRole = 'USER' | 'ADMIN' | 'MANAGER';

export type PermissionKey =
  | 'canUploadProducts'
  | 'canEditPrices'
  | 'canViewOrders'
  | 'canReplyInbox';

export interface AdminPermissions {
  canUploadProducts: boolean;
  canEditPrices: boolean;
  canViewOrders: boolean;
  canReplyInbox: boolean;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  permissions: AdminPermissions;
  isActive: boolean;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  permissions: AdminPermissions;
  isActive: boolean;
  createdAt: string;
}

export type ProductCondition = 'Brand New' | 'Like New' | 'Open Box' | 'Good' | 'Refurbished';

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductRecord {
  id: string;
  sku: string;
  title: string;
  brand: string;
  category: string;
  condition: ProductCondition;
  basePriceEtb: number;
  commissionRatePercent: number;
  priceEtb: number;
  stock: number;
  summary: string;
  description: string;
  specs: ProductSpec[];
  images: string[];
  featured: boolean;
  sourceInquiryId: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = 'TELEBIRR' | 'CBE';

export type OrderStatus =
  | 'PENDING_VERIFICATION'
  | 'PAYMENT_VERIFIED'
  | 'PAYMENT_REJECTED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface OrderItem {
  productId: string;
  title: string;
  unitPriceEtb: number;
  basePriceEtb: number;
  commissionEtb: number;
  quantity: number;
  lineTotalEtb: number;
  image: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  items: OrderItem[];
  subtotalEtb: number;
  commissionTotalEtb: number;
  deliveryFeeEtb: number;
  totalEtb: number;
  paymentMethod: PaymentMethod;
  transactionRef: string;
  receiptFilename: string;
  status: OrderStatus;
  reviewNote: string;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type InquiryStatus = 'NEW' | 'REVIEWING' | 'OFFER_SENT' | 'ACCEPTED' | 'DECLINED';

export interface InboxReply {
  id: string;
  senderUserId: string;
  senderName: string;
  senderRole: UserRole;
  message: string;
  offerPriceEtb: number | null;
  createdAt: string;
}

export interface InboxMessageRecord {
  id: string;
  referenceCode: string;
  userId: string | null;
  sellerName: string;
  sellerEmail: string;
  sellerPhone: string;
  deviceTitle: string;
  brand: string;
  category: string;
  condition: ProductCondition;
  expectedPriceEtb: number;
  description: string;
  specs: string;
  photos: string[];
  status: InquiryStatus;
  replies: InboxReply[];
  convertedProductId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformSettings {
  commissionRatePercent: number;
  deliveryFeeEtb: number;
  freeDeliveryThresholdEtb: number;
  telebirrAccountName: string;
  telebirrPhoneNumber: string;
  cbeAccountName: string;
  cbeAccountNumber: string;
  updatedAt: string;
}

export type ActivityCategory = 'INVENTORY' | 'ORDER' | 'INBOX' | 'ADMIN' | 'SETTINGS';

export interface ActivityLogRecord {
  id: string;
  category: ActivityCategory;
  action: string;
  summary: string;
  actorName: string;
  actorRole: UserRole | 'GUEST' | 'SYSTEM';
  amountEtb: number | null;
  referenceId: string | null;
  createdAt: string;
}

export interface DatabaseState {
  users: UserRecord[];
  products: ProductRecord[];
  orders: OrderRecord[];
  inboxMessages: InboxMessageRecord[];
  activityLogs: ActivityLogRecord[];
  settings: PlatformSettings;
}
