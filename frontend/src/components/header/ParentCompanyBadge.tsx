/** Parent company badge for the middle of the navbar. The logo file is public/aselus-logo.png */
export function ParentCompanyBadge() {
  return (
    <div
      className="flex shrink-0 items-center gap-3 rounded-full border border-brand/30 bg-card p-1 shadow-card lg:-translate-x-6 lg:pr-5"
      title="Aselus Enterprises Pvt. Ltd., parent company of Incarnation"
    >
      <span className="grid h-9 min-w-9 place-items-center rounded-full border border-brand/40 bg-radial from-neutral-800 to-black px-3">
        <img
          src="/aselus-logo.png"
          alt="Aselus Enterprises Pvt. Ltd."
          className="max-h-7 max-w-20 object-contain"
        />
      </span>
      <span className="hidden leading-tight lg:block">
        <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-brand">
          Parent company
        </span>
        <span className="block whitespace-nowrap text-xs font-semibold tracking-wide text-foreground">
          ASELUS ENTERPRISES PVT. LTD.
        </span>
      </span>
    </div>
  );
}
