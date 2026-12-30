import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  hasPermission,
  hashPassword,
  optionalAuth,
  requireAuth,
  requirePermission,
  requireRole,
  signToken,
  timingSafeStringEqual,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';
import {
  calculateCommissionedPrice,
  getEnvManagerEmail,
  getEnvManagerPassword,
  hasEnvManagerOverride,
  hasStoredManager,
  loadDb,
  recordActivity,
  saveDb,
  toPublicUser,
} from './server/store.ts';
import type {
  ActivityLogRecord,
  AdminPermissions,
  InboxMessageRecord,
  OrderItem,
  OrderRecord,
  OrderStatus,
  ProductCondition,
  ProductRecord,
  UserRecord,
} from './server/types.ts';
import {
  ensureUploadDirs,
  resolveSafeUploadPath,
  sanitizeImageUrl,
  saveBase64Image,
} from './server/uploads.ts';

const PORT = Number(process.env.PORT) || 3000;
const CONDITIONS: ProductCondition[] = ['Brand New', 'Like New', 'Open Box', 'Good', 'Refurbished'];
const ORDER_STATUSES: OrderStatus[] = [
  'PENDING_VERIFICATION',
  'PAYMENT_VERIFIED',
  'PAYMENT_REJECTED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

const NO_PERMISSIONS: AdminPermissions = {
  canUploadProducts: false,
  canEditPrices: false,
  canViewOrders: false,
  canReplyInbox: false,
};

const FULL_PERMISSIONS: AdminPermissions = {
  canUploadProducts: true,
  canEditPrices: true,
  canViewOrders: true,
  canReplyInbox: true,
};

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(30),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
});

const staffLoginSchema = loginSchema.extend({
  role: z.enum(['ADMIN', 'MANAGER']).optional(),
});

const adminCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(30).optional().default('+251 900 000 000'),
  password: z.string().min(8).max(128),
  permissions: z.object({
    canUploadProducts: z.boolean(),
    canEditPrices: z.boolean(),
    canViewOrders: z.boolean(),
    canReplyInbox: z.boolean(),
  }),
});

const adminUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(8).max(128).optional(),
  permissions: z
    .object({
      canUploadProducts: z.boolean(),
      canEditPrices: z.boolean(),
      canViewOrders: z.boolean(),
      canReplyInbox: z.boolean(),
    })
    .optional(),
});

const specSchema = z.object({
  label: z.string().trim().min(1).max(60),
  value: z.string().trim().min(1).max(160),
});

const productCreateSchema = z.object({
  title: z.string().trim().min(3).max(140),
  brand: z.string().trim().min(1).max(80),
  category: z.string().trim().min(2).max(60),
  condition: z.enum(['Brand New', 'Like New', 'Open Box', 'Good', 'Refurbished']),
  basePriceEtb: z.number().finite().positive().max(100_000_000),
  stock: z.number().int().min(0).max(10_000),
  summary: z.string().trim().min(5).max(200),
  description: z.string().trim().min(10).max(3000),
  specs: z.array(specSchema).max(20).optional().default([]),
  imageUrl: z.string().max(400).optional(),
  imageDataUrl: z.string().max(6_500_000).optional(),
  images: z.array(z.string().trim().min(1).max(400)).min(1).max(8).optional(),
  featured: z.boolean().optional().default(false),
});

const productUpdateSchema = z.object({
  title: z.string().trim().min(3).max(140).optional(),
  brand: z.string().trim().min(1).max(80).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  condition: z.enum(['Brand New', 'Like New', 'Open Box', 'Good', 'Refurbished']).optional(),
  basePriceEtb: z.number().finite().positive().max(100_000_000).optional(),
  stock: z.number().int().min(0).max(10_000).optional(),
  summary: z.string().trim().min(5).max(200).optional(),
  description: z.string().trim().min(10).max(3000).optional(),
  specs: z.array(specSchema).max(20).optional(),
  imageUrl: z.string().max(400).optional(),
  imageDataUrl: z.string().max(6_500_000).optional(),
  images: z.array(z.string().trim().min(1).max(400)).min(1).max(8).optional(),
  featured: z.boolean().optional(),
});

const singleImageUploadSchema = z.object({
  imageDataUrl: z.string().min(50).max(6_500_000),
});

const orderCreateSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1).max(100),
        quantity: z.number().int().min(1).max(25),
      }),
    )
    .min(1)
    .max(25),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(7).max(30),
  shippingAddress: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  paymentMethod: z.enum(['TELEBIRR', 'CBE']),
  transactionRef: z.string().trim().min(4).max(80),
  receiptDataUrl: z.string().min(50).max(6_500_000),
});

const orderStatusSchema = z.object({
  status: z.enum([
    'PENDING_VERIFICATION',
    'PAYMENT_VERIFIED',
    'PAYMENT_REJECTED',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
  ]),
  reviewNote: z.string().trim().max(500).optional().default(''),
});

const inboxCreateSchema = z.object({
  sellerName: z.string().trim().min(2).max(120),
  sellerEmail: z.string().trim().email().max(160),
  sellerPhone: z.string().trim().min(7).max(30),
  deviceTitle: z.string().trim().min(3).max(160),
  brand: z.string().trim().min(1).max(80),
  category: z.string().trim().min(2).max(60),
  condition: z.enum(['Brand New', 'Like New', 'Open Box', 'Good', 'Refurbished']),
  expectedPriceEtb: z.number().finite().positive().max(100_000_000),
  description: z.string().trim().min(10).max(3000),
  specs: z.string().trim().min(3).max(1000),
  photoDataUrls: z.array(z.string().max(6_500_000)).max(8).optional().default([]),
});

const inboxReplySchema = z.object({
  message: z.string().trim().min(2).max(2000),
  status: z.enum(['NEW', 'REVIEWING', 'OFFER_SENT', 'ACCEPTED', 'DECLINED']).optional(),
  offerPriceEtb: z.number().finite().positive().max(100_000_000).nullable().optional(),
});

const settingsSchema = z.object({
  commissionRatePercent: z.number().finite().min(0).max(50),
  deliveryFeeEtb: z.number().finite().min(0).max(50000),
  freeDeliveryThresholdEtb: z.number().finite().min(0).max(10_000_000),
  telebirrAccountName: z.string().trim().min(2).max(120),
  telebirrPhoneNumber: z.string().trim().min(7).max(40),
  cbeAccountName: z.string().trim().min(2).max(120),
  cbeAccountNumber: z.string().trim().min(5).max(40),
  repriceExistingProducts: z.boolean().optional().default(false),
});

