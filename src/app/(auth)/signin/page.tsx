import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <>
      <h1 className="font-serif text-[34px] leading-tight">Welcome back</h1>
      <p className="mb-8 mt-1 text-[14.5px] text-muted">Pick up where you left off.</p>
      {error && (
        <p role="alert" className="mb-4 text-[13.5px] text-negative">
          That sign-in link didn&apos;t work. Try signing in with your password.
        </p>
      )}
      <AuthForm mode="signin" next={typeof next === "string" ? next : undefined} />
    </>
  );
}
