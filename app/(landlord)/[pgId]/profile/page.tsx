import { PageHeader } from "@/components/common/PageHeader";
import { ProfileCard } from "@/features/profile/ProfileCard";

// Deliberately absent from PlanGate's route list: your own account details are
// not a subscription feature, so every plan can open this page.
export default function LandlordProfilePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="My Profile"
        description="Your account information."
        className="sm:flex-col sm:items-center sm:text-center"
      />
      <div className="mt-6">
        <ProfileCard />
      </div>
    </div>
  );
}
