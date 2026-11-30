"use client";

import { useActionState, useState } from "react";
import type { DigestChannel, DigestLanguage } from "@/db/schema";
import { saveDigest, type DigestState } from "./actions";

type Props = {
  value: { enabled: boolean; channel: DigestChannel; language: DigestLanguage; phone: string | null };
  languages: { value: DigestLanguage; label: string }[];
  channels: { value: DigestChannel; label: string; ready: boolean }[];
};

export function DigestSettings({ value, languages, channels }: Props) {
  const [state, action, pending] = useActionState<DigestState, FormData>(saveDigest, {});
  const [channel, setChannel] = useState<DigestChannel>(value.channel);
  const current = channels.find((c) => c.value === channel);
  return (
    <form action={action} className="grid gap-4">
      <label className="flex items-center gap-2.5 text-sm font-medium">
        <input type="checkbox" name="enabled" defaultChecked={value.enabled} className="size-4 accent-[var(--accent)]" />
        Send me the digest every evening
      </label>

      <fieldset className="grid gap-2">
        <legend className="text-xs font-medium text-muted">Send it by</legend>
        <div className="flex flex-wrap gap-2">
          {channels.map((c) => (
            <label key={c.value} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${channel === c.value ? "border-accent bg-accent-soft text-accent" : "border-line-strong"}`}>
              <input type="radio" name="channel" value={c.value} checked={channel === c.value} onChange={() => setChannel(c.value)} className="accent-[var(--accent)]" />
              {c.label}
            </label>
          ))}
        </div>
        {current && !current.ready && <p className="text-xs text-warn">{current.label} sending isn&apos;t switched on yet. Your choice is saved and starts working once it is.</p>}
      </fieldset>

      {channel === "whatsapp" && (
        <label className="grid gap-1 text-xs font-medium text-muted">
          WhatsApp number
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={value.phone ?? ""} placeholder="+94771234567" required aria-describedby="phone-help" className="field" />
          <span id="phone-help" className="font-normal">International format, starting with +94.</span>
        </label>
      )}

      <label className="grid gap-1 text-xs font-medium text-muted">
        Language
        <select name="language" defaultValue={value.language} className="field">
          {languages.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
        </select>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button className="btn" name="intent" value="save" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        <button className="btn-quiet" name="intent" value="test" disabled={pending}>Send me one now</button>
      </div>
      <p role="status" aria-live="polite" className={`min-h-5 text-sm ${state.error ? "text-danger" : "text-success"}`}>{state.error ?? state.ok}</p>
    </form>
  );
}
