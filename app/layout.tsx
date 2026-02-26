import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Taskboard — Opgavestyring",
  description: "Simpel opgavestyring for dit team",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="da">
      <body>{children}</body>
    </html>
  );
}
