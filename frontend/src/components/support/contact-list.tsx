import { getTranslations } from "next-intl/server";
import { STORE_CONTACT } from "@/lib/site";

/** Hotline and email as links that call or write. */
export async function ContactList({ linkClassName }: { linkClassName?: string }) {
  const t = await getTranslations("footer");
  return (
    <ul className="space-y-2.5 text-sm">
      <li>
        {t("hotline")}:{" "}
        <a href={`tel:${STORE_CONTACT.phone}`} className={linkClassName}>
          {STORE_CONTACT.phoneLabel}
        </a>
      </li>
      <li>
        {t("email")}:{" "}
        <a href={`mailto:${STORE_CONTACT.email}`} className={linkClassName}>
          {STORE_CONTACT.email}
        </a>
      </li>
    </ul>
  );
}
