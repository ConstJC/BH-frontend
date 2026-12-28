"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { use, useState } from "react";
import { PaidFeatureGate } from "@/components/common/PaidFeatureGate";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/EmptyState";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { useProperties } from "@/features/landlord/hooks/useProperties";
import { useMyOrgRole } from "@/features/landlord/hooks/useMembers";
import { Field } from "@/features/landlord/utilities/fields";
import { ReadingsTab } from "@/features/landlord/utilities/ReadingsTab";
import { ChargesTab } from "@/features/landlord/utilities/ChargesTab";
import { SetupTab } from "@/features/landlord/utilities/SetupTab";
import { ThisMonthTab } from "@/features/landlord/utilities/ThisMonthTab";
import { QuickSetup } from "@/features/landlord/utilities/QuickSetup";

type Tab = "month" | "setup" | "advanced";
type AdvancedTab = "readings" | "charges" | "setup";

export default function UtilitiesPage({
  params,
}: {
  params: Promise<{ pgId: string }>;
}) {
  const { pgId } = use(params);
  const { data: properties, isLoading } = useProperties(pgId);
  const role = useMyOrgRole(pgId);
  const [picked, setPicked] = useState("");
  const [tab, setTab] = useState<Tab>("month");
  const [advanced, setAdvanced] = useState<AdvancedTab>("readings");
  const propertyId = picked || properties?.[0]?.id || "";
  const canManage = role === "OWNER" || role === "ADMIN";

  // Staff only read meters; everything else is for the owner and admins.
  const tabs: Array<{ key: Tab; label: string }> = [
    { key: "month", label: "This month" },
    ...(canManage
      ? [
          { key: "setup" as const, label: "Set up" },
          { key: "advanced" as const, label: "Advanced" },
        ]
      : []),
  ];
  const advancedTabs: Array<{ key: AdvancedTab; label: string }> = [
    { key: "readings", label: "Readings" },
    { key: "charges", label: "Charges" },
    { key: "setup", label: "Rooms and rates" },
  ];

  return (
    <>
      <PageHeader
        title="Utilities"
        description="Each month: read the meters, check the charges, bill them with rent."
      />

      <div className="mt-6 max-w-5xl space-y-4">
        <PaidFeatureGate
          pgId={pgId}
          permission="UTILITY_READING_VIEW"
          feature="Utility metering"
          availableFrom="the Basic plan and above"
        >
          {isLoading ? (
            <TableSkeleton />
          ) : !propertyId ? (
            <EmptyState
              title="No properties yet"
              description="Add a property before setting up utilities."
            />
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <Field label="Property">
                  <OptionSelect
                    value={propertyId}
                    onChange={(event) => setPicked(event.target.value)}
                  >
                    {properties!.map((property) => (
                      <option key={property.id} value={property.id}>
                        {property.propertyName}
                      </option>
                    ))}
                  </OptionSelect>
                </Field>
                <div className="flex gap-2">
                  {tabs.map((item) => (
                    <Button
                      key={item.key}
                      variant={tab === item.key ? "default" : "outline"}
                      onClick={() => setTab(item.key)}
                    >
                      {item.label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Keyed by property so half-typed values never cross over. */}
              <div key={propertyId} className="space-y-4">
                {tab === "month" && (
                  <ThisMonthTab
                    pgId={pgId}
                    propertyId={propertyId}
                    canManage={canManage}
                    role={role}
                    onSetup={() => setTab("setup")}
                    onAdvanced={() => {
                      setAdvanced("charges");
                      setTab("advanced");
                    }}
                  />
                )}
                {tab === "setup" && canManage && (
                  <QuickSetup
                    pgId={pgId}
                    propertyId={propertyId}
                    onDone={() => setTab("month")}
                  />
                )}
                {tab === "advanced" && canManage && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {advancedTabs.map((item) => (
                        <Button
                          key={item.key}
                          size="sm"
                          variant={
                            advanced === item.key ? "default" : "outline"
                          }
                          onClick={() => setAdvanced(item.key)}
                        >
                          {item.label}
                        </Button>
                      ))}
                    </div>
                    {advanced === "readings" && (
                      <ReadingsTab
                        pgId={pgId}
                        propertyId={propertyId}
                        canManage={canManage}
                      />
                    )}
                    {advanced === "charges" && (
                      <ChargesTab
                        pgId={pgId}
                        propertyId={propertyId}
                        role={role}
                      />
                    )}
                    {advanced === "setup" && (
                      <SetupTab pgId={pgId} propertyId={propertyId} />
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </PaidFeatureGate>
      </div>
    </>
  );
}
