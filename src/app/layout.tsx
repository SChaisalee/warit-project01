import type { Metadata } from "next";
import { Cormorant_Garamond, Prompt } from "next/font/google";
import "./globals.css";
import { SHARE_IMAGE, SITE_NAME, SITE_URL } from "@/lib/site";

const prompt = Prompt({
  variable: "--font-sans",
  subsets: ["latin", "thai"],
  weight: ["300", "400", "500", "600", "700"],
});

// Serif display face for the ATLAS hero title (Latin only).
const display = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const title = "Warit Biology — ติวชีวะ ม.ปลาย ออนไลน์ กับครูวริศ";
const description =
  "คอร์สชีววิทยา ม.4–6 ครบทุกบท เน้นเข้าใจ ไม่ต้องท่องจำ พร้อมตะลุยโจทย์ A-Level กับครูวริศ ฤทธิ์มานะ";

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
      className={`${prompt.variable} ${display.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
