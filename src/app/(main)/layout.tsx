import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SkyBackdrop } from "@/components/layout/SkyBackdrop";
import { HillsDivider } from "@/components/sections/HillsDivider";
import { HideOnLearn } from "@/components/layout/HideOnLearn";
import { AuthProvider } from "@/lib/auth-context";
import { ProfileGate } from "@/components/auth/ProfileGate";

// Every page sits on one continuous background (from the art theme,
// lib/theme.ts, drawn by SkyBackdrop) that ends in a strip flowing into the
// footer. The negative margin tucks the background under the sticky navbar.
export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <ProfileGate />
      <Navbar />
      <main className="relative isolate flex flex-1 flex-col -mt-16 pt-16">
        <SkyBackdrop />
        <div className="flex-1">{children}</div>
        <HideOnLearn>
          <HillsDivider />
        </HideOnLearn>
      </main>
      <HideOnLearn>
        <Footer />
      </HideOnLearn>
    </AuthProvider>
  );
}
