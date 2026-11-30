import { Suspense } from "react";
import { auth, signOut } from "@/auth";

async function WhoAmI() {
  const session = await auth();
  return (
    <p className="mt-6 text-slate-700">
      Signed in as {session?.user?.email} ({session?.user?.role ?? "student"}).
    </p>
  );
}

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">UniPortal</h1>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/signin" });
          }}
        >
          <button className="text-sm text-slate-600 underline">Sign out</button>
        </form>
      </header>
      <Suspense fallback={<p className="mt-6 text-slate-400">Loading…</p>}>
        <WhoAmI />
      </Suspense>
      <p className="mt-2 text-sm text-slate-500">Dashboard, timetable and modules arrive in the next steps.</p>
    </main>
  );
}
