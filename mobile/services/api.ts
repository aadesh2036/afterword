const baseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

export function apiFetch(path: string, options?: RequestInit) {
  if (!baseUrl || baseUrl.includes('YOUR_LAPTOP_IP') || !/^https?:\/\//i.test(baseUrl)) {
    throw new Error('Set EXPO_PUBLIC_API_URL in mobile/.env to your laptop URL and reload.');
  }
  if (
    path !== '/health' &&
    !/^https:\/\//i.test(baseUrl) &&
    !(__DEV__ && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(baseUrl))
  ) {
    throw new Error('Connect your phone by USB, approve USB debugging and restart npm start, or configure an HTTPS API URL.');
  }
  return fetch(`${baseUrl}/${path.replace(/^\/+/, '')}`, options);
}
