import { AuthForm } from "@/components/auth-form";
import { AccountEntryLayout } from "@/components/account-entry-layout";
import { getServerEnv } from "@/lib/env";
import { safeInternalPath } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AccountEntryLayout title="Create an account" description="We’ll email you a link to verify your address before you can sign in.">
    <AuthForm mode="register" redirectTo={safeInternalPath(typeof next === "string" ? next : undefined)} siteKey={getServerEnv().NEXT_PUBLIC_TURNSTILE_SITE_KEY} />
  </AccountEntryLayout>;
}
