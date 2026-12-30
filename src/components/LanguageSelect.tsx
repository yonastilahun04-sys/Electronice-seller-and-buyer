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
      ? 'text-white hover:bg-white/15 border-white/25 bg-white/10'
      : 'text-[#5C6964] hover:text-[#14231E] border-[#E5E2D9] bg-white';

  return (
    <label
      className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${colorClasses}`}
    >
      <Globe className="w-3.5 h-3.5 shrink-0 stroke-[1.75]" aria-hidden="true" />
      <span className="sr-only">Language</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as LanguageCode)}
        aria-label="Select language"
        className="bg-transparent focus:outline-none cursor-pointer text-[11px] sm:text-xs font-medium pr-0.5 max-w-[74px] sm:max-w-none truncate"
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code} className="text-[#14231E] bg-white">
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}
