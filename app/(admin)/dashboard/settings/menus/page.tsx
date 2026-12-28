import { PageHeader } from "@/components/common/PageHeader";
import { MenusTable } from "@/features/admin/settings/MenusTable";

export default function MenusSettingsPage() {
  return (
    <>
      <PageHeader
        title="Admin menus"
        description="The admin screens a team role can be given. This is not the same as the menus a subscription plan includes for landlords."
      />
      <div className="mt-4">
        <MenusTable />
      </div>
    </>
  );
}
