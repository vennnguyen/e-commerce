/**
 * Backend origin for calls made by the Next.js server. The browser never uses
 * it: it goes through `/api/nest`. `API_INTERNAL_URL` is read at runtime (in
 * Docker: the backend's address on the private network); `NEXT_PUBLIC_API_URL`
 * is fixed when the app is built.
 */
export function getPublicApiRoot(): string {
  const raw = (
    process.env.API_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8080"
  ).trim();
  return raw.replace(/\/+$/, "");
}

export function getPublicApiV1Base(): string {
  return `${getPublicApiRoot()}/api/v1`;
}
