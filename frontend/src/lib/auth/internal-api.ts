import "server-only";
import axios from "axios";
import { getPublicApiV1Base } from "@/lib/api/api-url";

export const internalApi = axios.create({
  baseURL: `${getPublicApiV1Base()}/internal`,
  timeout: 15_000,
  headers: { "Content-Type": "application/json" },
});

export function internalSecret(context: string): string | undefined {
  const secret = process.env.INTERNAL_API_SECRET?.trim();
  if (!secret)
    console.error(`[auth] INTERNAL_API_SECRET is not set — ${context}`);
  return secret;
}
