// Run from backend with node --env-file=.env scripts/guide.mjs. Existing clips are reused.
import webPages from '../../mobile/assets/guide/web.json' with { type: 'json' };
import { existsSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { sarvam } from '../src/reading.js';
import { speakers } from '../src/languages.js';
import pages from '../../mobile/assets/guide/pages.json' with { type: 'json' };
import guide from '../../mobile/assets/guide/script.json' with { type: 'json' };
import recovery from '../../mobile/assets/guide/recovery.json' with { type: 'json' };

const clips = Object.entries(recovery).map(([lang, text]) => [lang, 'recovery', text]);
for (const [lang, steps] of Object.entries(guide)) {
  steps.forEach(([, text], index) => clips.push([lang, index, text]));
}
for (const [page, translations] of Object.entries({...pages,...webPages})) {
  for (const [lang, text] of Object.entries(translations)) clips.push([lang, page, text]);
}
if (!process.env.SARVAM_API_KEY) throw Error('Missing SARVAM_API_KEY');
for (const [language, step, text] of clips) {
  const name = language + '-' + step;
  const file = new URL('../../mobile/assets/guide/' + name + '.mp3', import.meta.url);
  if (existsSync(file)) continue;
  const { audios } = await sarvam('/text-to-speech', AbortSignal.timeout(30000), {
    model: 'bulbul:v4-flash',
    language_code: language + '-IN',
    speaker: speakers[language],
    pace: 1.05,
    temperature: 0.35,
    enable_preprocessing: true,
    speech_sample_rate: 24000,
    text,
    output_audio_codec: 'wav',
  });
  const audio = execFileSync(
    'ffmpeg',
    ['-loglevel', 'error', '-i', 'pipe:0', '-ac', '1', '-b:a', '64k', '-f', 'mp3', 'pipe:1'],
    { input: Buffer.from(audios[0], 'base64') },
  );
  if (audio.length < 4000) throw Error('Empty recording');
  writeFileSync(file, audio);
  console.log(name, audio.length);
}
