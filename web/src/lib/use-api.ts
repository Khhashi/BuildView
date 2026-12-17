"use client";

import { useMemo } from "react";
import { apiToken } from "./auth-client";
import { apiUrl } from "./env";
import { findingsApi, type FindingsApi } from "./findings-api";

/** The API client for the signed-in person. Tests pass their own. */
export function useApi(given?: FindingsApi): FindingsApi {
  return useMemo(
    () => given ?? findingsApi({ baseUrl: apiUrl(), getToken: apiToken }),
    [given],
  );
}
