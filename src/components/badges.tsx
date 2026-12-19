export function InactiveBadge() {
  return (
    <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
      Nonaktif
    </span>
  );
}

export function StockValue({ stock }: { stock: number }) {
  if (stock === 0) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="font-semibold tabular-nums">0</span>
        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          Habis
        </span>
      </span>
    );
  }
  return <span className="font-semibold tabular-nums">{stock.toLocaleString("id-ID")}</span>;
}
