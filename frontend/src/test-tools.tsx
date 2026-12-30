import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { createQueryClient } from "./api/queries";
import type { Activity, Contact, Dashboard, Deal, Organization } from "./api/types";
import { MessageProvider } from "./shared/messages";

export const added = { created_at: "2026-03-03T12:00:00Z", added_by: "Jane Smith", last_changed_by: null };

type Answer = { status?: number; body: unknown };
export type Sent = { method: string; path: string; body: unknown };

/** Answers requests from a list such as `{ "GET /deals": [...] }`. Returns the changes that were sent. */
export function fakeBackend(answers: Record<string, unknown | (() => Answer | Promise<Answer>)>) {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const path = url.replace(/^\/api/, "");
    if (method !== "GET") sent.push({ method, path, body: init.body ? JSON.parse(init.body as string) : undefined });
    const answer = answers[`${method} ${path}`];
    if (answer === undefined) throw new Error(`Unexpected request: ${method} ${path}`);
    const { status = 200, body } = typeof answer === "function" ? await answer() : { body: answer };
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  });
  return sent;
}

/** The address on the page of a picture that `fakeBackend` answers with. */
export const addressOf = (picture: unknown) => `data:image/webp;base64,${btoa(JSON.stringify(picture))}`;

export function show(content: ReactNode, at = "/") {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MessageProvider>
        <MemoryRouter initialEntries={[at]}>{content}</MemoryRouter>
      </MessageProvider>
    </QueryClientProvider>,
  );
}

let lastId = 0;

export const makeOrganization = (values: Partial<Organization> = {}): Organization => ({
  id: ++lastId,
  name: "Acme",
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value_cents: 0,
  ...added,
  ...values,
});

export const makeContact = (values: Partial<Contact> = {}): Contact => ({
  id: ++lastId,
  name: "Ann",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "Lead",
  avatar_version: null,
  ...added,
  ...values,
});

export const makeDeal = (values: Partial<Deal> = {}): Deal => ({
  id: ++lastId,
  name: "Desks",
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  contact_avatar_version: null,
  stage: "New",
  value_cents: null,
  probability: 10,
  close_date: null,
  expected_close_date: null,
  position: 0,
  is_late: false,
  ...added,
  ...values,
});

export const makeActivity = (values: Partial<Activity> = {}): Activity => ({
  id: ++lastId,
  type: "note",
  description: "Spoke",
  occurred_at: "2026-05-01T10:00:00Z",
  follow_up_date: null,
  done: false,
  contact_id: 1,
  deal_id: null,
  deal_name: null,
  with_contact_id: 1,
  contact_name: "Ann",
  contact_avatar_version: null,
  ...added,
  ...values,
});

export const emptyDashboard: Dashboard = {
  open_value_cents: 0,
  expected_cents: 0,
  won_this_month_cents: 0,
  won_last_month_cents: 0,
  overdue_count: 0,
  pipeline: (["New", "Qualified", "Proposal", "Negotiation"] as const).map((stage) => ({
    stage,
    count: 0,
    value_cents: 0,
    expected_cents: 0,
  })),
  months: Array.from({ length: 12 }, (_, index) => ({
    month: `2026-${String(index + 1).padStart(2, "0")}-01`,
    revenue_cents: 0,
    count: 0,
  })),
  funnel: (["New", "Qualified", "Proposal", "Negotiation", "Won"] as const).map((stage) => ({ stage, value_cents: 0 })),
  follow_ups: [],
  recent: [],
};