const bulkIdsSchema = z.object({
  ids: z.array(z.string().trim().min(1).max(100)).min(1).max(200),
});

const dateQuerySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (expected YYYY-MM-DD).');

function handleValidationError(res: Response, err: z.ZodError) {
  res.status(400).json({
    error: err.issues[0]?.message || 'Invalid request data.',
  });
}

function generateSku(category: string): string {
  const prefix = category.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'ELC';
  const suffix = crypto.randomInt(100, 999);
  return `AV-${prefix}-${suffix}`;
}

function safeDeleteReceipt(filename: string): void {
  const resolved = resolveSafeUploadPath('receipts', filename);
  if (resolved && fs.existsSync(resolved.filepath)) {
    try {
      fs.unlinkSync(resolved.filepath);
    } catch {
      // Ignore cleanup failures for already-removed receipt files
    }
  }
}

function csvCell(value: string | number | null | undefined): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function buildDailyActivitiesPayload(db: ReturnType<typeof loadDb>, dateStr: string) {
  const logs: ActivityLogRecord[] = (db.activityLogs || []).filter(
    (entry) => entry.createdAt.slice(0, 10) === dateStr,
  );
  const dayOrders = db.orders.filter((o) => o.createdAt.slice(0, 10) === dateStr);
  const verifiedDayOrders = db.orders.filter(
    (o) =>
      (o.status === 'PAYMENT_VERIFIED' || o.status === 'SHIPPED' || o.status === 'DELIVERED') &&
      (o.reviewedAt || o.createdAt).slice(0, 10) === dateStr,
  );
  const inquiriesReceived = db.inboxMessages.filter(
    (m) => m.createdAt.slice(0, 10) === dateStr,
  ).length;
  const itemsMarkedSoldOrDeleted = logs.filter(
    (l) =>
      l.category === 'INVENTORY' &&
      (l.action === 'BULK_DELETE_PRODUCTS' ||
        l.action === 'DELETE_PRODUCT' ||
        l.action === 'BULK_MARK_SOLD'),
  ).length;

  return {
    summary: {
      date: dateStr,
      totalActivities: logs.length,
      ordersPlaced: dayOrders.length,
      verifiedOrdersCount: verifiedDayOrders.length,
      verifiedSalesEtb: verifiedDayOrders.reduce((sum, o) => sum + o.subtotalEtb, 0),
      commissionEarnedEtb: verifiedDayOrders.reduce((sum, o) => sum + o.commissionTotalEtb, 0),
      itemsMarkedSoldOrDeleted,
      inquiriesReceived,
    },
    activities: logs.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
    orders: dayOrders,
  };
}

