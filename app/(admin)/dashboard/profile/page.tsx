import { PageHeader } from "@/components/common/PageHeader";
import { ProfileCard } from "@/features/profile/ProfileCard";

export default function ProfilePage() {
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
