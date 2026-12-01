import { DM_Sans, Lora } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import Header from "@/components/Header";

const lora = Lora({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["italic", "normal"],
});
const dmSans = DM_Sans({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["100", "400", "500", "600"],
});

export const metadata = {
  title: "Intervix",
  description:
    "AI-powered interview platform for realistic mock interviews, smart feedback, and interview preparation.",
};

export default function RootLayout({ children }) {
  return (
    <ClerkProvider appearance={{
      theme:dark
    }}>
      <html lang="en" suppressHydrationWarning>
        <body className={`${lora.variable} ${dmSans.variable} font-sans`}>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <Header/>
            <main className="min-h-screen">{children}</main>
            {/* Footer */}
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
