const baseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
const allowLanHttp = process.env.EXPO_PUBLIC_ALLOW_LAN_HTTP === 'true';
const localHttp = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i;
const privateHttp =
  /^http:\/\/(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})(:\d+)?$/i;

function apiUrl(path: string) {
  if (!baseUrl || baseUrl.includes('YOUR_LAPTOP_IP') || !/^https?:\/\//i.test(baseUrl)) {
    throw new Error('Set EXPO_PUBLIC_API_URL in mobile/.env to your laptop URL and reload.');
  }
  if (
    path !== '/health' &&
    !/^https:\/\//i.test(baseUrl) &&
    !(__DEV__ && localHttp.test(baseUrl)) &&
    !(allowLanHttp && privateHttp.test(baseUrl))
  ) {
    throw new Error(
      'Enable EXPO_PUBLIC_ALLOW_LAN_HTTP in mobile/.env for trusted LAN development, or configure an HTTPS API URL.',
    );
  }
  return `${baseUrl}/${path.replace(/^\/+/, '')}`;
}

export function apiFetch(path: string, options?: RequestInit) {
  return fetch(apiUrl(path), options);
}

export function liveSocket(token: string, language: string, route: 'live' | 'dictate' = 'live') {
  const url = apiUrl('/reading/' + route + '/' + language).replace(/^http/, 'ws');
  // React Native supports handshake headers as a third argument, unlike the DOM constructor.
  const NativeSocket = WebSocket as unknown as new (
    url: string,
    protocols: null,
    options: { headers: Record<string, string> },
  ) => WebSocket;
  return new NativeSocket(url, null, { headers: { Authorization: 'Bearer ' + token } });
}
