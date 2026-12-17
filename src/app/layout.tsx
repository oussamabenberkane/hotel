import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Aqua Hotel — Votre séjour commence ici", description: "Découvrez des séjours uniques et une expérience hôtelière plus simple en Algérie." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="fr"><body>{children}</body></html>; }
