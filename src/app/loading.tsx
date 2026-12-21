import { Loading } from "@/components/ui";

export default function RootLoading() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-[1400px] items-center justify-center px-4 py-16 lg:px-8">
      <Loading label="Loading BULKBRIDGE…" />
    </main>
  );
}
