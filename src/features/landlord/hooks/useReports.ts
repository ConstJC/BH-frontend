"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { landlordApi, type ReportKind } from "@/lib/api/landlord.api";
import { landlordKeys } from "./landlord-keys";

export function useReports(pgId: string, months: number, enabled = true) {
  return useQuery({
    queryKey: landlordKeys.reports(pgId, months),
    queryFn: () => landlordApi.getReports(pgId, months),
    enabled: !!pgId && enabled,
    staleTime: 60_000,
  });
}

export function useDownloadReport(pgId: string, months: number) {
  return useMutation({
    mutationFn: (report: ReportKind) =>
      landlordApi.downloadReport(pgId, report, months),
    onError: (error: unknown) => {
      // A 402 already shows its own "View plans" toast.
      if (
        (error as { response?: { status?: number } }).response?.status === 402
      )
        return;
      toast.error("The export could not be downloaded. Please try again.");
    },
  });
}
