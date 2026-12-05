import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaRegister from "@/components/PwaRegister";
import DarkModeToggle from "@/components/DarkModeToggle";

const BASE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.piratasdenabia.com";

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: "Piratas de Nabia | Naviera oficial a Islas Cíes y Ons desde 1998",
    template: "%s | Piratas de Nabia",
  },
  description:
    "Naviera de referencia en las Rías Baixas desde 1998. Billetes a Islas Cíes, Isla de Ons, San Simón, Ruta del Mejillón y línea Moaña-Vigo. Flota moderna, trato cercano y reserva online.",
  keywords: [
    "Piratas de Nabia",
    "barco a Islas Cíes",
    "Isla de Ons",
    "Islas Atlánticas",
    "naviera Rías Baixas",
    "Vigo",
    "Cangas",
    "Moaña",
    "Ruta del Mejillón",
    "San Simón",
    "billetes barco Cíes",
  ],
  authors: [{ name: "Piratas de Nabia" }],
  creator: "Piratas de Nabia",
  publisher: "Piratas de Nabia",
  applicationName: "Piratas de Nabia",
  alternates: {
    canonical: "/",
    languages: {
      es: "/",
      en: "/en",
      pt: "/pt",
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "Piratas de Nabia | Naviera oficial a Islas Cíes y Ons",
    description:
      "Desde 1998 navegando las Rías Baixas. Islas Cíes, Ons, San Simón y Ruta del Mejillón con la flota más moderna y trato cercano.",
    url: "/",
    siteName: "Piratas de Nabia",
    locale: "es_ES",
    type: "website",
    images: [
      {
        url: "/icon.svg",
        width: 64,
        height: 64,
        alt: "Piratas de Nabia",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Piratas de Nabia | Naviera oficial a Islas Cíes y Ons",
    description:
      "Billetes a Islas Cíes, Ons, San Simón y Ruta del Mejillón. Flota moderna y reserva online.",
    images: ["/icon.svg"],
  },
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#0a1628",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-ocean-50 text-navy-900 antialiased">
        <PwaRegister />
        {children}
        <DarkModeToggle />
      </body>
    </html>
  );
}
