import { useAppLanguage } from '../i18n';
import { ChevronDown, Languages, Volume2 } from 'lucide-react';
import { hasVoice, languages, type Language } from '../lib/languages';

export function LanguageSelect({
  value,
  onChange,
  showVoiceHint = false,
  disabled = false,
  className = '',
  label,
}: {
  value: Language;
  onChange: (lang: Language) => void;
  showVoiceHint?: boolean;
  disabled?: boolean;
  className?: string;
  label?: string;
}) {
  const { t } = useAppLanguage();
  return (
    <label
      className={`relative flex items-center gap-2 rounded-2xl bg-ivory px-3.5 py-3 text-sm font-bold text-ink ${disabled ? 'opacity-60' : ''} ${className}`}
    >
      <Languages className="h-4 w-4 shrink-0 text-forest" />
      <select
        aria-label={label ?? t('Language', 'भाषा', 'भाषा')}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value as Language)}
        className="w-full cursor-pointer appearance-none bg-transparent pr-5 font-bold text-ink outline-none"
      >
        {(Object.keys(languages) as Language[]).map((code) => (
          <option key={code} value={code}>
            {languages[code][0]}
            {code !== 'en' ? ` · ${languages[code][1]}` : ''}
            {showVoiceHint && hasVoice(code) ? t(' · Voice', ' · आवाज़', ' · आवाज') : ''}
          </option>
        ))}
      </select>
      {showVoiceHint && hasVoice(value) && <Volume2 className="h-4 w-4 shrink-0 text-muted" />}
      <ChevronDown className="h-4 w-4 shrink-0 text-forest pointer-events-none" />
    </label>
  );
}
