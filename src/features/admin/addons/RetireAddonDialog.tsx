"use client";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useSetAddonActive } from "@/features/admin/hooks/useAdminAddons";
import type { AddonCatalog } from "@/types/domain.types";

/**
 * Retiring, not deleting.
 *
 * Unit assignments and past invoice lines reference the catalog row that
 * produced them. Retiring takes it out of every picker while leaving that
 * history readable; a restore puts it back.
 */
export function RetireAddonDialog({
  addon,
  onClose,
}: {
  addon: AddonCatalog | null;
  onClose: () => void;
}) {
  const { mutate: setActive, isPending } = useSetAddonActive();
  const retiring = addon?.isActive !== false;

  return (
    <ConfirmDialog
      open={!!addon}
      onOpenChange={(open) => !open && onClose()}
      onConfirm={() =>
        setActive(
          { id: addon!.id, isActive: !retiring },
          { onSuccess: onClose },
        )
      }
      title={retiring ? "Retire Add-on" : "Restore Add-on"}
      description={
        retiring
          ? `Retire "${addon?.name}"? It disappears from the pickers landlords ` +
            "choose from. Units already charged for it keep the charge, and past " +
            "invoices are untouched."
          : `Restore "${addon?.name}" to the catalog? Landlords will be able to ` +
            "assign it to units again."
      }
      confirmLabel={retiring ? "Retire" : "Restore"}
      variant={retiring ? "destructive" : "default"}
      loading={isPending}
    />
  );
}
