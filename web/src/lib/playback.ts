import notices from '../../../mobile/assets/guide/recovery.json';

// Preload only the selected language and retain the clip in memory for outages.
const recordings = import.meta.glob<string>('../../../mobile/assets/guide/*-recovery.mp3', {
  query: '?inline',
  import: 'default',
});

export function playbackNotice(language: string) {
  const code = Object.hasOwn(notices, language) ? (language as keyof typeof notices) : 'en';
  return {
    message: notices[code],
    load: recordings['../../../mobile/assets/guide/' + code + '-recovery.mp3'],
  };
}
