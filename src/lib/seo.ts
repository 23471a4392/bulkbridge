import type { Metadata } from "next";

export const SITE_NAME = "BULKBRIDGE";
export const DEFAULT_TITLE = "BULKBRIDGE — B2B Wholesale Marketplace";
export const DEFAULT_DESCRIPTION =
  "BULKBRIDGE connects verified manufacturers, wholesalers and retailers with wholesale pricing, bulk quotations, GST invoicing and order tracking.";

/** Resolves a safe canonical site URL for Next.js metadataBase without throwing on malformed env values. */
export function getSiteUrl(rawUrl = process.env.NEXT_PUBLIC_SITE_URL): URL {
  const candidate = (rawUrl ?? "").trim();
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed;
      }
    } catch {
      /* fall through to localhost fallback */
    }
  }
  return new URL("http://localhost:3000");
}

/** Builds structured Next.js page metadata with OpenGraph and Twitter cards. */
export function buildSiteMetadata(options?: {
  title?: string;
  description?: string;
  path?: string;
}): Metadata {
  const description = options?.description?.trim() || DEFAULT_DESCRIPTION;
  const titleText = options?.title?.trim();

  return {
    metadataBase: getSiteUrl(),
    title: titleText
      ? `${titleText} | ${SITE_NAME}`
      : {
          default: DEFAULT_TITLE,
          template: `%s | ${SITE_NAME}`,
        },
    description,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: titleText ? `${titleText} | ${SITE_NAME}` : DEFAULT_TITLE,
      description,
      url: options?.path || "/",
    },
    twitter: {
      card: "summary_large_image",
      title: titleText ? `${titleText} | ${SITE_NAME}` : DEFAULT_TITLE,
      description,
    },
  };
}
