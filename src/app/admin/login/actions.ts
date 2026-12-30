"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export async function authenticate(_prevState: string | undefined, formData: FormData): Promise<string | undefined> {
  const email = String(formData.get("email") || "");
  const password = String(formData.get("password") || "");
  const callbackUrl = String(formData.get("callbackUrl") || "");

  // Return to /admin/login so the Server Component can redirect by role,
  // unless an explicit safe /staff or /admin callback URL was requested.
  const hasSafeTarget = /^\/(admin|staff)(\/|\?|$)/.test(callbackUrl) && !/^\/(admin|staff)\/login/.test(callbackUrl);
  const redirectTo = hasSafeTarget
    ? `/admin/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
    : "/admin/login";

  try {
    await signIn("credentials", { email, password, redirectTo });
  } catch (err) {
    if (err instanceof AuthError) {
      switch (err.type) {
        case "CredentialsSignin":
          return "The email or password is not right. After repeated wrong tries, the account locks for 15 minutes.";
        default:
          return "Something went wrong. Please try again.";
      }
    }
    // signIn's redirect throws a special Next.js redirect error.
    throw err;
  }
}