async function startServer() {
  ensureUploadDirs();
  loadDb();

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '40mb' }));

  // Health & public platform settings (no sensitive data)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/settings/public', (_req, res) => {
    const db = loadDb();
    res.json({
      deliveryFeeEtb: db.settings.deliveryFeeEtb,
      freeDeliveryThresholdEtb: db.settings.freeDeliveryThresholdEtb,
      telebirrAccountName: db.settings.telebirrAccountName,
      telebirrPhoneNumber: db.settings.telebirrPhoneNumber,
      cbeAccountName: db.settings.cbeAccountName,
      cbeAccountNumber: db.settings.cbeAccountNumber,
    });
  });

  app.get('/api/staff/commission', requireAuth, requireRole('ADMIN', 'MANAGER'), (_req, res) => {
    const db = loadDb();
    res.json({ commissionRatePercent: db.settings.commissionRatePercent });
  });

  // Upload serving routes (public product images vs strictly authorized payment receipts)
  app.get('/api/uploads/public/:filename', (req, res) => {
    const resolved = resolveSafeUploadPath('public', req.params.filename);
    if (!resolved) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    res.setHeader('Content-Type', resolved.mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved.filepath);
  });

  app.get('/api/uploads/receipts/:filename', requireAuth, (req: AuthedRequest, res: Response) => {
    const filename = req.params.filename;
    const db = loadDb();
    const order = db.orders.find((o) => o.receiptFilename === filename);
    if (!order) {
      res.status(404).json({ error: 'Receipt not found.' });
      return;
    }
    const isOwner = order.userId === req.authUser!.id;
    const canReview = hasPermission(req.authUser!, 'canViewOrders');
    if (!isOwner && !canReview) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const resolved = resolveSafeUploadPath('receipts', filename);
    if (!resolved) {
      res.status(404).json({ error: 'Receipt file unavailable.' });
      return;
    }
    res.setHeader('Content-Type', resolved.mime);
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(resolved.filepath);
  });

  // ---------------------------------------------------------------------------
  // Authentication & Staff Bootstrap Routes
  // ---------------------------------------------------------------------------
  app.get('/api/auth/staff-status', (_req, res) => {
    const db = loadDb();
    const envConfigured = hasEnvManagerOverride();
    const managerExists = hasStoredManager(db);
    res.json({
      needsInitialManagerSetup: !envConfigured && !managerExists,
      envOverrideActive: envConfigured,
    });
  });

  app.post('/api/auth/bootstrap-manager', (req, res) => {
    const db = loadDb();
    if (hasEnvManagerOverride() || hasStoredManager(db)) {
      res.status(403).json({ error: 'Manager account is already configured.' });
      return;
    }

    const parsed = registerSchema.safeParse({
      name: req.body?.name,
      email: req.body?.email,
      phone: req.body?.phone || '+251 911 000 000',
      password: req.body?.password,
    });
    if (!parsed.success) {
      handleValidationError(res, parsed.error);
      return;
    }

    const email = parsed.data.email.toLowerCase();
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const manager: UserRecord = {
      id: `usr-${crypto.randomUUID()}`,
      name: parsed.data.name,
      email,
      phone: parsed.data.phone,
      passwordHash: hashPassword(parsed.data.password),
      role: 'MANAGER',
      permissions: { ...FULL_PERMISSIONS },
      isActive: true,
      tokenVersion: 1,
      createdAt: now,
      updatedAt: now,
    };

    db.users.push(manager);
    saveDb(db);

    const token = signToken(manager);
    res.status(201).json({ token, user: toPublicUser(manager) });
  });

  app.post('/api/auth/register', (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error);
      return;
    }

    const db = loadDb();
    const email = parsed.data.email.toLowerCase();
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    // Always enforce USER role server-side regardless of request payload
    const user: UserRecord = {
      id: `usr-${crypto.randomUUID()}`,
      name: parsed.data.name,
      email,
      phone: parsed.data.phone,
      passwordHash: hashPassword(parsed.data.password),
      role: 'USER',
      permissions: { ...NO_PERMISSIONS },
      isActive: true,
      tokenVersion: 1,
      createdAt: now,
      updatedAt: now,
    };

    db.users.push(user);
    saveDb(db);

    const token = signToken(user);
    res.status(201).json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error);
      return;
    }

    const db = loadDb();
    const email = parsed.data.email.toLowerCase();
    const user = db.users.find((u) => u.email === email);

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (user.role !== 'USER') {
      res.status(403).json({ error: 'Please use the dedicated staff portal to sign in.' });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: 'This account has been deactivated.' });
      return;
    }

    const token = signToken(user);
    res.json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/staff-login', (req, res) => {
    const parsed = staffLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error);
      return;
    }

    const db = loadDb();
    const email = parsed.data.email.toLowerCase();
    const envPassword = getEnvManagerPassword();
    const envEmail = getEnvManagerEmail();

    // Environment-configured Manager password takes precedence over stored hash
    if (envPassword && timingSafeStringEqual(email, envEmail) && timingSafeStringEqual(parsed.data.password, envPassword)) {
      if (parsed.data.role === 'ADMIN') {
        res.status(403).json({ error: 'This account is restricted to the Manager portal.' });
        return;
      }
      const now = new Date().toISOString();
      let manager = db.users.find((u) => u.email === email);
      if (!manager) {
        manager = {
          id: `usr-${crypto.randomUUID()}`,
          name: 'Platform Manager',
          email,
          phone: '+251 911 204 890',
          passwordHash: hashPassword(envPassword),
          role: 'MANAGER',
          permissions: { ...FULL_PERMISSIONS },
          isActive: true,
          tokenVersion: 1,
          createdAt: now,
          updatedAt: now,
        };
        db.users.push(manager);
      } else {
        manager.role = 'MANAGER';
        manager.permissions = { ...FULL_PERMISSIONS };
        manager.isActive = true;
        manager.updatedAt = now;
      }
      saveDb(db);
      const token = signToken(manager);
      res.json({ token, user: toPublicUser(manager) });
      return;
    }

    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid staff credentials.' });
      return;
    }
    if (user.role !== 'ADMIN' && user.role !== 'MANAGER') {
      res.status(403).json({ error: 'This portal is restricted to authorized staff only.' });
      return;
    }
    if (parsed.data.role && user.role !== parsed.data.role) {
      res.status(403).json({
        error:
          parsed.data.role === 'MANAGER'
            ? 'This account is not authorized for the Manager portal.'
            : 'This account is not authorized for the Admin portal.',
      });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: 'This staff account has been suspended by the Manager.' });
      return;
    }

    const token = signToken(user);
    res.json({ token, user: toPublicUser(user) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json({ user: toPublicUser(req.authUser!) });
  });

  // ---------------------------------------------------------------------------
  // Product Catalog & Inventory Routes
  // ---------------------------------------------------------------------------
  app.get('/api/products', (req, res) => {
    const db = loadDb();
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const condition = typeof req.query.condition === 'string' ? req.query.condition.trim() : '';

    let items = db.products.slice();
    if (category && category !== 'All') {
      items = items.filter((p) => p.category.toLowerCase() === category.toLowerCase());
    }
    if (condition && CONDITIONS.includes(condition as ProductCondition)) {
      items = items.filter((p) => p.condition === condition);
    }
    if (search) {
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(search) ||
          p.brand.toLowerCase().includes(search) ||
          p.category.toLowerCase().includes(search) ||
          p.summary.toLowerCase().includes(search),
      );
    }

    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Public catalog omits internal basePriceEtb/commission breakdown unless authenticated staff
    res.json({
      products: items.map((p) => ({
        id: p.id,
        sku: p.sku,
        title: p.title,
        brand: p.brand,
        category: p.category,
        condition: p.condition,
        priceEtb: p.priceEtb,
        stock: p.stock,
        summary: p.summary,
        description: p.description,
        specs: p.specs,
        images: p.images,
        featured: p.featured,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
    });
  });

  app.get('/api/products/:id', (req, res) => {
    const db = loadDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({
      product: {
        id: product.id,
        sku: product.sku,
        title: product.title,
        brand: product.brand,
        category: product.category,
        condition: product.condition,
        priceEtb: product.priceEtb,
        stock: product.stock,
        summary: product.summary,
        description: product.description,
        specs: product.specs,
        images: product.images,
        featured: product.featured,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      },
    });
  });

  // Staff inventory view includes basePriceEtb & commission rate
  app.get('/api/staff/products', requireAuth, requireRole('ADMIN', 'MANAGER'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!hasPermission(user, 'canUploadProducts') && !hasPermission(user, 'canEditPrices')) {
      res.status(403).json({ error: 'You do not have inventory permissions.' });
      return;
    }
    const db = loadDb();
    const products = db.products
      .slice()
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    res.json({ products });
  });

  // Dedicated authenticated single-image upload for multi-angle product galleries
  app.post(
    '/api/staff/upload-image',
    requireAuth,
    requirePermission('canUploadProducts'),
    (req: AuthedRequest, res: Response) => {
      const parsed = singleImageUploadSchema.safeParse(req.body);
      if (!parsed.success) {
        handleValidationError(res, parsed.error);
        return;
      }
      try {
        const saved = saveBase64Image(parsed.data.imageDataUrl, 'public');
        res.status(201).json({ url: saved.url });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid image upload.' });
      }
    },
  );

  app.post(
    '/api/products',
    requireAuth,
    requirePermission('canUploadProducts'),
    (req: AuthedRequest, res: Response) => {
      const parsed = productCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        handleValidationError(res, parsed.error);
        return;
      }

      const db = loadDb();
      let resolvedImages: string[] = [];

      if (parsed.data.images && parsed.data.images.length > 0) {
        for (const rawUrl of parsed.data.images) {
          const sanitized = sanitizeImageUrl(rawUrl);
          if (!sanitized) {
            res.status(400).json({ error: 'All image URLs must be valid local assets or uploaded image paths.' });
            return;
          }
          resolvedImages.push(sanitized);
        }
      } else if (parsed.data.imageDataUrl) {
        try {
          const saved = saveBase64Image(parsed.data.imageDataUrl, 'public');
          resolvedImages = [saved.url];
        } catch (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid image upload.' });
          return;
        }
      } else if (parsed.data.imageUrl) {
        const sanitized = sanitizeImageUrl(parsed.data.imageUrl);
        if (!sanitized) {
          res.status(400).json({ error: 'Image URL must be a valid local asset or uploaded image path.' });
          return;
        }
        resolvedImages = [sanitized];
      }

      if (resolvedImages.length === 0) {
        resolvedImages = ['/src/assets/images/prod_laptop_pro_1798554830343.jpg'];
      }

      const now = new Date().toISOString();
      const commissionRate = db.settings.commissionRatePercent;
      const product: ProductRecord = {
        id: `prod-${crypto.randomUUID().slice(0, 8)}`,
        sku: generateSku(parsed.data.category),
        title: parsed.data.title,
        brand: parsed.data.brand,
        category: parsed.data.category,
        condition: parsed.data.condition,
        basePriceEtb: Math.round(parsed.data.basePriceEtb),
        commissionRatePercent: commissionRate,
        priceEtb: calculateCommissionedPrice(parsed.data.basePriceEtb, commissionRate),
        stock: parsed.data.stock,
        summary: parsed.data.summary,
        description: parsed.data.description,
        specs: parsed.data.specs,
        images: resolvedImages,
        featured: parsed.data.featured,
        sourceInquiryId: null,
        createdByUserId: req.authUser!.id,
        createdAt: now,
        updatedAt: now,
      };

      db.products.unshift(product);
      recordActivity(db, {
        category: 'INVENTORY',
        action: 'CREATE_PRODUCT',
        summary: `Added listing "${product.title}" (${product.sku}, stock ${product.stock})`,
        actorName: req.authUser!.name,
        actorRole: req.authUser!.role,
        amountEtb: product.priceEtb,
        referenceId: product.sku,
      });
      saveDb(db);
      res.status(201).json({ product });
    },
  );

  app.put('/api/products/:id', requireAuth, requireRole('ADMIN', 'MANAGER'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const canUpload = hasPermission(user, 'canUploadProducts');
    const canEditPrice = hasPermission(user, 'canEditPrices');

    if (!canUpload && !canEditPrice) {
      res.status(403).json({ error: 'Missing required product edit permission.' });
      return;
    }

    const parsed = productUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error);
      return;
    }

    const data = parsed.data;
    // Field-level authorization: Admin with ONLY canEditPrices cannot modify non-price fields
    const nonPriceKeys = Object.keys(data).filter((k) => k !== 'basePriceEtb' && data[k as keyof typeof data] !== undefined);
    if (!canUpload && nonPriceKeys.length > 0) {
      res.status(403).json({
        error: 'Your account only has permission to edit product prices.',
      });
      return;
    }

    const db = loadDb();
    const product = db.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    if (canUpload) {
      if (data.title !== undefined) product.title = data.title;
      if (data.brand !== undefined) product.brand = data.brand;
      if (data.category !== undefined) product.category = data.category;
      if (data.condition !== undefined) product.condition = data.condition;
      if (data.stock !== undefined) product.stock = data.stock;
      if (data.summary !== undefined) product.summary = data.summary;
      if (data.description !== undefined) product.description = data.description;
      if (data.specs !== undefined) product.specs = data.specs;
      if (data.featured !== undefined) product.featured = data.featured;

      if (data.images && data.images.length > 0) {
        const sanitizedList: string[] = [];
        for (const rawUrl of data.images) {
          const sanitized = sanitizeImageUrl(rawUrl);
          if (!sanitized) {
            res.status(400).json({ error: 'Invalid image path in gallery.' });
            return;
          }
          sanitizedList.push(sanitized);
        }
        product.images = sanitizedList;
      } else if (data.imageDataUrl) {
        try {
          const saved = saveBase64Image(data.imageDataUrl, 'public');
          product.images = [saved.url];
        } catch (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid image upload.' });
          return;
        }
      } else if (data.imageUrl) {
        const sanitized = sanitizeImageUrl(data.imageUrl);
        if (!sanitized) {
          res.status(400).json({ error: 'Invalid image path.' });
          return;
        }
        product.images = [sanitized];
      }
    }

    if (data.basePriceEtb !== undefined && (canEditPrice || user.role === 'MANAGER' || canUpload)) {
      product.basePriceEtb = Math.round(data.basePriceEtb);
      product.commissionRatePercent = db.settings.commissionRatePercent;
      product.priceEtb = calculateCommissionedPrice(product.basePriceEtb, product.commissionRatePercent);
    }

    product.updatedAt = new Date().toISOString();
    recordActivity(db, {
      category: 'INVENTORY',
      action: product.stock === 0 ? 'MARK_SOLD_OR_UPDATED' : 'UPDATE_PRODUCT',
      summary: `Updated "${product.title}" (${product.sku}, stock ${product.stock})`,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      amountEtb: product.priceEtb,
      referenceId: product.sku,
    });
    saveDb(db);
    res.json({ product });
  });

  app.post(
    '/api/products/bulk-mark-sold',
    requireAuth,
    requireRole('MANAGER'),
    (req: AuthedRequest, res: Response) => {
      const parsed = bulkIdsSchema.safeParse(req.body);
      if (!parsed.success) {
        handleValidationError(res, parsed.error);
        return;
      }

      const idSet = new Set(parsed.data.ids);
      const db = loadDb();
      const now = new Date().toISOString();
      const updatedTitles: string[] = [];

      for (const product of db.products) {
        if (idSet.has(product.id) && product.stock > 0) {
          product.stock = 0;
          product.updatedAt = now;
          updatedTitles.push(product.title);
        }
      }

      if (updatedTitles.length > 0) {
        recordActivity(db, {
          category: 'INVENTORY',
          action: 'BULK_MARK_SOLD',
          summary: `Marked ${updatedTitles.length} item(s) as sold out: ${updatedTitles.slice(0, 5).join(', ')}${updatedTitles.length > 5 ? '...' : ''}`,
          actorName: req.authUser!.name,
          actorRole: req.authUser!.role,
        });
        saveDb(db);
      }

      res.json({ updatedCount: updatedTitles.length });
    },
  );

  app.post(
    '/api/products/bulk-delete',
    requireAuth,
    requireRole('MANAGER'),
    (req: AuthedRequest, res: Response) => {
      const parsed = bulkIdsSchema.safeParse(req.body);
      if (!parsed.success) {
        handleValidationError(res, parsed.error);
        return;
      }

      const idSet = new Set(parsed.data.ids);
      const db = loadDb();
      const removed = db.products.filter((p) => idSet.has(p.id));
      if (removed.length === 0) {
        res.status(404).json({ error: 'No matching products found to delete.' });
        return;
      }

      db.products = db.products.filter((p) => !idSet.has(p.id));
      recordActivity(db, {
        category: 'INVENTORY',
        action: 'BULK_DELETE_PRODUCTS',
        summary: `Deleted ${removed.length} product(s): ${removed
          .slice(0, 5)
          .map((p) => p.title)
          .join(', ')}${removed.length > 5 ? '...' : ''}`,
        actorName: req.authUser!.name,
        actorRole: req.authUser!.role,
        amountEtb: removed.reduce((sum, p) => sum + p.priceEtb, 0),
      });
      saveDb(db);

      res.json({ deletedCount: removed.length });
    },
  );

  app.delete(
    '/api/products/:id',
    requireAuth,
    requirePermission('canUploadProducts'),
    (req: AuthedRequest, res: Response) => {
      const db = loadDb();
      const idx = db.products.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      const [removed] = db.products.splice(idx, 1);
      recordActivity(db, {
        category: 'INVENTORY',
        action: 'DELETE_PRODUCT',
        summary: `Deleted listing "${removed.title}" (${removed.sku})`,
        actorName: req.authUser!.name,
        actorRole: req.authUser!.role,
        amountEtb: removed.priceEtb,
        referenceId: removed.sku,
      });
      saveDb(db);
      res.json({ deleted: true });
    },
  );

  // ---------------------------------------------------------------------------
  // Orders & Telebirr / CBE Payment Verification Routes
  // ---------------------------------------------------------------------------
  app.post('/api/orders', requireAuth, (req: AuthedRequest, res: Response) => {
    const parsed = orderCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error);
      return;
    }

    const db = loadDb();
    const orderItems: OrderItem[] = [];
    let subtotalEtb = 0;
    let commissionTotalEtb = 0;

    // Validate stock and recompute prices strictly on the server
    for (const reqItem of parsed.data.items) {
      const product = db.products.find((p) => p.id === reqItem.productId);
      if (!product) {
        res.status(404).json({ error: 'One or more products are no longer available.' });
        return;
      }
      if (product.stock < reqItem.quantity) {
        res.status(409).json({
          error: `Insufficient stock for ${product.title} (${product.stock} available).`,
        });
        return;
      }
      const lineTotal = product.priceEtb * reqItem.quantity;
      const lineBase = product.basePriceEtb * reqItem.quantity;
      const lineCommission = Math.max(0, lineTotal - lineBase);

      orderItems.push({
        productId: product.id,
        title: product.title,
        unitPriceEtb: product.priceEtb,
        basePriceEtb: product.basePriceEtb,
        commissionEtb: lineCommission,
        quantity: reqItem.quantity,
        lineTotalEtb: lineTotal,
        image: product.images[0] || '',
      });
      subtotalEtb += lineTotal;
      commissionTotalEtb += lineCommission;
    }

    // Save private payment receipt image
    let receiptFilename: string;
    try {
      const saved = saveBase64Image(parsed.data.receiptDataUrl, 'receipts');
      receiptFilename = saved.filename;
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid receipt image.' });
      return;
    }

    // Deduct stock now that order and receipt validated
    for (const item of orderItems) {
      const product = db.products.find((p) => p.id === item.productId);
      if (product) {
        product.stock = Math.max(0, product.stock - item.quantity);
        product.updatedAt = new Date().toISOString();
      }
    }

    const deliveryFeeEtb =
      subtotalEtb >= db.settings.freeDeliveryThresholdEtb ? 0 : db.settings.deliveryFeeEtb;
    const totalEtb = subtotalEtb + deliveryFeeEtb;
    const now = new Date().toISOString();

    const order: OrderRecord = {
      id: `ord-${crypto.randomUUID().slice(0, 8)}`,
      orderNumber: `AV-${new Date().getFullYear()}-${String(db.orders.length + 1001)}`,
      userId: req.authUser!.id,
      customerName: parsed.data.customerName,
      customerEmail: req.authUser!.email,
      customerPhone: parsed.data.customerPhone,
      shippingAddress: parsed.data.shippingAddress,
      city: parsed.data.city,
      items: orderItems,
      subtotalEtb,
      commissionTotalEtb,
      deliveryFeeEtb,
      totalEtb,
      paymentMethod: parsed.data.paymentMethod,
      transactionRef: parsed.data.transactionRef,
      receiptFilename,
      status: 'PENDING_VERIFICATION',
      reviewNote: '',
      reviewedByUserId: null,
      reviewedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    db.orders.unshift(order);
    recordActivity(db, {
      category: 'ORDER',
      action: 'ORDER_PLACED',
      summary: `Order ${order.orderNumber} placed by ${order.customerName} (${order.paymentMethod}, ${order.items.length} item(s))`,
      actorName: order.customerName,
      actorRole: req.authUser!.role,
      amountEtb: order.totalEtb,
      referenceId: order.orderNumber,
    });
    saveDb(db);

    res.status(201).json({ order });
  });

  app.get('/api/orders/mine', requireAuth, (req: AuthedRequest, res: Response) => {
    const db = loadDb();
    const myOrders = db.orders
      .filter((o) => o.userId === req.authUser!.id)
      .map((o) => ({
        ...o,
        // Hide internal commission margin breakdown from customer orders
        commissionTotalEtb: undefined,
        items: o.items.map((it) => ({
          productId: it.productId,
          title: it.title,
          unitPriceEtb: it.unitPriceEtb,
          quantity: it.quantity,
          lineTotalEtb: it.lineTotalEtb,
          image: it.image,
        })),
      }));
    res.json({ orders: myOrders });
  });

  app.get('/api/orders', requireAuth, requirePermission('canViewOrders'), (_req: AuthedRequest, res: Response) => {
    const db = loadDb();
    res.json({ orders: db.orders });
  });

  app.patch(
    '/api/orders/:id/status',
    requireAuth,
    requirePermission('canViewOrders'),
    (req: AuthedRequest, res: Response) => {
      const parsed = orderStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        handleValidationError(res, parsed.error);
        return;
      }
      if (!ORDER_STATUSES.includes(parsed.data.status)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }

      const db = loadDb();
      const order = db.orders.find((o) => o.id === req.params.id);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const previousStatus = order.status;
      const nextStatus = parsed.data.status;

      // Restore inventory if moving into rejected/cancelled from an active state
      const wasRestocked = previousStatus === 'PAYMENT_REJECTED' || previousStatus === 'CANCELLED';
      const shouldRestock = nextStatus === 'PAYMENT_REJECTED' || nextStatus === 'CANCELLED';
      if (!wasRestocked && shouldRestock) {
        for (const item of order.items) {
          const prod = db.products.find((p) => p.id === item.productId);
          if (prod) prod.stock += item.quantity;
        }
      } else if (wasRestocked && !shouldRestock) {
        for (const item of order.items) {
          const prod = db.products.find((p) => p.id === item.productId);
          if (prod) prod.stock = Math.max(0, prod.stock - item.quantity);
        }
      }

      order.status = nextStatus;
      order.reviewNote = parsed.data.reviewNote;
      order.reviewedByUserId = req.authUser!.id;
      order.reviewedAt = new Date().toISOString();
      order.updatedAt = order.reviewedAt;

      recordActivity(db, {
        category: 'ORDER',
        action: `ORDER_${nextStatus}`,
        summary: `Order ${order.orderNumber} changed from ${previousStatus} to ${nextStatus}${parsed.data.reviewNote ? ` (${parsed.data.reviewNote})` : ''}`,
        actorName: req.authUser!.name,
        actorRole: req.authUser!.role,
        amountEtb: order.totalEtb,
        referenceId: order.orderNumber,
      });

      saveDb(db);
      res.json({ order });
    },
  );

  app.post(
    '/api/orders/bulk-delete',
    requireAuth,
    requireRole('MANAGER'),
    (req: AuthedRequest, res: Response) => {
      const parsed = bulkIdsSchema.safeParse(req.body);
      if (!parsed.success) {
        handleValidationError(res, parsed.error);
        return;
      }

      const idSet = new Set(parsed.data.ids);
      const db = loadDb();
      const removed = db.orders.filter((o) => idSet.has(o.id));
      if (removed.length === 0) {
        res.status(404).json({ error: 'No matching orders found to delete.' });
        return;
      }

      for (const order of removed) {
        safeDeleteReceipt(order.receiptFilename);
      }

      db.orders = db.orders.filter((o) => !idSet.has(o.id));
      recordActivity(db, {
        category: 'ORDER',
        action: 'BULK_DELETE_ORDERS',
        summary: `Deleted ${removed.length} order(s): ${removed
          .slice(0, 5)
          .map((o) => o.orderNumber)
          .join(', ')}${removed.length > 5 ? '...' : ''}`,
        actorName: req.authUser!.name,
        actorRole: req.authUser!.role,
        amountEtb: removed.reduce((sum, o) => sum + o.totalEtb, 0),
      });
      saveDb(db);

      res.json({ deletedCount: removed.length });
    },
  );

  app.delete(
    '/api/orders/:id',
    requireAuth,
    requireRole('MANAGER'),
    (req: AuthedRequest, res: Response) => {
      const db = loadDb();
      const idx = db.orders.findIndex((o) => o.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      const [removed] = db.orders.splice(idx, 1);
      safeDeleteReceipt(removed.receiptFilename);
      recordActivity(db, {
        category: 'ORDER',
        action: 'DELETE_ORDER',
        summary: `Deleted order ${removed.orderNumber} (${removed.customerName}, ${removed.status})`,
        actorName: req.authUser!.name,
        actorRole: req.authUser!.role,
        amountEtb: removed.totalEtb,
        referenceId: removed.orderNumber,
      });
      saveDb(db);
      res.json({ deleted: true });
    },
  );

  // ---------------------------------------------------------------------------
  // Selling Flow -> Manager's Inbox Routes
  // ---------------------------------------------------------------------------
  app.post('/api/inbox', optionalAuth, (req: AuthedRequest, res: Response) => {
    const parsed = inboxCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error);
      return;
    }

    const savedPhotos: string[] = [];
    for (const dataUrl of parsed.data.photoDataUrls) {
      if (!dataUrl) continue;
      try {
        const saved = saveBase64Image(dataUrl, 'public');
        savedPhotos.push(saved.url);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid photo upload.' });
        return;
      }
    }

    const db = loadDb();
    const now = new Date().toISOString();
    const inquiry: InboxMessageRecord = {
      id: `inq-${crypto.randomUUID().slice(0, 8)}`,
      referenceCode: `SL-${new Date().getFullYear()}-${String(db.inboxMessages.length + 101)}`,
      userId: req.authUser?.id || null,
      sellerName: parsed.data.sellerName,
      sellerEmail: parsed.data.sellerEmail.toLowerCase(),
      sellerPhone: parsed.data.sellerPhone,
      deviceTitle: parsed.data.deviceTitle,
      brand: parsed.data.brand,
      category: parsed.data.category,
      condition: parsed.data.condition,
      expectedPriceEtb: Math.round(parsed.data.expectedPriceEtb),
      description: parsed.data.description,
      specs: parsed.data.specs,
      photos: savedPhotos,
      status: 'NEW',
      replies: [],
      convertedProductId: null,
      createdAt: now,
      updatedAt: now,
    };

    db.inboxMessages.unshift(inquiry);
    recordActivity(db, {
      category: 'INBOX',
      action: 'INQUIRY_SUBMITTED',
      summary: `Seller inquiry ${inquiry.referenceCode} for "${inquiry.deviceTitle}"`,
      actorName: inquiry.sellerName,
      actorRole: req.authUser?.role || 'GUEST',
      amountEtb: inquiry.expectedPriceEtb,
      referenceId: inquiry.referenceCode,
    });
    saveDb(db);

    res.status(201).json({
      referenceCode: inquiry.referenceCode,
      inquiryId: inquiry.id,
      status: inquiry.status,
    });
  });

  app.get('/api/inbox/mine', requireAuth, (req: AuthedRequest, res: Response) => {
    const db = loadDb();
    const mine = db.inboxMessages.filter(
      (m) => m.userId === req.authUser!.id || m.sellerEmail === req.authUser!.email,
    );
    res.json({ messages: mine });
  });

  app.get('/api/inbox', requireAuth, requirePermission('canReplyInbox'), (_req: AuthedRequest, res: Response) => {
    const db = loadDb();
    res.json({ messages: db.inboxMessages });
  });

  app.post(
    '/api/inbox/:id/reply',
    requireAuth,
    requirePermission('canReplyInbox'),
    (req: AuthedRequest, res: Response) => {
      const parsed = inboxReplySchema.safeParse(req.body);
      if (!parsed.success) {
        handleValidationError(res, parsed.error);
        return;
      }

      const db = loadDb();
      const inquiry = db.inboxMessages.find((m) => m.id === req.params.id);
      if (!inquiry) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }

      const now = new Date().toISOString();
      inquiry.replies.push({
        id: `rep-${crypto.randomUUID().slice(0, 8)}`,
        senderUserId: req.authUser!.id,
        senderName: req.authUser!.name,
        senderRole: req.authUser!.role,
        message: parsed.data.message,
        offerPriceEtb: parsed.data.offerPriceEtb ?? null,
        createdAt: now,
      });

      if (parsed.data.status) {
        inquiry.status = parsed.data.status;
      } else if (parsed.data.offerPriceEtb) {
        inquiry.status = 'OFFER_SENT';
      } else if (inquiry.status === 'NEW') {
        inquiry.status = 'REVIEWING';
      }

      inquiry.updatedAt = now;
      recordActivity(db, {
        category: 'INBOX',
        action: 'INQUIRY_REPLIED',
        summary: `Replied to ${inquiry.referenceCode} (${inquiry.status})`,
        actorName: req.authUser!.name,
        actorRole: req.authUser!.role,
        amountEtb: parsed.data.offerPriceEtb ?? null,
        referenceId: inquiry.referenceCode,
      });
      saveDb(db);
      res.json({ message: inquiry });
    },
  );

  // Manager can convert an accepted seller inquiry directly into a marketplace listing
  app.post(
    '/api/inbox/:id/convert-to-product',
    requireAuth,
    requireRole('MANAGER'),
    (req: AuthedRequest, res: Response) => {
      const db = loadDb();
      const inquiry = db.inboxMessages.find((m) => m.id === req.params.id);
      if (!inquiry) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }
      if (inquiry.convertedProductId) {
        res.status(409).json({ error: 'This inquiry has already been listed as a product.' });
        return;
      }

      const basePrice =
        typeof req.body?.agreedBasePriceEtb === 'number' && req.body.agreedBasePriceEtb > 0
          ? Math.round(req.body.agreedBasePriceEtb)
          : inquiry.expectedPriceEtb;
      const now = new Date().toISOString();
      const commissionRate = db.settings.commissionRatePercent;
      const product: ProductRecord = {
        id: `prod-${crypto.randomUUID().slice(0, 8)}`,
        sku: generateSku(inquiry.category),
        title: inquiry.deviceTitle,
        brand: inquiry.brand,
        category: inquiry.category,
        condition: inquiry.condition,
        basePriceEtb: basePrice,
        commissionRatePercent: commissionRate,
        priceEtb: calculateCommissionedPrice(basePrice, commissionRate),
        stock: 1,
        summary: `${inquiry.condition} · ${inquiry.brand} · Inspected seller trade-in`,
        description: inquiry.description,
        specs: inquiry.specs
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean)
          .slice(0, 8)
          .map((item, idx) => ({ label: `Specification ${idx + 1}`, value: item })),
        images:
          inquiry.photos.length > 0
            ? inquiry.photos.slice(0, 8)
            : ['/src/assets/images/prod_laptop_pro_1798554830343.jpg'],
        featured: true,
        sourceInquiryId: inquiry.id,
        createdByUserId: req.authUser!.id,
        createdAt: now,
        updatedAt: now,
      };

      inquiry.status = 'ACCEPTED';
      inquiry.convertedProductId = product.id;
      inquiry.updatedAt = now;

      db.products.unshift(product);
      recordActivity(db, {
        category: 'INVENTORY',
        action: 'INQUIRY_CONVERTED',
        summary: `Converted ${inquiry.referenceCode} to listing "${product.title}" (${product.sku})`,
        actorName: req.authUser!.name,
        actorRole: req.authUser!.role,
        amountEtb: product.priceEtb,
        referenceId: product.sku,
      });
      saveDb(db);
      res.status(201).json({ product, inquiry });
    },
  );

  // ---------------------------------------------------------------------------
  // Manager (Super Admin) Exclusive Management Routes
  // ---------------------------------------------------------------------------
  app.get('/api/manager/analytics', requireAuth, requireRole('MANAGER'), (_req: AuthedRequest, res: Response) => {
    const db = loadDb();
    const verifiedOrders = db.orders.filter(
      (o) => o.status === 'PAYMENT_VERIFIED' || o.status === 'SHIPPED' || o.status === 'DELIVERED',
    );
    const grossRevenueEtb = verifiedOrders.reduce((sum, o) => sum + o.subtotalEtb, 0);
    const commissionEarnedEtb = verifiedOrders.reduce((sum, o) => sum + o.commissionTotalEtb, 0);
    const pendingVerificationCount = db.orders.filter((o) => o.status === 'PENDING_VERIFICATION').length;
    const newInquiryCount = db.inboxMessages.filter((m) => m.status === 'NEW').length;
    const activeAdminsCount = db.users.filter((u) => u.role === 'ADMIN' && u.isActive).length;
    const registeredUsersCount = db.users.filter((u) => u.role === 'USER').length;
    const inventoryValueEtb = db.products.reduce((sum, p) => sum + p.priceEtb * p.stock, 0);
    const telebirrOrders = db.orders.filter((o) => o.paymentMethod === 'TELEBIRR').length;
    const cbeOrders = db.orders.filter((o) => o.paymentMethod === 'CBE').length;

    res.json({
      grossRevenueEtb,
      commissionEarnedEtb,
      totalOrders: db.orders.length,
      pendingVerificationCount,
      newInquiryCount,
      activeAdminsCount,
      registeredUsersCount,
      totalProducts: db.products.length,
      inventoryValueEtb,
      commissionRatePercent: db.settings.commissionRatePercent,
      paymentBreakdown: {
        telebirr: telebirrOrders,
        cbe: cbeOrders,
      },
    });
  });

  app.get('/api/manager/admins', requireAuth, requireRole('MANAGER'), (_req: AuthedRequest, res: Response) => {
    const db = loadDb();
    const admins = db.users
      .filter((u) => u.role === 'ADMIN')
      .map(toPublicUser)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ admins });
  });

  app.post('/api/manager/admins', requireAuth, requireRole('MANAGER'), (req: AuthedRequest, res: Response) => {
    const parsed = adminCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error);
      return;
    }

    const db = loadDb();
    const email = parsed.data.email.toLowerCase();
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const admin: UserRecord = {
      id: `adm-${crypto.randomUUID().slice(0, 8)}`,
      name: parsed.data.name,
      email,
      phone: parsed.data.phone,
      passwordHash: hashPassword(parsed.data.password),
      role: 'ADMIN',
      permissions: { ...parsed.data.permissions },
      isActive: true,
      tokenVersion: 1,
      createdAt: now,
      updatedAt: now,
    };

    db.users.push(admin);
    recordActivity(db, {
      category: 'ADMIN',
      action: 'CREATE_ADMIN',
      summary: `Created Admin account "${admin.name}" (${admin.email})`,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      referenceId: admin.email,
    });
    saveDb(db);
    res.status(201).json({ admin: toPublicUser(admin) });
  });

  app.patch('/api/manager/admins/:id', requireAuth, requireRole('MANAGER'), (req: AuthedRequest, res: Response) => {
    const parsed = adminUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error);
      return;
    }

    const db = loadDb();
    const admin = db.users.find((u) => u.id === req.params.id && u.role === 'ADMIN');
    if (!admin) {
      res.status(404).json({ error: 'Admin account not found.' });
      return;
    }

    if (parsed.data.name !== undefined) admin.name = parsed.data.name;
    if (parsed.data.phone !== undefined) admin.phone = parsed.data.phone;
    if (parsed.data.permissions !== undefined) {
      admin.permissions = { ...parsed.data.permissions };
    }
    if (parsed.data.isActive !== undefined) {
      admin.isActive = parsed.data.isActive;
      if (!parsed.data.isActive) {
        admin.tokenVersion += 1;
      }
    }
    if (parsed.data.newPassword) {
      admin.passwordHash = hashPassword(parsed.data.newPassword);
      admin.tokenVersion += 1;
    }

    admin.updatedAt = new Date().toISOString();
    recordActivity(db, {
      category: 'ADMIN',
      action: 'UPDATE_ADMIN',
      summary: `Updated Admin account "${admin.name}" (${admin.isActive ? 'Active' : 'Suspended'})`,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      referenceId: admin.email,
    });
    saveDb(db);
    res.json({ admin: toPublicUser(admin) });
  });

  app.delete('/api/manager/admins/:id', requireAuth, requireRole('MANAGER'), (req: AuthedRequest, res: Response) => {
    const db = loadDb();
    const idx = db.users.findIndex((u) => u.id === req.params.id && u.role === 'ADMIN');
    if (idx === -1) {
      res.status(404).json({ error: 'Admin account not found.' });
      return;
    }
    const [removed] = db.users.splice(idx, 1);
    recordActivity(db, {
      category: 'ADMIN',
      action: 'DELETE_ADMIN',
      summary: `Deleted Admin account "${removed.name}" (${removed.email})`,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      referenceId: removed.email,
    });
    saveDb(db);
    res.json({ deleted: true });
  });

  app.get('/api/manager/settings', requireAuth, requireRole('MANAGER'), (_req: AuthedRequest, res: Response) => {
    const db = loadDb();
    res.json({ settings: db.settings });
  });

  app.patch('/api/manager/settings', requireAuth, requireRole('MANAGER'), (req: AuthedRequest, res: Response) => {
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) {
      handleValidationError(res, parsed.error);
      return;
    }

    const db = loadDb();
    const now = new Date().toISOString();
    db.settings = {
      commissionRatePercent: parsed.data.commissionRatePercent,
      deliveryFeeEtb: Math.round(parsed.data.deliveryFeeEtb),
      freeDeliveryThresholdEtb: Math.round(parsed.data.freeDeliveryThresholdEtb),
      telebirrAccountName: parsed.data.telebirrAccountName,
      telebirrPhoneNumber: parsed.data.telebirrPhoneNumber,
      cbeAccountName: parsed.data.cbeAccountName,
      cbeAccountNumber: parsed.data.cbeAccountNumber,
      updatedAt: now,
    };

    if (parsed.data.repriceExistingProducts) {
      for (const product of db.products) {
        product.commissionRatePercent = db.settings.commissionRatePercent;
        product.priceEtb = calculateCommissionedPrice(product.basePriceEtb, product.commissionRatePercent);
        product.updatedAt = now;
      }
    }

    recordActivity(db, {
      category: 'SETTINGS',
      action: 'UPDATE_SETTINGS',
      summary: `Updated commission to ${db.settings.commissionRatePercent}%${parsed.data.repriceExistingProducts ? ' (repriced catalog)' : ''}`,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
    });
    saveDb(db);
    res.json({ settings: db.settings });
  });

  // Daily Activities view & CSV Download (Manager only)
  app.get('/api/manager/activities', requireAuth, requireRole('MANAGER'), (req: AuthedRequest, res: Response) => {
    const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const dateStr = rawDate || new Date().toISOString().slice(0, 10);
    const parsedDate = dateQuerySchema.safeParse(dateStr);
    if (!parsedDate.success) {
      handleValidationError(res, parsedDate.error);
      return;
    }
    const db = loadDb();
    const payload = buildDailyActivitiesPayload(db, parsedDate.data);
    res.json({
      summary: payload.summary,
      activities: payload.activities,
    });
  });

  app.get('/api/manager/activities/export', requireAuth, requireRole('MANAGER'), (req: AuthedRequest, res: Response) => {
    const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const dateStr = rawDate || new Date().toISOString().slice(0, 10);
    const parsedDate = dateQuerySchema.safeParse(dateStr);
    if (!parsedDate.success) {
      handleValidationError(res, parsedDate.error);
      return;
    }

    const db = loadDb();
    const { summary, activities } = buildDailyActivitiesPayload(db, parsedDate.data);

    const lines: string[] = [
      ['Report Date', summary.date].map(csvCell).join(','),
      ['Total Activities', summary.totalActivities].map(csvCell).join(','),
      ['Orders Placed', summary.ordersPlaced].map(csvCell).join(','),
      ['Verified Orders', summary.verifiedOrdersCount].map(csvCell).join(','),
      ['Verified Sales (ETB)', summary.verifiedSalesEtb].map(csvCell).join(','),
      ['Commission Earned (ETB)', summary.commissionEarnedEtb].map(csvCell).join(','),
      ['Items Sold Out / Deleted Actions', summary.itemsMarkedSoldOrDeleted].map(csvCell).join(','),
      ['Seller Inquiries Received', summary.inquiriesReceived].map(csvCell).join(','),
      '',
      ['Timestamp (UTC)', 'Category', 'Action', 'Summary', 'Actor', 'Role', 'Reference', 'Amount (ETB)']
        .map(csvCell)
        .join(','),
      ...activities.map((a) =>
        [
          a.createdAt,
          a.category,
          a.action,
          a.summary,
          a.actorName,
          a.actorRole,
          a.referenceId || '',
          a.amountEtb ?? '',
        ]
          .map(csvCell)
          .join(','),
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="addisvolt-daily-activity-${parsedDate.data}.csv"`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(`\uFEFF${lines.join('\r\n')}`);
  });

  // Unknown API routes return clean 404 JSON
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Safe global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[server error]', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  });

  // Mount Vite middleware in dev, static assets in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Electronics Seller And buyer server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
