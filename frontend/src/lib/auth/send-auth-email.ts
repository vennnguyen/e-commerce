import axios from "axios";
import {
  sendAuthEmailDirectly,
  sendsDirectly,
  type AuthEmailKind,
} from "@/lib/auth/auth-email-direct";
import { internalApi, internalSecret } from "@/lib/auth/internal-api";

interface SendAuthEmailPayload {
  to: string;
  name: string;
  url: string;
}

async function postAuthEmail(
  kind: AuthEmailKind,
  payload: SendAuthEmailPayload,
): Promise<void> {
  if (sendsDirectly()) {
    try {
      await sendAuthEmailDirectly(kind, payload);
    } catch (error) {
      console.error(`[auth] Email not sent (${kind}): ${(error as Error).message}`);
    }
    return;
  }

  const path = `/email/${kind}`;
  const secret = internalSecret("auth email was NOT sent");
  if (!secret) return;

  try {
    const res = await internalApi.post<{ success: boolean }>(path, payload, {
      headers: { "X-Internal-Secret": secret },
    });

    if (res.data?.success !== true) {
      console.error(`[auth] Backend reported email delivery failure (${path})`);
    }
  } catch (error) {
    const status = axios.isAxiosError(error)
      ? error.response?.status
      : undefined;
    console.error(
      `[auth] Auth email request failed (${path}${status ? `, ${status}` : ""})`,
    );
  }
}

export async function sendVerificationEmail(
  to: string,
  name: string,
  url: string,
): Promise<void> {
  await postAuthEmail("verification", { to, name, url });
}

export async function sendPasswordResetEmail(
  to: string,
  name: string,
  url: string,
): Promise<void> {
  await postAuthEmail("password-reset", { to, name, url });
}
