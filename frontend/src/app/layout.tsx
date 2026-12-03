import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fieldhouse | Tournament Management",
  description: "A clear view of your tournaments, fixtures, and results.",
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
