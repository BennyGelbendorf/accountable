export type Stage = "New" | "Qualified" | "Proposal" | "Negotiation" | "Won" | "Lost";
export type Status = "Lead" | "Qualified" | "Customer";
export type LoggedType = "note" | "call" | "email";

export type Organization = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value_cents: number;
};

export type Contact = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
};

/** Dates are plain, such as "2026-12-27". */
export type Deal = {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value_cents: number | null;
  probability: number;
  close_date: string | null;
  expected_close_date: string | null;
  position: number;
  is_late: boolean;
};

export type OrganizationPage = Organization & { contacts: Contact[]; deals: Deal[] };
export type ContactPage = Contact & { deals: Deal[] };

export type Activity = {
  id: number;
  type: LoggedType | "stage_change";
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  contact_id: number | null;
  deal_id: number | null;
  deal_name: string | null;
  contact_name: string | null;
};

export type DeleteImpact = {
  contacts_kept: number;
  deals_kept: number;
  activities_moved: number;
  activities_deleted: number;
  moved_to: string | null;
};

export type SampleData = {
  organizations: number;
  contacts: number;
  deals: number;
  activities: number;
  total: number;
  own_activities_lost: number;
};

export type Dashboard = {
  open_value_cents: number;
  expected_cents: number;
  won_this_month_cents: number;
  won_last_month_cents: number;
  overdue_count: number;
  pipeline: { stage: Stage; count: number; value_cents: number; expected_cents: number }[];
  months: { month: string; revenue_cents: number; count: number }[];
  funnel: { stage: Stage; value_cents: number }[];
  follow_ups: Activity[];
  recent: Activity[];
};
