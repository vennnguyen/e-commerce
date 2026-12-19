import { getTranslations } from "next-intl/server";

const BRANDS = [
  "Apple", "Samsung", "Sony", "Dell", "ASUS", "LG", "HP", "Lenovo", "Intel",
  "NVIDIA", "AMD", "Razer", "Logitech", "Corsair", "Xiaomi", "Huawei", "MSI",
  "Acer", "Bose", "Sennheiser", "JBL", "SteelSeries",
];

/** Endless strip of brand names (CSS animation, paused for reduced motion). */
export async function BrandMarquee() {
  const t = await getTranslations("home");

  return (
    <section
      aria-label={t("brands")}
      className="marquee-mask overflow-hidden border-y border-border bg-background py-10"
    >
      <div className="marquee-track flex w-max">
        {[0, 1].map((copy) => (
          <ul
            key={copy}
            aria-hidden={copy === 1 || undefined}
            className="flex shrink-0 items-center gap-16 pr-16"
          >
            {BRANDS.map((brand) => (
              <li
                key={brand}
                className="whitespace-nowrap font-display text-2xl font-bold text-foreground/20"
              >
                {brand}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </section>
  );
}
