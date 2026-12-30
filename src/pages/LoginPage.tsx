import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export function LoginPage() {
  const { login, register } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next');
  const safeNext = nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/orders';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ name, email, phone, password });
      }
      navigate(safeNext, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <StorefrontLayout>
      <div className="w-full px-3 sm:px-6 py-10 sm:py-16">
        <div className="max-w-md mx-auto bg-white border border-[#E5E2D9] rounded-xl p-5 sm:p-8">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#14231E] shadow-sm' : 'text-[#5C6964]'
              }`}
            >
              {t('auth.signIn')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#14231E] shadow-sm' : 'text-[#5C6964]'
              }`}
            >
              {t('auth.createAccount')}
            </button>
          </div>

          <h1 className="font-display text-xl font-bold text-[#14231E]">
            {mode === 'login' ? t('auth.customerSignIn') : t('auth.customerRegister')}
          </h1>
          <p className="mt-1 text-xs text-[#5C6964]">
            {mode === 'login' ? t('auth.signInDesc') : t('auth.registerDesc')}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <label className="block">
                  <span className="text-xs font-medium text-[#5C6964]">{t('auth.fullName')}</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#5C6964]">{t('auth.phone')}</span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+251 9XX XXX XXX"
                    className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
                  />
                </label>
              </>
            )}

            <label className="block">
              <span className="text-xs font-medium text-[#5C6964]">{t('auth.email')}</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C6964]">{t('auth.password')}</span>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? t('auth.minPassword') : ''}
                className="mt-1.5 w-full px-3 py-2.5 text-sm border border-[#E5E2D9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C5A46]/20 focus:border-[#0C5A46]"
              />
            </label>

            {error && (
              <div className="border border-red-200 bg-red-50 rounded-lg px-3.5 py-2.5 text-xs text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0C5A46] hover:bg-[#084435] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? t('auth.pleaseWait')
                : mode === 'login'
                  ? t('auth.signIn')
                  : t('auth.createAccount')}
            </button>
          </form>
        </div>
      </div>
    </StorefrontLayout>
  );
}
