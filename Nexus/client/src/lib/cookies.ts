const COOKIE_DAYS = 30;

export function setCookie(key: string, value: string): void {
  const expires = new Date(Date.now() + COOKIE_DAYS * 864e5).toUTCString();
  document.cookie = `${key}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

export function getCookie(key: string): string | null {
  const match = document.cookie
    .split('; ')
    .find(row => row.startsWith(`${key}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

export function deleteCookie(key: string): void {
  document.cookie = `${key}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
}
