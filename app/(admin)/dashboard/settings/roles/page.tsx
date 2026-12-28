import { PageHeader } from "@/components/common/PageHeader";
import { RolesTable } from "@/features/admin/settings/RolesTable";

export default function RolesSettingsPage() {
  return (
    <>
      <PageHeader
        title="Team roles"
        description="Roles for the RentHub team, such as Support or Finance. Each role sets which admin screens open and what the person can do there. A person can hold more than one role and gets everything they allow, combined."
      />
      <div className="mt-4">
        <RolesTable />
      </div>
    </>
  );
}
