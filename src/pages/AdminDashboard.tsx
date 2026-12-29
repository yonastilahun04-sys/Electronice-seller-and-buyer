import { useEffect, useMemo, useState } from 'react';
import { StaffShell, type StaffNavItem } from '../components/staff/StaffShell';
import { InventoryPanel } from '../components/staff/InventoryPanel';
import { OrdersPanel } from '../components/staff/OrdersPanel';
import { InboxPanel } from '../components/staff/InboxPanel';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch } from '../lib/api';

export function AdminDashboard() {
  const { user, token, refreshMe } = useAuth();
  const { t } = useLanguage();
  const [commissionRate, setCommissionRate] = useState(8.5);

  useEffect(() => {
    refreshMe();
    if (token) {
      apiFetch<{ commissionRatePercent: number }>('/api/staff/commission', { token })
        .then((s) => setCommissionRate(s.commissionRatePercent))
        .catch(() => {});
    }
  }, [refreshMe, token]);

  const perms = user?.permissions || {
    canUploadProducts: false,
    canEditPrices: false,
    canViewOrders: false,
    canReplyInbox: false,
  };

  const navItems = useMemo<StaffNavItem[]>(() => {
    const items: StaffNavItem[] = [];
    if (perms.canUploadProducts || perms.canEditPrices) {
      items.push({ id: 'inventory', label: t('staff.tabInventory') });
    }
    if (perms.canViewOrders) {
      items.push({ id: 'orders', label: t('staff.tabOrders') });
    }
    if (perms.canReplyInbox) {
      items.push({ id: 'inbox', label: t('staff.tabSellerInbox') });
    }
    return items;
  }, [perms.canUploadProducts, perms.canEditPrices, perms.canViewOrders, perms.canReplyInbox, t]);

  const [activeTab, setActiveTab] = useState<string>(navItems[0]?.id || 'none');

  useEffect(() => {
    if (navItems.length > 0 && !navItems.some((item) => item.id === activeTab)) {
      setActiveTab(navItems[0].id);
    }
  }, [navItems, activeTab]);

  return (
    <StaffShell
      title={t('staff.adminWorkspace')}
      roleLabel={t('staff.admin')}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {navItems.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center max-w-lg mx-auto my-12">
          <h1 className="font-display text-lg font-semibold text-[#0F172A]">
            {t('mgr.noPermissions')}
          </h1>
          <p className="mt-2 text-sm text-[#475569]">{t('mgr.noPermissionsDesc')}</p>
        </div>
      ) : (
        <>
          <div className="mb-6 pb-4 border-b border-[#E2E8F0] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
            <span className="font-medium text-[#0F172A]">{t('mgr.grantedPermissions')}</span>
            <span>{perms.canUploadProducts ? 'Upload Products' : 'No Product Upload'}</span>
            <span aria-hidden="true">·</span>
            <span>{perms.canEditPrices ? 'Edit Prices' : 'No Price Edits'}</span>
            <span aria-hidden="true">·</span>
            <span>{perms.canViewOrders ? 'View Orders' : 'No Order Access'}</span>
            <span aria-hidden="true">·</span>
            <span>{perms.canReplyInbox ? 'Reply to Inbox' : 'No Inbox Access'}</span>
          </div>

          {activeTab === 'inventory' && (perms.canUploadProducts || perms.canEditPrices) && (
            <InventoryPanel
              canUpload={perms.canUploadProducts}
              canEditPrices={perms.canEditPrices}
              commissionRatePercent={commissionRate}
            />
          )}
          {activeTab === 'orders' && perms.canViewOrders && <OrdersPanel />}
          {activeTab === 'inbox' && perms.canReplyInbox && (
            <InboxPanel isManager={false} commissionRatePercent={commissionRate} />
          )}
        </>
      )}
    </StaffShell>
  );
}
