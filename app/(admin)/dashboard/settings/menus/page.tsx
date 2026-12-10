import { PageHeader } from "@/components/common/PageHeader";
import { MenusTable } from "@/features/admin/settings/MenusTable";

export default function MenusSettingsPage() {
  return (
    <>
      <PageHeader
        title="Menus"
        description="Manage the navigation items that roles can be granted."
      />
      <div className="mt-4">
        <MenusTable />
      </div>
    </>
  );
}
