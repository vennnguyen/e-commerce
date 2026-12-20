import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InfoPage, infoPageMetadata } from "@/components/support/info-page";
import { SUPPORT_SLUGS } from "@/components/support/support-pages";

type Props = { params: Promise<{ slug: string }> };

async function pageOf({ params }: Props) {
  const { slug } = await params;
  return SUPPORT_SLUGS.find((known) => known === slug) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return infoPageMetadata(await pageOf(props));
}

export default async function SupportTopicPage(props: Props) {
  return <InfoPage page={await pageOf(props)} />;
}
