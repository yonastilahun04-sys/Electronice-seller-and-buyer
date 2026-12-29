import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { StaffShell, type StaffNavItem } from '../components/staff/StaffShell';
import { InventoryPanel } from '../components/staff/InventoryPanel';
import { OrdersPanel } from '../components/staff/OrdersPanel';
import { InboxPanel } from '../components/staff/InboxPanel';
import { ActivitiesPanel } from '../components/staff/ActivitiesPanel';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch, formatEtb } from '../lib/api';
import type { AdminPermissions, ManagerAnalytics, PublicSettings, User } from '../types';

const PERMISSION_LABELS: Array<{ key: keyof AdminPermissions; label: string; desc: string }> = [
  { key: 'canUploadProducts', label: 'Can Upload Products', desc: 'Create, edit, and delete product listings' },
  { key: 'canEditPrices', label: 'Can Edit Prices', desc: 'Update base ETB pricing on existing items' },
  { key: 'canViewOrders', label: 'Can View Orders', desc: 'Inspect Telebirr/CBE receipts and verify payments' },
  { key: 'canReplyInbox', label: 'Can Reply to Inbox', desc: 'Respond to customer device sale inquiries' },
];

export function ManagerDashboard() {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('overview');
  const [analytics, setAnalytics] = useState<ManagerAnalytics | null>(null);
  const [admins, setAdmins] = useState<User[]>([]);
  const [settings, setSettings] = useState<PublicSettings>({
    commissionRatePercent: 8.5,
    deliveryFeeEtb: 350,
    freeDeliveryThresholdEtb: 75000,
    telebirrAccountName: 'Electronics Seller And buyer',
    telebirrPhoneNumber: '+251 911 204 890',
    cbeAccountName: 'Electronics Seller And buyer',
    cbeAccountNumber: '1000482917364',
  });
  const [repriceExisting, setRepriceExisting] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  // Create Admin modal state
  const [showCreateAdmin, setShowCreateAdmin] = useState(false);
  const [admName, setAdmName] = useState('');
  const [admEmail, setAdmEmail] = useState('');
  const [admPhone, setAdmPhone] = useState('+251 911 000 000');
  const [admPassword, setAdmPassword] = useState('');
  const [admPerms, setAdmPerms] = useState<AdminPermissions>({
    canUploadProducts: true,
    canEditPrices: false,
    canViewOrders: true,
    canReplyInbox: false,
  });
  const [admError, setAdmError] = useState<string | null>(null);
  const [admSaving, setAdmSaving] = useState(false);

  const loadAnalytics = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<ManagerAnalytics>('/api/manager/analytics', { token });
      setAnalytics(data);
    } catch {
      // Ignore transient errors
    }
  }, [token]);

  const loadAdmins = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiFetch<{ admins: User[] }>('/api/manager/admins', { token });
      setAdmins(res.admins);
    } catch {
      // Ignore
    }
  }, [token]);

  const loadSettings = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiFetch<{ settings: PublicSettings }>('/api/manager/settings', { token });
      setSettings(res.settings);
    } catch {
      // Ignore
    }
  }, [token]);

  useEffect(() => {
    loadAnalytics();
    loadAdmins();
    loadSettings();
  }, [loadAnalytics, loadAdmins, loadSettings]);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setAdmSaving(true);
    setAdmError(null);
    try {
      await apiFetch('/api/manager/admins', {
        method: 'POST',
        token,
        body: JSON.stringify({
          name: admName,
          email: admEmail,
          phone: admPhone,
          password: admPassword,
          permissions: admPerms,
        }),
      });
      setShowCreateAdmin(false);
      setAdmName('');
      setAdmEmail('');
      setAdmPassword('');
      await Promise.all([loadAdmins(), loadAnalytics()]);
    } catch (err) {
      setAdmError(err instanceof Error ? err.message : 'Unable to create admin account.');
    } finally {
      setAdmSaving(false);
    }
  };

  const togglePermission = async (admin: User, key: keyof AdminPermissions) => {
    if (!token) return;
    const updated: AdminPermissions = {
      ...admin.permissions,
      [key]: !admin.permissions[key],
    };
    try {
      const res = await apiFetch<{ admin: User }>(`/api/manager/admins/${admin.id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ permissions: updated }),
      });
      setAdmins((prev) => prev.map((a) => (a.id === admin.id ? res.admin : a)));
    } catch (err) {
      setAdmError(err instanceof Error ? err.message : 'Failed to update permissions.');
    }
  };

  const toggleAdminActive = async (admin: User) => {
    if (!token) return;
    try {
      const res = await apiFetch<{ admin: User }>(`/api/manager/admins/${admin.id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ isActive: !admin.isActive }),
      });
      setAdmins((prev) => prev.map((a) => (a.id === admin.id ? res.admin : a)));
      loadAnalytics();
    } catch (err) {
      setAdmError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const deleteAdmin = async (admin: User) => {
    if (!token) return;
    try {
      await apiFetch(`/api/manager/admins/${admin.id}`, { method: 'DELETE', token });
      await Promise.all([loadAdmins(), loadAnalytics()]);
    } catch (err) {
      setAdmError(err instanceof Error ? err.message : 'Failed to delete admin.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      const res = await apiFetch<{ settings: PublicSettings }>('/api/manager/settings', {
        method: 'PATCH',
        token,
        body: JSON.stringify({
          ...settings,
          repriceExistingProducts: repriceExisting,
        }),
      });
      setSettings(res.settings);
      setRepriceExisting(false);
      setSettingsMsg(
        repriceExisting
          ? 'Settings saved and all existing catalog prices recalculated.'
          : 'Platform commission and payment settings saved.',
      );
      loadAnalytics();
    } catch (err) {
      setSettingsMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const navItems: StaffNavItem[] = [
    { id: 'overview', label: t('staff.tabOverview') },
    { id: 'inventory', label: t('staff.tabInventory') },
    {
      id: 'orders',
      label: t('staff.tabOrders'),
      count: analytics?.pendingVerificationCount || 0,
    },
    { id: 'inbox', label: t('staff.tabInbox'), count: analytics?.newInquiryCount || 0 },
    { id: 'admins', label: t('staff.tabAdmins') },
    { id: 'activities', label: t('staff.tabActivities') },
    { id: 'settings', label: t('staff.tabSettings') },
  ];

  return (
    <StaffShell
      title={t('staff.managerConsole')}
      roleLabel={t('staff.superAdmin')}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
              {t('mgr.overviewTitle')}
            </h1>
            <p className="text-sm text-[#475569] mt-1">{t('mgr.overviewDesc')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <p className="text-xs text-[#475569]">{t('mgr.verifiedSales')}</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                {formatEtb(analytics?.grossRevenueEtb ?? 0)}
              </p>
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <p className="text-xs text-[#475569]">{t('mgr.commissionEarned')}</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0A4D3C]">
                {formatEtb(analytics?.commissionEarnedEtb ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                {t('mgr.rateLabel', {
                  rate: analytics?.commissionRatePercent ?? settings.commissionRatePercent ?? 8.5,
                })}
              </p>
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <p className="text-xs text-[#475569]">{t('mgr.pendingVerifications')}</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                {analytics?.pendingVerificationCount ?? 0}
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                Telebirr: {analytics?.paymentBreakdown.telebirr ?? 0} · CBE:{' '}
                {analytics?.paymentBreakdown.cbe ?? 0}
              </p>
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <p className="text-xs text-[#475569]">{t('mgr.newInquiries')}</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                {analytics?.newInquiryCount ?? 0}
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                {t('mgr.activeAdmins', { count: analytics?.activeAdminsCount ?? 0 })}
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('mgr.catalogAccounts')}
              </h2>
              <dl className="divide-y divide-[#E2E8F0] text-sm">
                <div className="py-2.5 flex justify-between">
                  <dt className="text-[#475569]">{t('mgr.activeListings')}</dt>
                  <dd className="font-mono tabular-nums font-medium">{analytics?.totalProducts ?? 0}</dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-[#475569]">{t('mgr.inventoryValue')}</dt>
                  <dd className="font-mono tabular-nums font-medium">
                    {formatEtb(analytics?.inventoryValueEtb ?? 0)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-[#475569]">{t('mgr.registeredCustomers')}</dt>
                  <dd className="font-mono tabular-nums font-medium">
                    {analytics?.registeredUsersCount ?? 0}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-[#475569]">{t('mgr.totalOrders')}</dt>
                  <dd className="font-mono tabular-nums font-medium">{analytics?.totalOrders ?? 0}</dd>
                </div>
              </dl>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  {t('mgr.quickActions')}
                </h2>
                <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                  Delegate product uploads, pricing edits, payment verifications, or inbox replies
                  by creating role-scoped Admin accounts.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('admins')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0A4D3C] rounded-lg cursor-pointer"
                >
                  {t('mgr.manageAdmins')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('inbox')}
                  className="px-4 py-2 text-xs font-semibold text-[#0F172A] border border-[#E2E8F0] rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  {t('mgr.reviewInbox')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('activities')}
                  className="px-4 py-2 text-xs font-semibold text-[#0F172A] border border-[#E2E8F0] rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  {t('staff.tabActivities')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="px-4 py-2 text-xs font-semibold text-[#0F172A] border border-[#E2E8F0] rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  {t('mgr.adjustCommission')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'inventory' && (
        <InventoryPanel
          canUpload={true}
          canEditPrices={true}
          isManager={true}
          commissionRatePercent={settings.commissionRatePercent ?? 8.5}
          onChanged={loadAnalytics}
        />
      )}

      {activeTab === 'orders' && <OrdersPanel isManager={true} onChanged={loadAnalytics} />}

      {activeTab === 'activities' && <ActivitiesPanel />}

      {activeTab === 'inbox' && (
        <InboxPanel
          isManager={true}
          commissionRatePercent={settings.commissionRatePercent ?? 8.5}
          onChanged={loadAnalytics}
        />
      )}

      {activeTab === 'admins' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-xl font-bold text-[#0F172A]">
                Admin Accounts &amp; Granular Permissions
              </h1>
              <p className="text-xs text-[#475569] mt-1">
                Admins can only execute backend API actions matching their enabled checkboxes.
                Changes take effect immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAdmError(null);
                setShowCreateAdmin(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create Admin Account
            </button>
          </div>

          {admError && (
            <div className="border border-red-200 bg-red-50 rounded-lg px-4 py-3 text-xs text-red-800">
              {admError}
            </div>
          )}

          {admins.length === 0 ? (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 text-center">
              <p className="text-sm font-medium text-[#0F172A]">No Admin accounts created yet.</p>
              <p className="text-xs text-[#475569] mt-1">
                Create a delegated Admin account and select the exact permissions they need.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {admins.map((adm) => (
                <div key={adm.id} className="bg-white border border-[#E2E8F0] rounded-xl p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <p className="font-display text-sm font-semibold text-[#0F172A]">
                          {adm.name}
                        </p>
                        <span
                          className={`text-xs font-semibold ${
                            adm.isActive ? 'text-[#0A4D3C]' : 'text-red-700'
                          }`}
                        >
                          {adm.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] mt-0.5">
                        {adm.email} · {adm.phone}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleAdminActive(adm)}
                        className="text-xs font-medium text-[#475569] border border-[#E2E8F0] px-3 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        {adm.isActive ? 'Suspend' : 'Reactivate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAdmin(adm)}
                        aria-label={`Delete ${adm.name}`}
                        className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {PERMISSION_LABELS.map((item) => (
                      <label
                        key={item.key}
                        className="flex items-start gap-2.5 p-3 rounded-lg border border-[#E2E8F0] hover:bg-slate-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(adm.permissions[item.key])}
                          onChange={() => togglePermission(adm, item.key)}
                          className="mt-0.5 accent-[#0A4D3C] w-4 h-4 shrink-0"
                        />
                        <span>
                          <span className="block text-xs font-semibold text-[#0F172A]">
                            {item.label}
                          </span>
                          <span className="block text-[11px] text-[#475569] mt-0.5">
                            {item.desc}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {showCreateAdmin && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45">
              <form
                onSubmit={handleCreateAdmin}
                className="bg-white border border-[#E2E8F0] rounded-xl max-w-lg w-full p-6 space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
                  <h2 className="font-display text-base font-semibold text-[#0F172A]">
                    Create Admin Account
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowCreateAdmin(false)}
                    className="p-1 text-[#475569] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-[#475569]">Full Name</span>
                    <input
                      type="text"
                      required
                      value={admName}
                      onChange={(e) => setAdmName(e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#475569]">Phone</span>
                    <input
                      type="tel"
                      required
                      value={admPhone}
                      onChange={(e) => setAdmPhone(e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Email Address</span>
                  <input
                    type="email"
                    required
                    value={admEmail}
                    onChange={(e) => setAdmEmail(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">
                    Initial Password (minimum 8 characters)
                  </span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={admPassword}
                    onChange={(e) => setAdmPassword(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                  />
                </label>

                <div className="pt-2">
                  <p className="text-xs font-medium text-[#475569] mb-2">Initial Permissions</p>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {PERMISSION_LABELS.map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E2E8F0] cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={admPerms[item.key]}
                          onChange={() =>
                            setAdmPerms((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                          }
                          className="accent-[#0A4D3C] w-4 h-4"
                        />
                        <span className="font-medium text-[#0F172A]">{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => setShowCreateAdmin(false)}
                    className="px-4 py-2 text-xs font-medium border border-[#E2E8F0] rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={admSaving}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0A4D3C] rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {admSaving ? 'Creating...' : 'Create Admin'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="max-w-2xl space-y-6">
          <div>
            <h1 className="font-display text-xl font-bold text-[#0F172A]">
              Commission &amp; Payment Settings
            </h1>
            <p className="text-xs text-[#475569] mt-1">
              Control your marketplace commission margin and the Telebirr / CBE accounts shown at
              checkout.
            </p>
          </div>

          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5"
          >
            <div className="grid sm:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Commission Rate (%)</span>
                <input
                  type="number"
                  required
                  min={0}
                  max={50}
                  step={0.1}
                  value={settings.commissionRatePercent}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, commissionRatePercent: Number(e.target.value) }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Delivery Fee (ETB)</span>
                <input
                  type="number"
                  required
                  min={0}
                  value={settings.deliveryFeeEtb}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, deliveryFeeEtb: Number(e.target.value) }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Free Delivery Over (ETB)</span>
                <input
                  type="number"
                  required
                  min={0}
                  value={settings.freeDeliveryThresholdEtb}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, freeDeliveryThresholdEtb: Number(e.target.value) }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-lg"
                />
              </label>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] grid sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Telebirr Account Name</span>
                <input
                  type="text"
                  required
                  value={settings.telebirrAccountName}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, telebirrAccountName: e.target.value }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Telebirr Merchant Phone</span>
                <input
                  type="text"
                  required
                  value={settings.telebirrPhoneNumber}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, telebirrPhoneNumber: e.target.value }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">CBE Account Name</span>
                <input
                  type="text"
                  required
                  value={settings.cbeAccountName}
                  onChange={(e) => setSettings((s) => ({ ...s, cbeAccountName: e.target.value }))}
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">CBE Account Number</span>
                <input
                  type="text"
                  required
                  value={settings.cbeAccountNumber}
                  onChange={(e) => setSettings((s) => ({ ...s, cbeAccountNumber: e.target.value }))}
                  className="mt-1.5 w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-lg"
                />
              </label>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#475569] pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={repriceExisting}
                onChange={(e) => setRepriceExisting(e.target.checked)}
                className="accent-[#0A4D3C] w-4 h-4"
              />
              <span>
                Recalculate all existing marketplace product prices using the updated commission
                rate
              </span>
            </label>

            {settingsMsg && (
              <p className="text-xs font-medium text-[#0A4D3C] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3.5 py-2.5">
                {settingsMsg}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg cursor-pointer disabled:opacity-50"
              >
                {savingSettings ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </form>
        </div>
      )}
    </StaffShell>
  );
}
