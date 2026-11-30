/** Only Google accounts on this domain may sign in (requirement FR1, UC-015). */
export const ALLOWED_EMAIL_DOMAIN = process.env.ALLOWED_EMAIL_DOMAIN ?? "iit.ac.lk";

export function isAllowedEmail(
  email: string | null | undefined,
  domain: string = ALLOWED_EMAIL_DOMAIN,
): boolean {
  if (!email) return false;
  const at = email.lastIndexOf("@");
  if (at < 1) return false;
  return email.slice(at + 1).toLowerCase() === domain.toLowerCase();
}
