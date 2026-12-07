import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-6 py-24">
      <p className="eyebrow">Not found</p>
      <h1 className="mt-2 font-serif text-[34px] leading-tight">This page isn&apos;t part of anyone&apos;s story.</h1>
      <Link href="/play" className="mt-6 inline-block text-[14.5px] text-accent hover:underline">
        Back to your lives
      </Link>
    </div>
  );
}
