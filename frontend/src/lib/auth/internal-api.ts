import "server-only";
import axios from "axios";
import { getPublicApiV1Base } from "@/lib/api/api-url";

export const internalApi = axios.create({
  baseURL: `${getPublicApiV1Base()}/internal`,
  // A free host needs up to a minute to wake the backend; giving up sooner
  // would lose the guest cart on sign-in.
  timeout: 60_000,
  headers: { "Content-Type": "application/json" },
});

export function internalSecret(context: string): string | undefined {
  const secret = process.env.INTERNAL_API_SECRET?.trim();
  if (!secret)
    console.error(`[auth] INTERNAL_API_SECRET is not set — ${context}`);
  return secret;
}
