"use client";

import { PageHeader } from "@/components/common/PageHeader";
import { TeamPanel } from "@/features/landlord/team/TeamPanel";
import { usePropertyGroup } from "@/hooks/usePropertyGroup";

export default function LandlordSettingsPage() {
  const { pgId } = usePropertyGroup();
  return (
    <>
      <PageHeader
        title="Settings"
        description="Invite your team and choose what each person can work on"
      />
      <TeamPanel pgId={pgId} />
    </>
  );
}
