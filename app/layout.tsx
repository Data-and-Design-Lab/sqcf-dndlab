import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SQCF",
  description: "SQCF Foundation Website by Data & Design Lab",
};

// Applies the visitor's saved theme before the first paint, so a light-mode visitor never sees a
// dark flash. Dark is the default. Key shared with app/components/ThemeToggle.js.
const themeScript = `try{if(localStorage.getItem("sqcf-theme")==="light")document.documentElement.classList.add("light")}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: the theme script changes <html>'s class before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={inter.className}>{children}</body>
    </html>
  );
}
