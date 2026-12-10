import { PageHeader } from "@/components/common/PageHeader";
import { RolesTable } from "@/features/admin/settings/RolesTable";

export default function RolesSettingsPage() {
  return (
    <>
      <PageHeader
        title="Roles"
        description="Define admin roles and choose which menus each one can open."
      />
      <div className="mt-4">
        <RolesTable />
      </div>
    </>
  );
}
