import { Suspense, type CSSProperties } from "react";
import Image from "next/image";
import { signInWithGoogle } from "@/lib/auth-actions";

type Search = Promise<{ error?: string; callbackUrl?: string }>;

const line = (i: number) => ({ "--i": i }) as CSSProperties;

export default function SignInPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="flex flex-col justify-between gap-12 bg-night p-8 text-white sm:p-12 lg:p-16">
        <div className="flex w-fit items-center gap-3 rounded-lg bg-white px-3 py-2.5">
          <Image src="/iit-logo.png" alt="" width={34} height={40} priority className="h-10 w-auto" />
          <span className="text-xs font-bold leading-tight tracking-[0.06em] text-ink">
            INFORMATICS<br />INSTITUTE OF<br /><span className="text-accent">TECHNOLOGY</span>
          </span>
        </div>
        <div className="max-w-2xl">
          <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
            <span className="reveal-line"><span style={line(0)}>Your timetable,</span></span>{" "}
            <span className="reveal-line"><span style={line(1)}>modules and notices,</span></span>{" "}
            <span className="reveal-line"><span style={line(2)} className="text-gold">in one place.</span></span>
          </h1>
          <p className="fade-late mt-6 max-w-md text-lg leading-relaxed text-night-ink">
            UniPortal is the IIT student intranet. Today&apos;s classes, coming deadlines and notices for your programme, kept up to date every morning.
          </p>
        </div>
        <p className="border-t border-night-line pt-6 text-xs text-night-muted">© Informatics Institute of Technology, Sri Lanka</p>
      </section>

      <section className="order-first flex items-center justify-center bg-canvas p-6 sm:p-12 lg:order-none">
        <Suspense>
          <SignInCard searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}

async function SignInCard({ searchParams }: { searchParams: Search }) {
  const { error, callbackUrl } = await searchParams;
  return (
    <div className="fade-late w-full max-w-md rounded-xl border border-line bg-surface p-8 shadow-[var(--shadow-lift)]">
      <h2 className="font-display text-3xl font-bold tracking-[-0.02em] text-ink">Sign in to UniPortal</h2>
      <p className="mt-2 text-sm text-muted">Use your IIT Google account.</p>
      {error && (
        <p role="alert" className="mt-5 rounded-lg border border-danger-line bg-danger-soft p-3 text-sm text-danger">
          Only @iit.ac.lk accounts can sign in. Try again with your IIT account.
        </p>
      )}
      <form className="mt-6" action={signInWithGoogle}>
        <input type="hidden" name="callbackUrl" value={pathOnly(callbackUrl)} />
        <button type="submit" className="btn h-12 w-full text-[0.9375rem]">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 rounded-full bg-white p-0.5">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
          Continue with Google
        </button>
      </form>
      <p className="mt-6 border-t border-line pt-5 text-sm text-muted">
        Staff and students sign in the same way. Your role decides what you see.
      </p>
    </div>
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
