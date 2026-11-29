import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZENTRA AI — Merchant Dashboard & Vyapar Copilot",
  description:
    "Voice-first shopkeeper operations, inventory, Khata credit book, expense tracker, and profit analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#FAFAF7] text-[#18181B] antialiased font-sans selection:bg-[#FFCCBC] selection:text-[#18181B]">
        {children}
      </body>
    </html>
  );
}
