import { AppShell } from "@/components/layout/app-shell";
import { DataProvider } from "@/lib/data-store";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider>
      <AppShell>{children}</AppShell>
    </DataProvider>
  );
}
