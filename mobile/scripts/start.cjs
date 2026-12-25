const { spawnSync } = require('node:child_process');
const expo = spawnSync('expo', ['start', '--go', ...process.argv.slice(2)], {
  stdio: 'inherit',
});
if (expo.error) throw expo.error;
process.exitCode = expo.status ?? 1;
