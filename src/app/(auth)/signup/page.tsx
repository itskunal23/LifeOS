import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <>
      <h1 className="font-serif text-[34px] leading-tight">Create your account</h1>
      <p className="mb-8 mt-1 text-[14.5px] text-muted">Next you&apos;ll make your character. Your email is only used to sign you in.</p>
      <AuthForm mode="signup" />
    </>
  );
}
