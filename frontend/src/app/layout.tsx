import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OFlow",
  description: "Business management and analytics, made clear.",
  icons: {
    icon: "/logo.jpg",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
