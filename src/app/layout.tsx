import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: {
    default: "BULKBRIDGE — B2B Wholesale Marketplace",
    template: "%s | BULKBRIDGE",
  },
  description:
    "BULKBRIDGE connects verified manufacturers, wholesalers and retailers with wholesale pricing, bulk quotations, GST invoicing and order tracking.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-charcoal text-ivory antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
