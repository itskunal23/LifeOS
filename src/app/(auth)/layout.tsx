import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      <div className="hidden flex-col justify-between border-r border-line bg-sunken p-12 md:flex">
        <Logo />
        <div className="max-w-md">
          <p className="font-display text-[28px] font-semibold leading-snug">Your account keeps your lives saved.</p>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            The game saves after every action, so you can close the tab and pick up exactly where you left off. You can keep several lives going at once.
          </p>
        </div>
        <p className="text-[12.5px] text-faint">Every person and place in LifeOS is made up.</p>
      </div>
      <main className="flex flex-col items-center justify-center gap-8 p-6">
        <Logo className="md:hidden" />
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
