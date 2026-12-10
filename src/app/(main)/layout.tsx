import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SkyBackdrop } from "@/components/layout/SkyBackdrop";
import { HillsDivider } from "@/components/sections/HillsDivider";
import { HideOnLearn } from "@/components/layout/HideOnLearn";
import { AuthProvider } from "@/lib/auth-context";
import { ProfileGate } from "@/components/auth/ProfileGate";

// ATLAS theme: every page sits on one continuous sky → mint gradient that
// ends in rolling hills flowing into the footer. The negative margin tucks
// the gradient under the (transparent-at-top) sticky navbar.
const SKY_GRADIENT =
  "linear-gradient(180deg, #8ED3F5 0px, #B9E5FA 420px, #DDF3FB 820px, #E8F8F1 1250px, #EDFBF3 1700px)";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <ProfileGate />
      <Navbar />
      <main
        className="relative isolate flex flex-1 flex-col -mt-16 pt-16"
        style={{ background: SKY_GRADIENT }}
      >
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
