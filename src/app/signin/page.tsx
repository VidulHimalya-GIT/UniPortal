import { Suspense } from "react";
import { signInWithGoogle } from "@/lib/auth-actions";

type Search = Promise<{ error?: string; callbackUrl?: string }>;

export default function SignInPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense>
      <SignInCard searchParams={searchParams} />
    </Suspense>
  );
}

async function SignInCard({ searchParams }: { searchParams: Search }) {
  const { error, callbackUrl } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-8">
        <h1 className="text-2xl font-semibold text-ink">UniPortal</h1>
        <p className="mt-2 text-sm text-muted">Sign in with your IIT Google account.</p>
        {error && (
          <p role="alert" className="mt-4 rounded-md bg-danger-soft p-3 text-sm text-danger">
            Only @iit.ac.lk accounts can sign in. Try again with your IIT account.
          </p>
        )}
        <form className="mt-6" action={signInWithGoogle}>
          <input type="hidden" name="callbackUrl" value={pathOnly(callbackUrl)} />
          <button
            type="submit"
            className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-on-accent hover:bg-accent-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            Continue with Google
          </button>
        </form>
      </div>
    </main>
  );
}

/** Keep only the path of the callback URL, so sign-in can never redirect off-site. */
function pathOnly(url: string | undefined) {
  if (!url) return "/";
  try {
    const u = new URL(url, "http://x");
    return u.pathname + u.search;
  } catch {
    return "/";
  }
}
