import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "./auth";

/** The better-auth session of this request, or null; read once per render. */
export const getServerSession = cache(async () => {
  try {
    return await auth.api.getSession({ headers: await headers() });
  } catch {
    return null;
  }
});
