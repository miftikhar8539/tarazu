import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import "./globals.css";

const anton = localFont({ src: "../fonts/anton.woff2", variable: "--anton", weight: "400", display: "swap" });
const archivo = localFont({ src: "../fonts/archivo.woff2", variable: "--archivo", weight: "100 900", display: "swap" });

const about = "A small ERP for shops and wholesalers: stock, invoices, payments and an admin panel, built with Next.js and PostgreSQL.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "https://tarazu-erp.vercel.app"),
  title: { default: "Tarazu: stock, invoices and payments that add up", template: "%s | Tarazu" },
  description: about,
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: "Tarazu", title: "Tarazu: stock, invoices and payments that add up", description: about, url: "./" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#1c2e6e" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Every page is made per request, because the security header carries a new one-time code each time.
  await connection();
  return (
    <html lang="en" className={`${anton.variable} ${archivo.variable}`}>
      <body><a className="skip" href="#main">Skip to the content</a>{children}</body>
    </html>
  );
}
