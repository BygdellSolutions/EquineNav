import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n/language";
import { PUBLIC } from "@/lib/i18n/public";
import { browserLanguage } from "@/lib/i18n/server";

// Bundled with the repository (app/fonts, SIL OFL): no font service is contacted at build or run time.
const sans = localFont({
  variable: "--font-sans-local",
  display: "swap",
  src: [
    { path: "./fonts/NotoSans-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/NotoSans-Bold.ttf", weight: "700", style: "normal" },
  ],
});

// Inter (SIL OFL, variable weight, Latin) is the face people see; Noto Sans stays as the fallback for letters Inter's Latin file lacks.
const inter = localFont({ variable: "--font-inter", display: "swap", src: "./fonts/Inter-latin-wght.woff2", weight: "100 900" });

export async function generateMetadata(): Promise<Metadata> {
  return { title: "EquineNav", description: PUBLIC[await browserLanguage()].metaDescription };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const language = await browserLanguage();
  return (
    <html
      lang={language}
      className={`${inter.variable} ${sans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <LanguageProvider language={language}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
