"use client";

import axios, { type AxiosError } from "axios";
import { getSession, signOut } from "next-auth/react";
import { toast } from "sonner";
import { normalizeApiError, type ApiError } from "@/types/api.types";
import { ROUTES } from "@/lib/constants";

const baseURL =
  typeof window !== "undefined"
    ? `${process.env.NEXT_PUBLIC_API_URL ?? ""}`.replace(/\/$/, "")
    : (process.env.NEXT_PUBLIC_API_URL ?? "");

export const apiClient = axios.create({
  baseURL,
  timeout: 30_000,
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.request.use(
  async (config) => {
    const session = await getSession();
    const token = session?.accessToken as string | undefined;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (err) => Promise.reject(err),
);

apiClient.interceptors.response.use(
  (res) => res,
  async (err: AxiosError) => {
    const status = err.response?.status;

    if (status === 401) {
      await signOut({ callbackUrl: ROUTES.LOGIN });
      if (typeof window !== "undefined") {
        window.location.href = ROUTES.LOGIN;
      }
      return Promise.reject(normalizeApiError(err));
    }

    // 402 = the plan's limit is reached. Tell the user and point at the plans;
    // a hard redirect threw away whatever they were typing.
    if (status === 402) {
      if (typeof window !== "undefined") {
        const pgId = window.location.pathname.split("/")[1];
        const inPropertyGroup =
          pgId &&
          ![
            "dashboard",
            "portal",
            "login",
            "forbidden",
            "select-group",
          ].includes(pgId);
        toast.error(normalizeApiError(err).message, {
          ...(inPropertyGroup
            ? {
                action: {
                  label: "View plans",
                  onClick: () => {
                    window.location.href = `/${pgId}/subscription#plans`;
                  },
                },
              }
            : {}),
        });
      }
      return Promise.reject(normalizeApiError(err));
    }

    // 403 on a plain page load means the user may not open it (for example a
    // property group that is not theirs), so show the forbidden page. A 403 on
    // an action, or a plan problem the page already explains, is left to the
    // caller to report, not turned into a page change.
    if (status === 403) {
      const code = (err.response?.data as { error?: { code?: string } })?.error
        ?.code;
      const isPageLoad = err.config?.method?.toLowerCase() === "get";
      if (
        typeof window !== "undefined" &&
        isPageLoad &&
        code !== "PLAN_ACCESS_DENIED" &&
        window.location.pathname !== "/forbidden"
      ) {
        window.location.href = "/forbidden";
      }
      return Promise.reject(normalizeApiError(err));
    }

    return Promise.reject(normalizeApiError(err));
  },
);

export function getApiError(err: unknown): ApiError {
  return normalizeApiError(err);
}
