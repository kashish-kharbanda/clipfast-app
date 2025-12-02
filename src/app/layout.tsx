import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClipFast - Media Licensing Platform",
  description: "AI-powered media clip licensing and rights management",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}


