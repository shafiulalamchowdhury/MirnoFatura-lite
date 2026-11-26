import type { Metadata } from "next";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import { listProfiles } from "@/lib/db/profiles";
import { getActiveProfileId } from "@/lib/active-profile";
import { WorkspaceShell } from "@/components/WorkspaceShell";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "MirnoFatura (Lite)",
  description:
    "Private offline invoicing software for macOS and Windows with ZATCA Phase 1 QR codes and bilingual PDF export.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const profiles = listProfiles();
  const activeProfileId = await getActiveProfileId(profiles);

  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <WorkspaceShell profiles={profiles} activeProfileId={activeProfileId}>
          {children}
        </WorkspaceShell>
      </body>
    </html>
  );
}
