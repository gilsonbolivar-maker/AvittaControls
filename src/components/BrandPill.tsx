export function BrandPill() {
  return (
    <div
      className="inline-flex items-center gap-2.5 rounded-full border border-purple-500/75 bg-[#15111B] px-4 py-2 text-[12px] leading-none text-neutral-200"
      aria-label="Pixel Nexo — Desenvolvimento Digital"
    >
      <span
        className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400"
        aria-hidden="true"
      />
      <span>
        <strong className="font-semibold text-white">Pixel Nexo</strong>
        <span className="mx-1.5 text-neutral-400">—</span>
        <span className="text-neutral-300">Desenvolvimento Digital</span>
      </span>
    </div>
  );
}
