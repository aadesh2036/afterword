const process = require('node:process');
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_ALLOW_LAN_HTTP !== 'true') return config;

  return withAndroidManifest(config, config => {
    const application = config.modResults.manifest.application[0];
    application.$['android:usesCleartextTraffic'] = 'true';
    return config;
  });
};
