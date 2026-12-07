/** A row of chips under a tab's title: jump straight to the part you came for instead of scrolling past the rest. */
export function JumpBar({ items }: { items: { id: string; label: string }[] }) {
  if (items.length < 2) return null;
  return (
    <nav aria-label="Sections" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {items.map((i) => (
        <a key={i.id} href={`#${i.id}`} className="btn-paper flex min-h-11 shrink-0 items-center rounded-full px-4 text-[14px]">
          {i.label}
        </a>
      ))}
    </nav>
  );
}
