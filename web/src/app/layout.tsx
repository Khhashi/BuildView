import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell/AppShell";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-sans-condensed/latin-500.css";
import "@fontsource/ibm-plex-sans-condensed/latin-600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "BuildView",
    template: "%s | BuildView",
  },
  description:
    "View 3D building models, find design clashes and review changes before construction.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
