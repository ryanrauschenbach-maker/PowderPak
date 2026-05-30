import { useEffect } from "react";
import { useRouter } from "next/router";
import { useSession, signIn } from "next-auth/react";

export default function Home() {
  const router = useRouter();
  const { data: session, status } = useSession();
  useEffect(() => {
    if (status === "loading") return;
    if (!session) signIn("google");
    else router.replace("/command-center");
  }, [status, session, router]);
  return (
    <div style={{
      minHeight: "100vh", background: "#06060A", color: "#9CA3AF",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Inter, sans-serif"
    }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: "0.15em", color: "#FFF", marginBottom: 12 }}>
          POWDERPAK <span style={{ color: "#00B4FF" }}>/</span> OPS
        </div>
        <div style={{ fontSize: 12, letterSpacing: "0.2em", textTransform: "uppercase" }}>
          {status === "loading" ? "Loading…" : !session ? "Redirecting to sign-in…" : "Opening dashboard…"}
        </div>
      </div>
    </div>
  );
}
