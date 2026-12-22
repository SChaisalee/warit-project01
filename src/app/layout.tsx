import type { Metadata } from "next";
// Fonts are self-hosted from npm (@fontsource) instead of next/font/google, so
// a Vercel build never has to reach Google Fonts (a failed fetch there once
// broke a deploy). Each weight file declares every subset with its
// unicode-range, so browsers only download the Thai / Latin parts they use.
import "@fontsource/prompt/300.css";
import "@fontsource/prompt/400.css";
import "@fontsource/prompt/500.css";
import "@fontsource/prompt/600.css";
import "@fontsource/prompt/700.css";
// Serif display face for the ATLAS hero title (Latin only).
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/700.css";
import "./globals.css";
import { SHARE_IMAGE, SITE_NAME, SITE_URL } from "@/lib/site";

const title = "Warit Biology — ติวชีวะ ม.ปลาย ออนไลน์ กับพี่ปลื้ม";
const description =
  "คอร์สชีววิทยา ม.4–6 ครบทุกบท เน้นเข้าใจ ไม่ต้องท่องจำ พร้อมตะลุยโจทย์ A-Level กับพี่ปลื้ม วริศ ฤทธิ์มานะ";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  // Link previews in LINE / Facebook / X.
  openGraph: {
    type: "website",
    locale: "th_TH",
    siteName: SITE_NAME,
    title,
    description,
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [SHARE_IMAGE.url],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      data-scroll-behavior="smooth"
      // the home page's inline script sets the trail's random start on <html>
      suppressHydrationWarning
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
