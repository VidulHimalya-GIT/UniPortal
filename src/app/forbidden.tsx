import Link from "next/link";

export default function Forbidden() {
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-xl font-semibold">You don&apos;t have access to this page</h1>
      <p className="mt-2 text-slate-600">Ask a system admin if you need it.</p>
      <Link href="/" className="mt-4 inline-block text-sm underline">Back to home</Link>
    </main>
  );
}
