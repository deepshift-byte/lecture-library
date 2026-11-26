import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const name = process.env.NEXT_PUBLIC_SITE_NAME || "Lecture Library";

export const metadata: Metadata = {
  title: { default: name, template: `%s · ${name}` },
  description: "Lecture videos, chapter notes, quizzes and a reading library for students",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1d3a8f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
