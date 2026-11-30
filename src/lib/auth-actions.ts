"use server";

import { signIn, signOut } from "@/auth";

/** Only allow same-site relative paths as the post-sign-in destination. */
function safeRedirect(target: FormDataEntryValue | null) {
  const t = typeof target === "string" ? target : "";
  try {
    const u = new URL(t, "http://x");
    if (u.origin === "http://x") return u.pathname + u.search;
  } catch {}
  return "/";
}

export async function signInWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: safeRedirect(formData.get("callbackUrl")) });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/signin" });
}
