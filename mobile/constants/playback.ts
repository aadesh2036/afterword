import notices from '../assets/guide/recovery.json';

const recovery = {
  en: require('../assets/guide/en-recovery.mp3'),
  hi: require('../assets/guide/hi-recovery.mp3'),
  mr: require('../assets/guide/mr-recovery.mp3'),
  bn: require('../assets/guide/bn-recovery.mp3'),
  gu: require('../assets/guide/gu-recovery.mp3'),
  kn: require('../assets/guide/kn-recovery.mp3'),
  ml: require('../assets/guide/ml-recovery.mp3'),
  od: require('../assets/guide/od-recovery.mp3'),
  pa: require('../assets/guide/pa-recovery.mp3'),
  ta: require('../assets/guide/ta-recovery.mp3'),
  te: require('../assets/guide/te-recovery.mp3'),
};
export function playbackNotice(language: string) {
  const code = Object.hasOwn(notices, language) ? (language as keyof typeof notices) : 'en';
  return { message: notices[code], audio: recovery[code] };
}

export const tourAudio = {
  en: [
    require('../assets/guide/en-0.mp3'),
    require('../assets/guide/en-1.mp3'),
    require('../assets/guide/en-2.mp3'),
    require('../assets/guide/en-3.mp3'),
    require('../assets/guide/en-4.mp3'),
    require('../assets/guide/en-5.mp3'),
    require('../assets/guide/en-6.mp3'),
    require('../assets/guide/en-7.mp3'),
  ],
  hi: [
    require('../assets/guide/hi-0.mp3'),
    require('../assets/guide/hi-1.mp3'),
    require('../assets/guide/hi-2.mp3'),
    require('../assets/guide/hi-3.mp3'),
    require('../assets/guide/hi-4.mp3'),
    require('../assets/guide/hi-5.mp3'),
    require('../assets/guide/hi-6.mp3'),
    require('../assets/guide/hi-7.mp3'),
  ],
  mr: [
    require('../assets/guide/mr-0.mp3'),
    require('../assets/guide/mr-1.mp3'),
    require('../assets/guide/mr-2.mp3'),
    require('../assets/guide/mr-3.mp3'),
    require('../assets/guide/mr-4.mp3'),
    require('../assets/guide/mr-5.mp3'),
    require('../assets/guide/mr-6.mp3'),
    require('../assets/guide/mr-7.mp3'),
  ],
};
