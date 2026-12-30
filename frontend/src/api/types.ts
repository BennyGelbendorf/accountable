export type Stage = "New" | "Qualified" | "Proposal" | "Negotiation" | "Won" | "Lost";
export type Status = "Lead" | "Qualified" | "Customer";
export type LoggedType = "note" | "call" | "email";

/** Who added a record or activity, and who last changed it, if anyone has. Times are UTC. */
export type Authorship = { created_at: string; added_by: string; last_changed_by: string | null };

export type Organization = Authorship & {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value_cents: number;
};

export type Contact = Authorship & {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
  /** New each time the picture changes, and null when there is none. */
  avatar_version: string | null;
};

/** Dates are plain, such as "2026-12-27". */
export type Deal = Authorship & {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  contact_avatar_version: string | null;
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

export type Activity = Authorship & {
  id: number;
  type: LoggedType | "stage_change";
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  contact_id: number | null;
  deal_id: number | null;
  deal_name: string | null;
  /** Who it is with: the contact, or the deal's main contact. */
  with_contact_id: number | null;
  contact_name: string | null;
  contact_avatar_version: string | null;
};

export type Me = { name: string; initials: string; email: string };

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

/** A search result. A contact also has its organization and picture, and a deal its organization and stage. */
export type Found = {
  id: number;
  name: string;
  organization_name?: string | null;
  avatar_version?: string | null;
  stage?: Stage;
};
export type SearchResults = Record<"organizations" | "contacts" | "deals", { total: number; results: Found[] }>;
