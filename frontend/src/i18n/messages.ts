import "server-only";
import type { MessageTree } from "@/types/api.type";

/**
 * The texts shipped with the app. A language added in the admin panel has no
 * file until a developer adds one: it starts from Vietnamese.
 */
export async function loadMessageFile(locale: string): Promise<MessageTree> {
  try {
    return (await import(`../../messages/${locale}.json`)).default;
  } catch {
    return (await import("../../messages/vi.json")).default;
  }
}
