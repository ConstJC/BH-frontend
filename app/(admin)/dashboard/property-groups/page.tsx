import { PageHeader } from "@/components/common/PageHeader";
import { CreatePropertyGroupButton } from "@/features/admin/landlords/CreatePropertyGroupSheet";
import { LandlordsTable } from "@/features/admin/landlords/LandlordsTable";

export default function AdminPropertyGroupsPage() {
  return (
    <>
      <PageHeader
        title="Property Groups"
        description="All property groups. View details and suspend/reactivate accounts."
        action={<CreatePropertyGroupButton />}
      />
      <div className="mt-4">
        <LandlordsTable />
      </div>
    </>
  );
}
