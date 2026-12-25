const { spawnSync } = require('node:child_process');
const { loadEnvFile } = require('node:process');
const { existsSync } = require('node:fs');

for (const file of ['.env.development.local', '.env.local', '.env.development', '.env']) {
  if (existsSync(file)) loadEnvFile(file);
}

const url = process.env.EXPO_PUBLIC_API_URL || '';
if (!/^https:\/\//i.test(url)) {
  const port = url.match(/^http:\/\/[^/:]+:(\d+)/)?.[1] || '3000';
  const forwarding = spawnSync('adb', ['reverse', 'tcp:' + port, 'tcp:' + port], {
    encoding: 'utf8',
  });
  if (forwarding.status === 0) {
    process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:' + port;
    console.log('Android USB forwarding ready for the API on port ' + port);
  } else {
    console.warn('For account access, connect Android by USB, approve USB debugging and restart npm start, or set an HTTPS API URL.');
  }
}

const expo = spawnSync('expo', ['start', '--go', ...process.argv.slice(2)], {
  stdio: 'inherit',
});
if (expo.error) throw expo.error;
process.exitCode = expo.status ?? 1;
