import { Loading } from "@/components/ui";

export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-10 lg:px-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-graphite-3 bg-graphite/60"
          />
        ))}
      </div>
      <div className="rounded-2xl border border-graphite-3 bg-graphite/40 p-6">
        <Loading label="Loading workspace…" />
      </div>
    </div>
  );
}
