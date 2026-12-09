import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { clearSignedUrls } from "../api/images";
import { SignInScreen } from "../components/layout/SignInScreen";
import type { Account } from "../module/hub";

interface AuthContextType {
  user: { id: string; email?: string };
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Standalone: shows the calendar's sign-in screen until there is a session, then the app. */
export function AuthGate({ children }: { children: ReactNode }) {
  // undefined while the stored session is being read, so the sign-in screen doesn't flash.
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, []);

  if (session === undefined) return null;
  if (!session) return <SignInScreen />;

  const signOut = async () => {
    await supabase.auth.signOut();
    // Images kept on the device (src/sw.ts) and their links belong to the account signed out.
    clearSignedUrls();
    await globalThis.caches?.delete("images-v1").catch(() => {});
  };

  return (
    <AuthContext.Provider value={{ user: { id: session.user.id, email: session.user.email }, signOut }}>
      {/* Keyed by user, so nothing from one account's session carries over to another's. */}
      <div key={session.user.id} className="contents">{children}</div>
    </AuthContext.Provider>
  );
}

/** In Rae Hub: the hub has signed in already; signing out signs out of the whole hub. */
export function HubAccount({ account, children }: { account: Account; children: ReactNode }) {
  const value = useMemo(() => ({ user: account.user, signOut: account.signOut }), [account]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthGate or HubAccount");
  return context;
};
