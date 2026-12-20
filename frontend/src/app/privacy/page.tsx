import { InfoPage, infoPageMetadata } from "@/components/support/info-page";

export const generateMetadata = () => infoPageMetadata("privacy");

export default function Page() {
  return <InfoPage page="privacy" />;
}
