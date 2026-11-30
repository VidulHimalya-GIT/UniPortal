import Link from "next/link";
import { PAGE } from "@/components/page-head";

export default function Forbidden() {
  return (
    <main className={PAGE}>
      <div className="page-head max-w-2xl">
        <h1>You don&apos;t have access to this page</h1>
        <p className="mt-2 text-muted">Ask a system admin if you need it.</p>
        <Link href="/" className="btn mt-5">Back to the dashboard</Link>
      </div>
    </main>
  );
}
