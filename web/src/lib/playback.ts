// Keep recovery independent of the network and the speech service.
const notices: Record<string, string> = {
  en: 'I couldn’t play the reply. Please continue in chat.',
  hi: 'जवाब सुनाया नहीं जा सका। कृपया चैट में बातचीत जारी रखें।',
  mr: 'उत्तर ऐकवता आले नाही. कृपया चॅटमध्ये बोलणे सुरू ठेवा.',
  bn: 'উত্তরটি শোনানো যায়নি। দয়া করে চ্যাটে কথা চালিয়ে যান।',
  gu: 'જવાબ સંભળાવી શકાયો નથી. કૃપા કરીને ચેટમાં વાત ચાલુ રાખો.',
  kn: 'ಉತ್ತರವನ್ನು ಕೇಳಿಸಲು ಆಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಚಾಟ್‌ನಲ್ಲಿ ಮಾತು ಮುಂದುವರಿಸಿ.',
  ml: 'മറുപടി കേൾപ്പിക്കാൻ കഴിഞ്ഞില്ല. ദയവായി ചാറ്റിൽ തുടരുക.',
  od: 'ଉତ୍ତର ଶୁଣାଇ ହେଲା ନାହିଁ। ଦୟାକରି ଚାଟରେ କଥା ଜାରି ରଖନ୍ତୁ।',
  pa: 'ਜਵਾਬ ਸੁਣਾਇਆ ਨਹੀਂ ਜਾ ਸਕਿਆ। ਕਿਰਪਾ ਕਰਕੇ ਚੈਟ ਵਿੱਚ ਗੱਲ ਜਾਰੀ ਰੱਖੋ।',
  ta: 'பதிலை ஒலிக்க முடியவில்லை. தயவுசெய்து அரட்டையில் தொடரவும்.',
  te: 'సమాధానాన్ని వినిపించలేకపోయాను. దయచేసి చాట్‌లో కొనసాగించండి.',
};

export function playbackNotice(language: string) {
  const code = notices[language] ? language : 'en';
  return { message: notices[code], locale: (code === 'od' ? 'or' : code) + '-IN' };
}
