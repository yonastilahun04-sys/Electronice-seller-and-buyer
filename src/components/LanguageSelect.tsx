import { Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGE_OPTIONS, type LanguageCode } from '../i18n/translations';

interface LanguageSelectProps {
  tone?: 'light' | 'dark';
}

export function LanguageSelect({ tone = 'light' }: LanguageSelectProps) {
  const { lang, setLang } = useLanguage();

  const colorClasses =
    tone === 'dark'
      ? 'text-white/90 hover:text-white border-white/20 bg-white/10'
      : 'text-[#475569] hover:text-[#0F172A] border-[#E2E8F0] bg-white';

  return (
    <label className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${colorClasses}`}>
      <Globe className="w-3.5 h-3.5 shrink-0 stroke-[1.75]" aria-hidden="true" />
      <span className="sr-only">Language</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as LanguageCode)}
        aria-label="Select language"
        className="bg-transparent focus:outline-none cursor-pointer text-xs font-medium pr-1"
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code} className="text-[#0F172A] bg-white">
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}
