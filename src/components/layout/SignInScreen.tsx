import { FormEvent, useState } from "react";
import { supabase } from "../../lib/supabase";
import { Button } from "../ui/Button";

const inputClass =
  "w-full bg-gray-800/80 text-white text-sm px-3 py-2 rounded-md border border-white/15 " +
  "focus:outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400 placeholder:text-gray-500";

/** Email and password sign-in. Accounts are created in the Supabase dashboard; sign-up is off. */
export function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    setIsSigningIn(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    // On success the auth listener swaps this screen for the app.
    if (error) setError(error.message);
    setIsSigningIn(false);
  };

  return (
    <div className="min-h-[calc(100dvh-var(--cal-frame-top))] flex items-center justify-center p-4">
      <form
        onSubmit={signIn}
        className="w-full max-w-sm flex flex-col gap-4 p-6 rounded-xl bg-gray-900/90 border border-white/10 shadow-xl"
      >
        <h1 className="text-lg font-semibold text-white">Sign in</h1>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-gray-300">Email</span>
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            className={inputClass}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-gray-300">Password</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={e => setPassword(e.target.value)}
            className={inputClass}
          />
        </label>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <Button type="submit" color="success" disabled={isSigningIn}>
          {isSigningIn ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}
