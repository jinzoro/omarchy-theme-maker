import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Omarchy Theme Maker",
  description:
    "Design an Omarchy theme visually, validate every generated file, preview it, apply it, and export it.",
  applicationName: "Omarchy Theme Maker",
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#0a0b0d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
