import {
  focusManager,
  keepPreviousData,
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ApiError, request, requestPicture, type Method } from "./client";
import type {
  Activity,
  Contact,
  ContactPage,
  Dashboard,
  Deal,
  DeleteImpact,
  Me,
  Organization,
  OrganizationPage,
  SampleData,
  SearchResults,
} from "./types";

// By default TanStack Query notices only a tab being hidden and shown. People may
// have two windows side by side, so moving between those counts too.
focusManager.setEventListener((changed) => {
  const refresh = () => changed();
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    window.removeEventListener("focus", refresh);
    document.removeEventListener("visibilitychange", refresh);
  };
});

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // By default it waits silently while offline. This way the request fails, and the screen says so.
        networkMode: "always",
        retry: (failures, error) =>
          failures < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
        retryDelay: 300,
      },
      mutations: { networkMode: "always" },
    },
  });
}

/** Loads a path such as `/contacts/5`. Its parts are the key, so `["contacts"]` covers them all. */
const useGet = <T>(path: string) => useQuery({ queryKey: keyOf(path), queryFn: () => request<T>("GET", path) });
const keyOf = (path: string) => path.split("/").slice(1);

export const useOrganizations = () => useGet<Organization[]>("/organizations");
export const useOrganization = (id: string) => useGet<OrganizationPage>(`/organizations/${id}`);
export const useContacts = () => useGet<Contact[]>("/contacts");
export const useContact = (id: string) => useGet<ContactPage>(`/contacts/${id}`);
export const useDeals = () => useGet<Deal[]>("/deals");
export const useDeal = (id: string) => useGet<Deal>(`/deals/${id}`);
export const useTimeline = (of: "contacts" | "deals", id: number) => useGet<Activity[]>(`/${of}/${id}/timeline`);
export const useDashboard = () => useGet<Dashboard>("/dashboard");
export const useMe = () => useGet<Me>("/me");
export const useSampleData = () => useGet<SampleData>("/sample-data");

/** Asked for each time a confirmation opens, never remembered. */
export const useDeleteImpact = (path: string, enabled: boolean) =>
  useQuery({
    queryKey: ["delete-impact", path],
    queryFn: () => request<DeleteImpact>("GET", `${path}/delete-impact`),
    enabled,
    gcTime: 0,
  });

/** Searches every name. While it waits for an answer it gives the one before, as placeholder data. */
export const useSearch = (text: string) =>
  useQuery({
    queryKey: ["search", text],
    queryFn: () => request<SearchResults>("GET", `/search?q=${encodeURIComponent(text)}`),
    enabled: text !== "",
    placeholderData: keepPreviousData,
    gcTime: 0,
  });

const PICTURE = "picture";
export type PictureSize = "avatar" | "thumbnail";

/**
 * A contact's picture, kept until its version changes or the person signs out. It never goes out of date:
 * a changed picture has a new version, so it is asked for as another one. That one also takes the place of
 * the older ones, because a list from before the change can still ask for them.
 */
export function usePicture(id: number, version: string, size: PictureSize, enabled: boolean) {
  const client = useQueryClient();
  return useQuery({
    queryKey: [PICTURE, id, size, version],
    queryFn: async () => {
      const askedAt = Date.now();
      const picture = await requestPicture(`/contacts/${id}/${size}`);
      client.setQueriesData<string>(
        // One that arrived while this was on its way may be newer
        { queryKey: [PICTURE, id, size], predicate: ({ state }) => state.dataUpdatedAt < askedAt },
        (older) => older && picture,
      );
      return picture;
    },
    enabled,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

type Change = { method: Exclude<Method, "GET">; path: string; body?: unknown };

/** Saves a change, then refreshes whatever is on screen: records are linked, so most changes show in several places. */
export function useSave<T = unknown>() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, body }: Change) => request<T>(method, path, body),
    onSuccess: (_answer, { method, path }) => {
      const [kind, id] = keyOf(path);
      // A deleted record may still be on screen for a moment. Asking for it again would fail.
      const isGone = (key: readonly unknown[]) => method === "DELETE" && key[0] === kind && key[1] === id;
      void client.invalidateQueries({
        predicate: ({ queryKey }) => !["delete-impact", PICTURE].includes(String(queryKey[0])) && !isGone(queryKey),
      });
      void client.invalidateQueries({ predicate: (query) => isGone(query.queryKey), refetchType: "none" });
    },
  });
}
