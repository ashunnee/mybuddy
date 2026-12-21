
import { useState } from "react";

type AuthScreenProps = {
  onLogin: (email: string, password: string) => Promise<unknown>;
  onRegister: (email: string, password: string) => Promise<unknown>;
};

export function AuthScreen({ onLogin, onRegister }: AuthScreenProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      if (isRegister) {
        await onRegister(email, password);
      } else {
        await onLogin(email, password);
      }
    } catch {
      setError("Authentication failed. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-line bg-panel p-8 shadow-sm"
      >
        <p className="mb-2 text-sm font-semibold text-accent">MYBUDDY</p>
        <h1 className="font-serif text-3xl">
          {isRegister ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mb-8 mt-2 text-sm text-muted">
          Your AI co-founder workspace.
        </p>

        <label className="mb-2 block text-sm">Email</label>
        <input
          className="mb-5 w-full rounded-lg border border-line bg-white p-3"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label className="mb-2 block text-sm">Password</label>
        <input
          className="mb-4 w-full rounded-lg border border-line bg-white p-3"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={6}
          required
        />

        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

        <button
          disabled={busy}
          className="w-full rounded-lg bg-accent p-3 font-medium text-white disabled:opacity-50"
        >
          {busy ? "Please wait..." : isRegister ? "Create account" : "Sign in"}
        </button>

        <button
          type="button"
          className="mt-5 w-full text-sm text-accent"
          onClick={() => {
            setIsRegister(!isRegister);
            setError("");
          }}
        >
          {isRegister
            ? "Already have an account? Sign in"
            : "New to Mybuddy? Create an account"}
        </button>
      </form>
    </main>
  );
}
