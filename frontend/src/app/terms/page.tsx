import { InfoPage, infoPageMetadata } from "@/components/support/info-page";

export const generateMetadata = () => infoPageMetadata("terms");

export default function Page() {
  return <InfoPage page="terms" />;
}
