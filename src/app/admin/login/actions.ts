"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export async function authenticate(_prevState: string | undefined, formData: FormData): Promise<string | undefined> {
  const email = String(formData.get("email") || "");
  const password = String(formData.get("password") || "");
  const callbackUrl = String(formData.get("callbackUrl") || "");

  const redirectTo = /^\/admin(\/|\?|$)/.test(callbackUrl) ? callbackUrl : "/admin";

  try {
    await signIn("credentials", { email, password, redirectTo });
  } catch (err) {
    if (err instanceof AuthError) {
      switch (err.type) {
        case "CredentialsSignin":
          return "The email or password is not right. After many wrong tries, wait a minute and try again.";
        default:
          return "Something went wrong. Please try again.";
      }
    }
    // signIn's redirect throws a special Next.js redirect error — let it propagate.
    throw err;
  }
}
