import { PropertyGroupProvider } from "@/hooks/usePropertyGroup";
import { AppShell } from "@/components/layout/AppShell";
import { SubscriptionNotice } from "@/features/landlord/subscription/SubscriptionNotice";

export default async function PropertyGroupLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ pgId: string }>;
}) {
  const { pgId } = await params;
  return (
    <PropertyGroupProvider pgId={pgId}>
      <AppShell pgId={pgId} isAdmin={false} title="BHouse">
        <SubscriptionNotice pgId={pgId} />
        {children}
      </AppShell>
    </PropertyGroupProvider>
  );
}
