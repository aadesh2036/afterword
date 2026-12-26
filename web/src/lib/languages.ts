export const languages = {
  en: ['English', 'English'],
  hi: ['Hindi', 'हिन्दी'],
  mr: ['Marathi', 'मराठी'],
  bn: ['Bengali', 'বাংলা'],
  gu: ['Gujarati', 'ગુજરાતી'],
  kn: ['Kannada', 'ಕನ್ನಡ'],
  ml: ['Malayalam', 'മലയാളം'],
  od: ['Odia', 'ଓଡ଼ିଆ'],
  pa: ['Punjabi', 'ਪੰਜਾਬੀ'],
  ta: ['Tamil', 'தமிழ்'],
  te: ['Telugu', 'తెలుగు'],
  as: ['Assamese', 'অসমীয়া'],
  brx: ['Bodo', 'बड़ो'],
  doi: ['Dogri', 'डोगरी'],
  ks: ['Kashmiri', 'कॉशुर'],
  kok: ['Konkani', 'कोंकणी'],
  mai: ['Maithili', 'मैथिली'],
  mni: ['Manipuri', 'মৈতৈলোন্'],
  ne: ['Nepali', 'नेपाली'],
  sa: ['Sanskrit', 'संस्कृतम्'],
  sat: ['Santali', 'ᱥᱟᱱᱛᱟᱲᱤ'],
  sd: ['Sindhi', 'سنڌي'],
  ur: ['Urdu', 'اردو'],
} as const;

export type Language = keyof typeof languages;
export const voiceLanguages = new Set<Language>([
  'en', 'bn', 'gu', 'hi', 'kn', 'ml', 'mr', 'od', 'pa', 'ta', 'te',
]);
export const hasVoice = (code: Language) => voiceLanguages.has(code);
