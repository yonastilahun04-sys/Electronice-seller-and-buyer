import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ActivityCategory,
  ActivityLogRecord,
  DatabaseState,
  PlatformSettings,
  PublicUser,
  UserRecord,
  UserRole,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

export const DEFAULT_COMMISSION_RATE = 8.5;

export function calculateCommissionedPrice(basePriceEtb: number, commissionRatePercent: number): number {
  const safeBase = Math.max(0, Math.round(basePriceEtb));
  const multiplier = 1 + Math.max(0, commissionRatePercent) / 100;
  return Math.round(safeBase * multiplier);
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    permissions: { ...user.permissions },
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

function createInitialState(): DatabaseState {
  const now = new Date().toISOString();
  const settings: PlatformSettings = {
    commissionRatePercent: DEFAULT_COMMISSION_RATE,
    deliveryFeeEtb: 350,
    freeDeliveryThresholdEtb: 75000,
    telebirrAccountName: 'Electronics Seller And buyer',
    telebirrPhoneNumber: '+251 911 204 890',
    cbeAccountName: 'Electronics Seller And buyer',
    cbeAccountNumber: '1000482917364',
    updatedAt: now,
  };

  const makeProduct = (input: {
    id: string;
    sku: string;
    title: string;
    brand: string;
    category: string;
    condition: 'Brand New' | 'Like New' | 'Open Box' | 'Good' | 'Refurbished';
    basePriceEtb: number;
    stock: number;
    summary: string;
    description: string;
    specs: Array<{ label: string; value: string }>;
    images: string[];
    featured: boolean;
  }) => ({
    ...input,
    commissionRatePercent: settings.commissionRatePercent,
    priceEtb: calculateCommissionedPrice(input.basePriceEtb, settings.commissionRatePercent),
    sourceInquiryId: null,
    createdByUserId: 'system-seed',
    createdAt: now,
    updatedAt: now,
  });

  return {
    users: [],
    products: [
      makeProduct({
        id: 'prod-probook-m3',
        sku: 'AV-LAP-001',
        title: 'Latitude Pro 14 Studio Workstation',
        brand: 'Apex Compute',
        category: 'Laptops',
        condition: 'Like New',
        basePriceEtb: 142000,
        stock: 4,
        summary: '14-inch aluminum laptop · 32GB unified memory · 1TB NVMe',
        description:
          'Verified enterprise-grade aluminum workstation with calibrated P3 reference display, silent vapor-chamber cooling, and full 14-hour battery endurance. Inspected across 28 hardware diagnostic points prior to listing.',
        specs: [
          { label: 'Processor', value: '12-Core ARM Workstation SoC' },
          { label: 'Memory', value: '32 GB Unified LPDDR5X' },
          { label: 'Storage', value: '1 TB PCIe Gen 4 NVMe SSD' },
          { label: 'Display', value: '14.2" Mini-LED · 3024 × 1964 · 120Hz' },
          { label: 'Battery Health', value: '98% · 14 charge cycles' },
          { label: 'Warranty', value: '6-month Electronics Seller And buyer hardware coverage' },
        ],
        images: ['/src/assets/images/prod_laptop_pro_1798554830343.jpg'],
        featured: true,
      }),
      makeProduct({
        id: 'prod-titan-phone',
        sku: 'AV-PHN-002',
        title: 'Nova Titanium 5G Pro (256GB)',
        brand: 'Sora Mobile',
        category: 'Smartphones',
        condition: 'Brand New',
        basePriceEtb: 96000,
        stock: 6,
        summary: 'Factory unlocked · Natural titanium · Triple optical array',
        description:
          'Factory-sealed dual-SIM unlocked flagship engineered with aerospace-grade titanium rails, LTPO OLED 120Hz panel, and 3x telephoto glass optics. Verified Ethio Telecom and Safaricom 5G band compatibility.',
        specs: [
          { label: 'Storage', value: '256 GB UFS 4.0' },
          { label: 'Display', value: '6.3" LTPO OLED · 1–120Hz' },
          { label: 'Camera', value: '48MP Main · 48MP Ultrawide · 12MP 5x Tele' },
          { label: 'Network', value: 'Dual eSIM / Nano-SIM · Factory Unlocked' },
          { label: 'Frame', value: 'Grade 5 Brushed Titanium' },
          { label: 'Battery', value: '4,685 mAh · USB-C Fast Charge' },
        ],
        images: ['/src/assets/images/prod_smartphone_flagship_1798554831236.jpg'],
        featured: true,
      }),
      makeProduct({
        id: 'prod-studio-cans',
        sku: 'AV-AUD-003',
        title: 'Reference ANC-900 Studio Headphones',
        brand: 'Kora Acoustics',
        category: 'Audio',
        condition: 'Open Box',
        basePriceEtb: 28500,
        stock: 9,
        summary: 'Adaptive noise cancellation · Lossless USB-C & Bluetooth 5.4',
        description:
          'Precision-tuned 45mm neodymium drivers housed inside matte graphite anodized shells with brushed steel yokes. Includes braided 3.5mm monitoring cable, hard carry case, and USB-C lossless audio adapter.',
        specs: [
          { label: 'Drivers', value: '45mm Dynamic Neodymium' },
          { label: 'Noise Control', value: 'Hybrid 6-Mic Adaptive ANC' },
          { label: 'Connectivity', value: 'Bluetooth 5.4 · USB-C Lossless · 3.5mm' },
          { label: 'Battery Life', value: '38 hours with ANC enabled' },
          { label: 'Weight', value: '265 g' },
          { label: 'Included', value: 'Carry case, USB-C cable, 3.5mm cable' },
        ],
        images: ['/src/assets/images/prod_headphones_studio_1798554832307.jpg'],
        featured: true,
      }),
      makeProduct({
        id: 'prod-mirrorless-x5',
        sku: 'AV-CAM-004',
        title: 'Vektor M5 Mirrorless Camera + 35mm f/1.8',
        brand: 'Vektor Optics',
        category: 'Cameras',
        condition: 'Like New',
        basePriceEtb: 118000,
        stock: 2,
        summary: 'Full-frame 33MP sensor · 4K 60p 10-bit · Prime lens kit',
        description:
          'Compact weather-sealed full-frame body paired with a fast 35mm f/1.8 prime lens. Low shutter count (3,240 actuations), clean sensor verified under optical inspection, zero barrel wear.',
        specs: [
          { label: 'Sensor', value: '33 MP Full-Frame Back-Illuminated CMOS' },
          { label: 'Video', value: '4K 60p 10-bit 4:2:2 Internal' },
          { label: 'Lens Included', value: '35mm f/1.8 Prime (Optical Hood Included)' },
          { label: 'Shutter Count', value: '3,240 actuations' },
          { label: 'Stabilization', value: '5-Axis In-Body Image Stabilization' },
          { label: 'Card Slots', value: 'Dual SD UHS-II' },
        ],
        images: ['/src/assets/images/prod_camera_mirrorless_1798554832570.jpg'],
        featured: true,
      }),
      makeProduct({
        id: 'prod-slate-tab',
        sku: 'AV-TAB-005',
        title: 'Canvas Pro 12.9 Tablet + Precision Stylus',
        brand: 'Apex Compute',
        category: 'Tablets',
        condition: 'Open Box',
        basePriceEtb: 79000,
        stock: 5,
        summary: 'Tandem OLED · 512GB storage · Magnetic active stylus included',
        description:
          'Ultra-thin 5.1mm aluminum creative tablet bundled with the pressure-sensitive active stylus. Ideal for architectural sketching, field annotation, and mobile photo grading.',
        specs: [
          { label: 'Display', value: '12.9" Tandem OLED · 120Hz ProMotion' },
          { label: 'Storage', value: '512 GB' },
          { label: 'Accessories', value: 'Precision Active Stylus (Included)' },
          { label: 'Thickness', value: '5.1 mm Anodized Chassis' },
          { label: 'Speakers', value: 'Quad Spatial Speaker Array' },
          { label: 'Connectivity', value: 'Wi-Fi 6E · USB-C Thunderbolt' },
        ],
        images: ['/src/assets/images/prod_tablet_stylus_1798554832954.jpg'],
        featured: true,
      }),
      makeProduct({
        id: 'prod-desk-bundle',
        sku: 'AV-BND-006',
        title: 'Executive Mobile Office Bundle',
        brand: 'Electronics Seller And buyer',
        category: 'Bundles',
        condition: 'Refurbished',
        basePriceEtb: 215000,
        stock: 2,
        summary: 'Pro Laptop + Unlocked Smartphone + ANC Studio Headphones',
        description:
          'Complete inspected mobile workstation kit assembled by our Addis Ababa technical bench. Includes a certified aluminum laptop, unlocked 5G smartphone, and studio noise-cancelling headphones under one unified invoice.',
        specs: [
          { label: 'Laptop', value: '14" Pro Workstation (16GB / 512GB)' },
          { label: 'Phone', value: 'Unlocked Titanium 5G (128GB)' },
          { label: 'Audio', value: 'ANC-900 Matte Graphite Headphones' },
          { label: 'Savings', value: 'ETB 18,500 below individual listings' },
          { label: 'Warranty', value: '12-month unified platform warranty' },
          { label: 'Inspection', value: 'Signed lab report included in box' },
        ],
        images: ['/src/assets/images/hero_electronics_studio_1798554830741.jpg'],
        featured: false,
      }),
    ],
    orders: [],
    inboxMessages: [
      {
        id: 'inq-1001',
        referenceCode: 'SL-2026-101',
        userId: null,
        sellerName: 'Dawit Bekele',
        sellerEmail: 'dawit.bekele@example.et',
        sellerPhone: '+251 912 448 310',
        deviceTitle: 'ThinkPad X1 Carbon Gen 11 (16GB / 1TB)',
        brand: 'Lenovo',
        category: 'Laptops',
        condition: 'Like New',
        expectedPriceEtb: 112000,
        description:
          'Lightly used corporate ultrabook purchased 8 months ago. Clean chassis, zero screen dead pixels, original 65W USB-C charger included. Available for drop-off at Bole branch.',
        specs: 'Intel Core i7-1365U, 16GB LPDDR5, 1TB NVMe SSD, 14" 2.8K OLED, 95% battery health',
        photos: ['/src/assets/images/prod_laptop_pro_1798554830343.jpg'],
        status: 'NEW',
        replies: [],
        convertedProductId: null,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
      },
      {
        id: 'inq-1002',
        referenceCode: 'SL-2026-102',
        userId: null,
        sellerName: 'Selamawit Girma',
        sellerEmail: 'selam.g@example.et',
        sellerPhone: '+251 911 887 402',
        deviceTitle: 'Sony Alpha A7 IV Body + 50mm f/1.8',
        brand: 'Sony',
        category: 'Cameras',
        condition: 'Good',
        expectedPriceEtb: 135000,
        description:
          'Used for portrait photography sessions in Addis Ababa. Minor rubber grip wear, sensor professionally cleaned last month, includes two NP-FZ100 batteries and dual charger.',
        specs: '33MP Full-Frame, 11,400 shutter count, 50mm FE f/1.8 lens, original strap and box',
        photos: ['/src/assets/images/prod_camera_mirrorless_1798554832570.jpg'],
        status: 'REVIEWING',
        replies: [],
        convertedProductId: null,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
      },
    ],
    activityLogs: [],
    settings,
  };
}

let cachedState: DatabaseState | null = null;

function ensureDataDir(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function loadDb(): DatabaseState {
  if (cachedState) return cachedState;
  ensureDataDir();

  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState;
      cachedState = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        products: Array.isArray(parsed.products) ? parsed.products : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        inboxMessages: Array.isArray(parsed.inboxMessages) ? parsed.inboxMessages : [],
        activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
        settings: parsed.settings || createInitialState().settings,
      };
      return cachedState;
    } catch {
      // Back up corrupted store before re-initializing cleanly
      const backupPath = `${STORE_PATH}.corrupt-${Date.now()}`;
      fs.copyFileSync(STORE_PATH, backupPath);
    }
  }

  cachedState = createInitialState();
  saveDb(cachedState);
  return cachedState;
}

