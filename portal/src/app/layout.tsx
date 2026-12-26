import type { Metadata } from "next";
import { Archivo, Libre_Caslon_Display, Libre_Caslon_Text } from "next/font/google";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-archivo",
});

const caslonDisplay = Libre_Caslon_Display({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-caslon-display",
});

const caslonText = Libre_Caslon_Text({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-caslon-text",
});

export const metadata: Metadata = {
  title: "Cwenar Construction — Field & File Hub",
  description:
    "Internal job files, measurements, takeoffs, and Ask Cwenar field assistant for Cwenar Construction (New Hope & Bucks County, PA).",
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='12 18 76 64'%3E%3Cpath d='M32 20 H68 L69 34 H86 L76 80 H24 L14 34 H31 Z' fill='%23A9873F'/%3E%3C/svg%3E",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${caslonDisplay.variable} ${caslonText.variable}`}
    >
      <body className="min-h-screen bg-[#F7F4EE] text-[#0F1D33] antialiased selection:bg-[#16305B] selection:text-[#F7F4EE]">
        {children}
      </body>
    </html>
  );
}
