import Link from "next/link";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Save your progress" };

export default function SaveProgressPage() {
  return (
    <>
      <h1 className="font-display text-[30px] font-semibold leading-tight">Save your progress</h1>
      <p className="mb-8 mt-2 text-[14.5px] leading-relaxed text-muted">
        This is optional. Right now your lives are kept in this browser only. Add an email and password if you want them on other devices or safe from a cleared browser.
      </p>
      <AuthForm mode="save" />
      <p className="mt-6 text-center text-[13.5px] text-muted">
        <Link href="/play" className="text-accent hover:underline">
          Keep playing as a guest
        </Link>
      </p>
    </>
  );
}