export function saveDb(state: DatabaseState): void {
  ensureDataDir();
  const tempPath = path.resolve(DATA_DIR, `.store-${crypto.randomUUID()}.tmp`);
  fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tempPath, STORE_PATH);
  cachedState = state;
}

function stripOuterQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getEnvManagerPassword(): string {
  const raw = process.env.MANAGER_PASSWORD;
  if (!raw) return '';
  return stripOuterQuotes(raw);
}

export function hasEnvManagerOverride(): boolean {
  return getEnvManagerPassword().length > 0;
}

export function hasStoredManager(state: DatabaseState): boolean {
  return state.users.some((u) => u.role === 'MANAGER' && u.isActive);
}

export function getEnvManagerEmail(): string {
  const raw = process.env.MANAGER_EMAIL ? stripOuterQuotes(process.env.MANAGER_EMAIL).toLowerCase() : '';
  return raw || 'manager@addisvolt.et';
}

const MAX_ACTIVITY_LOGS = 2000;

export function recordActivity(
  state: DatabaseState,
  entry: {
    category: ActivityCategory;
    action: string;
    summary: string;
    actorName: string;
    actorRole: UserRole | 'GUEST' | 'SYSTEM';
    amountEtb?: number | null;
    referenceId?: string | null;
    createdAt?: string;
  },
): ActivityLogRecord {
  const record: ActivityLogRecord = {
    id: `act-${crypto.randomUUID().slice(0, 8)}`,
    category: entry.category,
    action: entry.action,
    summary: entry.summary,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    amountEtb: typeof entry.amountEtb === 'number' ? Math.round(entry.amountEtb) : null,
    referenceId: entry.referenceId ?? null,
    createdAt: entry.createdAt || new Date().toISOString(),
  };
  if (!Array.isArray(state.activityLogs)) {
    state.activityLogs = [];
  }
  state.activityLogs.unshift(record);
  if (state.activityLogs.length > MAX_ACTIVITY_LOGS) {
    state.activityLogs.length = MAX_ACTIVITY_LOGS;
  }
  return record;
}
