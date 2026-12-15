import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Arbre de Noël CIPREL 2026 — Suivi Cars & Présences",
  description: "Pointage Aller/Retour des enfants et accompagnateurs par car",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
