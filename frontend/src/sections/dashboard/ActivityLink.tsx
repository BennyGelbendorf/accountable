import { Link } from "react-router";
import type { Activity } from "../../api/types";

/** A link to the deal or contact an activity was logged on. */
export function ActivityLink({ activity: { deal_id, deal_name, contact_id, contact_name } }: { activity: Activity }) {
  const [to, name] = deal_id ? [`/deals/${deal_id}`, deal_name] : [`/contacts/${contact_id}`, contact_name];
  return (
    <Link to={to} className="text-link hover:underline">
      {name}
    </Link>
  );
}
