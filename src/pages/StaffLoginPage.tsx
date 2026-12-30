import { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { LanguageSelect } from '../components/LanguageSelect';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch } from '../lib/api';

interface StaffLoginPageProps {
  expectedRole: 'ADMIN' | 'MANAGER';
}

export function StaffLoginPage({ expectedRole }: StaffLoginPageProps) {
  const { staffLogin, bootstrapManager, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [envOverrideActive, setEnvOverrideActive] = useState(false);
  const [statusError, setStatusError] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+251 911 204 890');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setupAvailable = needsSetup && expectedRole === 'MANAGER';

  const checkStatus = useCallback(() => {
    setChecking(true);
    setStatusError(false);
    return apiFetch<{ needsInitialManagerSetup: boolean; envOverrideActive?: boolean }>(
      '/api/auth/staff-status',
    )
      .then((res) => {
        setNeedsSetup(res.needsInitialManagerSetup);
        setEnvOverrideActive(Boolean(res.envOverrideActive));
      })
      .catch(() => {
        setStatusError(true);
      })
      .finally(() => {
        setChecking(false);
      });
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const normalizedEmail = email.trim();
      const user = setupAvailable
        ? expectedRole === 'MANAGER'
          ? await bootstrapManager({ name: name.trim(), email: normalizedEmail, phone: phone.trim(), password })
          : null
        : await staffLogin(normalizedEmail, password, expectedRole);
      if (!user) {
        throw new Error('This admin login requires an existing account.');
      }
      if (user.role !== expectedRole) {
        logout();
        throw new Error(
          expectedRole === 'MANAGER'
            ? 'This account is not authorized for the Manager portal.'
            : 'This account is not authorized for the Admin portal.',
        );
      }
      if (user.role === 'MANAGER') {
        navigate('/manager', { replace: true });
      } else {
        navigate('/admin', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex items-center justify-center p-6 relative">
      <div className="absolute top-6 right-6">
        <LanguageSelect tone="dark" />
      </div>
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-8">
        <p className="font-display text-lg font-bold tracking-tight text-[#0F172A]">Electronics Seller And buyer</p>
        <h1 className="mt-4 font-display text-xl font-bold text-[#0F172A]">
          {checking
            ? t('staff.checking')
            : setupAvailable
              ? t('staff.setupTitle')
              : t('staff.loginTitle')}
        </h1>
        <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
          {setupAvailable ? t('staff.setupDesc') : t('staff.loginDesc')}
        </p>

        {!checking && statusError && (
          <div className="mt-6 border border-amber-200 bg-amber-50 rounded-lg px-3.5 py-3 text-xs text-amber-900 space-y-2">
            <p>Unable to reach the server to check staff portal status. Please try again.</p>
            <button
              type="button"
              onClick={checkStatus}
              className="px-3 py-1.5 font-semibold text-white bg-[#0A4D3C] rounded-md cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {!checking && !statusError && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {setupAvailable && (
              <>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">
                    {t('staff.managerName')}
                  </span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Yonas Tilahun"
                    className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A4D3C]/20 focus:border-[#0A4D3C]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">
                    {t('staff.contactPhone')}
                  </span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A4D3C]/20 focus:border-[#0A4D3C]"
                  />
                </label>
              </>
            )}

            <label className="block">
              <span className="text-xs font-medium text-[#475569]">{t('staff.staffEmail')}</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="manager@addisvolt.et"
                className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A4D3C]/20 focus:border-[#0A4D3C]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#475569]">{t('auth.password')}</span>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={setupAvailable ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={setupAvailable ? t('auth.minPassword') : ''}
                  className="w-full px-3 py-2.5 pr-10 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A4D3C]/20 focus:border-[#0A4D3C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            {error && (
              <div className="border border-red-200 bg-red-50 rounded-lg px-3.5 py-2.5 text-xs text-red-800 space-y-1">
                <p className="font-medium">{error}</p>
                {envOverrideActive && (
                  <p className="text-[11px] text-red-700 leading-relaxed">
                    Manager login is currently controlled by the{' '}
                    <span className="font-mono font-semibold">MANAGER_EMAIL</span> and{' '}
                    <span className="font-mono font-semibold">MANAGER_PASSWORD</span> secrets in
                    Settings &rarr; Secrets (defaults to{' '}
                    <span className="font-mono">manager@addisvolt.et</span> if{' '}
                    <span className="font-mono">MANAGER_EMAIL</span> is unset).
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0A4D3C] hover:bg-[#083D30] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? t('staff.authenticating')
                : setupAvailable
                  ? t('staff.createManager')
                  : t('staff.signInConsole')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
