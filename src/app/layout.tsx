
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ITIA-smart TV | Intelligent Television",
  description:
    "Discover education, business, technology, science and entertainment on ITIA-smart TV.",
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
