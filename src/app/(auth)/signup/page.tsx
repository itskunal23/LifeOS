import { AuthForm } from "@/components/auth-form";
import { startAsGuest } from "@/app/actions";

export const metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <>
      <h1 className="text-[30px] font-bold leading-tight tracking-tight">Create your account</h1>
      <p className="mb-6 mt-1 text-[15px] text-muted">Next you&apos;ll make your character. It takes about a minute.</p>
      <AuthForm mode="signup" />
      <form action={startAsGuest} className="mt-2 border-t border-line pt-3 text-center">
        <button type="submit" className="min-h-11 text-[14.5px] font-medium text-accent">
          Play without an account
        </button>
      </form>
    </>
  );
}
