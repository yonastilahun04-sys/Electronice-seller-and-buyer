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

export interface User {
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

export interface Product {
  id: string;
  sku: string;
  title: string;
  brand: string;
  category: string;
  condition: ProductCondition;
  basePriceEtb?: number;
  commissionRatePercent?: number;
  priceEtb: number;
  stock: number;
  summary: string;
  description: string;
  specs: ProductSpec[];
  images: string[];
  featured: boolean;
  sourceInquiryId?: string | null;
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
  basePriceEtb?: number;
  commissionEtb?: number;
  quantity: number;
  lineTotalEtb: number;
  image: string;
}

export interface Order {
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
  commissionTotalEtb?: number;
  deliveryFeeEtb: number;
  totalEtb: number;
  paymentMethod: PaymentMethod;
  transactionRef: string;
  receiptFilename: string;
  status: OrderStatus;
  reviewNote: string;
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

export interface InboxMessage {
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

export interface PublicSettings {
  commissionRatePercent?: number;
  deliveryFeeEtb: number;
  freeDeliveryThresholdEtb: number;
  telebirrAccountName: string;
  telebirrPhoneNumber: string;
  cbeAccountName: string;
  cbeAccountNumber: string;
}

export interface ManagerAnalytics {
  grossRevenueEtb: number;
  commissionEarnedEtb: number;
  totalOrders: number;
  pendingVerificationCount: number;
  newInquiryCount: number;
  activeAdminsCount: number;
  registeredUsersCount: number;
  totalProducts: number;
  inventoryValueEtb: number;
  commissionRatePercent: number;
  paymentBreakdown: {
    telebirr: number;
    cbe: number;
  };
}

export type ActivityCategory = 'INVENTORY' | 'ORDER' | 'INBOX' | 'ADMIN' | 'SETTINGS';

export interface ActivityLog {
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

export interface DailyActivitySummary {
  date: string;
  totalActivities: number;
  ordersPlaced: number;
  verifiedOrdersCount: number;
  verifiedSalesEtb: number;
  commissionEarnedEtb: number;
  itemsMarkedSoldOrDeleted: number;
  inquiriesReceived: number;
}
