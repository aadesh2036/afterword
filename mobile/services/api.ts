const baseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

export function apiFetch(path: string, options?: RequestInit) {
  if (!baseUrl || baseUrl.includes('YOUR_LAPTOP_IP') || !/^https?:\/\//i.test(baseUrl)) {
    throw new Error('Set EXPO_PUBLIC_API_URL in mobile/.env to your laptop URL and reload.');
  }
  return fetch(`${baseUrl}/${path.replace(/^\/+/, '')}`, options);
}
