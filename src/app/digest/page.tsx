import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { PAGE, PageHead } from "@/components/page-head";
import { DIGEST_LANGUAGES, ROLES, type DigestLanguage, type User } from "@/db/schema";
import { aiEnabled } from "@/lib/ai";
import { requireRole } from "@/lib/authz";
import { LANGUAGE_LABEL, noticesForDigest, recentDeliveries, subscriptionFor } from "@/lib/digest";
import { CHANNELS, isConfigured } from "@/lib/digest/channels";
import { summarizeNotices } from "@/lib/digest/summarize";
import { CAMPUS_TZ } from "@/lib/time";
import { DigestSettings } from "./settings-form";

export const metadata: Metadata = { title: "Notice digest" };

export default function DigestPage(props: PageProps<"/digest">) {
  return (
    <main className={PAGE}>
      <PageHead title="Notice digest">A short summary of the day&apos;s notices, in English, Sinhala or Tamil, sent to your email or WhatsApp every evening.</PageHead>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Digest searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

const STATUS = { sent: "bg-success-soft text-success", failed: "bg-danger-soft text-danger", skipped: "bg-sunken text-muted" };

async function Digest({ searchParams }: { searchParams: PageProps<"/digest">["searchParams"] }) {
  const sp = await searchParams;
  const user = await requireRole([...ROLES]);
  const sub = await subscriptionFor(user.id);
  const lang = (typeof sp.lang === "string" && (DIGEST_LANGUAGES as readonly string[]).includes(sp.lang) ? sp.lang : sub?.language ?? "en") as DigestLanguage;
  const askedWeek = sp.range === "week";
  const [today, deliveries] = await Promise.all([noticesForDigest(user, 1), recentDeliveries(user.id)]);
  const week = askedWeek || today.length === 0;
  const qs = (p: Record<string, string>) => `?${new URLSearchParams({ lang, ...(week && askedWeek ? { range: "week" } : {}), ...p })}`;
  const tab = (active: boolean) => `inline-flex items-center pointer-coarse:min-h-11 rounded-lg px-3 py-1.5 text-sm font-medium ${active ? "bg-selected text-on-selected" : "bg-surface text-ink-soft border border-line-strong hover:border-accent hover:text-accent"}`;

  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
      <section aria-labelledby="preview-h" className="panel p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="preview-h" className="panel-title">Preview</h2>
          <nav aria-label="Language" className="flex gap-2">
            {DIGEST_LANGUAGES.map((l) => (
              <Link key={l} href={qs({ lang: l })} lang={l} className={tab(l === lang)} aria-current={l === lang ? "page" : undefined}>
                {LANGUAGE_LABEL[l].native}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Notices from</span>
          <Link href={`?${new URLSearchParams({ lang })}`} className={tab(!askedWeek)} aria-current={!askedWeek ? "page" : undefined}>Today</Link>
          <Link href={`?${new URLSearchParams({ lang, range: "week" })}`} className={tab(askedWeek)} aria-current={askedWeek ? "page" : undefined}>Past week</Link>
        </div>
        {!askedWeek && today.length === 0 && <p className="mt-3 text-sm text-muted">No notices yet today, so this preview shows the past week.</p>}
        <Suspense key={`${lang}-${week}`} fallback={<PreviewSkeleton />}>
          <Preview user={user} lang={lang} days={week ? 7 : 1} />
        </Suspense>
      </section>

      <div className="grid content-start gap-5">
        <section aria-labelledby="settings-h" className="panel p-5 sm:p-6">
          <h2 id="settings-h" className="panel-title">Delivery</h2>
          <div className="mt-4">
            <DigestSettings
              value={{ enabled: sub?.enabled ?? false, channel: sub?.channel ?? "email", language: sub?.language ?? "en", phone: sub?.phone ?? null }}
              languages={DIGEST_LANGUAGES.map((l) => ({ value: l, label: l === "en" ? "English" : `${LANGUAGE_LABEL[l].native} (${LANGUAGE_LABEL[l].name})` }))}
              channels={Object.values(CHANNELS).map((c) => ({ value: c.id, label: c.label, ready: isConfigured(c) }))}
            />
          </div>
        </section>

        <section aria-labelledby="history-h" className="panel p-5 sm:p-6">
          <h2 id="history-h" className="panel-title">Recent digests</h2>
          {deliveries.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nothing sent yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {deliveries.map((d) => (
                <li key={d.id} className="py-2.5 text-sm">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className={`rounded px-1.5 py-0.5 text-xs font-semibold capitalize ${STATUS[d.status]}`}>{d.status}</span>
                    <span className="font-medium">{CHANNELS[d.channel].label} · {LANGUAGE_LABEL[d.language].name}</span>
                    <span className="text-xs text-muted">{d.sentAt.toLocaleString("en-GB", { timeZone: CAMPUS_TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                  </p>
                  {d.error && <p className="mt-1 text-xs text-muted">{d.error}</p>}
                  {!d.error && d.noticeCount > 0 && <p className="mt-1 text-xs text-muted">{d.noticeCount} {d.noticeCount === 1 ? "notice" : "notices"}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

async function Preview({ user, lang, days }: { user: User; lang: DigestLanguage; days: number }) {
  const notices = await noticesForDigest(user, days);
  if (notices.length === 0) return <p className="mt-5 rounded-lg bg-sunken p-4 text-sm text-muted">No notices in this period, so there&apos;s nothing to summarise.</p>;
  const summary = await summarizeNotices(notices, lang);
  return (
    <>
      <div className="mt-5 border-t border-line pt-5">
        <p className="text-xs font-semibold text-muted">
          {summary.ai ? `AI summary of ${notices.length} ${notices.length === 1 ? "notice" : "notices"}` : `${notices.length} ${notices.length === 1 ? "notice" : "notices"}`}
        </p>
        <div lang={summary.ai ? lang : "en"} className="mt-2 whitespace-pre-line max-w-[68ch] text-base leading-relaxed text-ink">{summary.text}</div>
      </div>
      {!summary.ai && (
        <p className="mt-3 text-sm text-muted">
          {aiEnabled() ? "The AI summary isn't available right now, so this is the plain list." : "AI summaries and translation switch on once an administrator adds an AI key. Until then this is the plain list in English."}
        </p>
      )}
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold text-accent">The notices it covers</summary>
        <ul className="mt-2 divide-y divide-line">
          {notices.map((n) => (
            <li key={n.id} className="py-3">
              <p className="font-semibold">{n.title}</p>
              <p className="mt-0.5 text-ink-soft">{n.body}</p>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}

function PreviewSkeleton() {
  return (
    <div className="mt-5 border-t border-line pt-5" aria-busy="true">
      <p className="text-sm text-muted">Writing the summary…</p>
      <div className="mt-3 grid gap-2" aria-hidden="true">
        {[90, 75, 82, 60].map((w) => <div key={w} className="h-3 animate-pulse rounded bg-sunken motion-reduce:animate-none" style={{ width: `${w}%` }} />)}
      </div>
    </div>
  );
}
