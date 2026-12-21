import type { Metadata } from "next";
import { Alata, Instrument_Sans, Spline_Sans_Mono } from "next/font/google";
import "./globals.css";

const alata = Alata({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-alata",
});

const instrumentSans = Instrument_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-instrument-sans",
});

const splineMono = Spline_Sans_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-spline-mono",
});

export const metadata: Metadata = {
  title: "My 2027 – Official Voting Portal",
  description:
    "Private star-based voting platform for My 2027 – Make It Happen Night.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${alata.variable} ${instrumentSans.variable} ${splineMono.variable}`}
    >
      <body className="min-h-screen bg-navy-void text-ink antialiased selection:bg-star-gold/30 selection:text-star-light">
        {children}
      </body>
    </html>
  );
}
