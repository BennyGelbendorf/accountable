import { Link } from "react-router";
import type { Activity } from "../../api/types";
import { Avatar } from "../../shared/Avatar";

/** The thumbnail of the contact an activity is with, to go before their name. */
export const ContactThumbnail = ({
  activity: { with_contact_id, contact_name, contact_avatar_version },
}: {
  activity: Activity;
}) =>
  with_contact_id !== null &&
  contact_name !== null && (
    <Avatar id={with_contact_id} name={contact_name} version={contact_avatar_version} size="small" />
  );

/** A link to the deal or contact an activity was logged on. */
export function ActivityLink({ activity }: { activity: Activity }) {
  const { deal_id, deal_name, contact_id, contact_name } = activity;
  const [to, name] = deal_id ? [`/deals/${deal_id}`, deal_name] : [`/contacts/${contact_id}`, contact_name];
  return (
    <>
      {!deal_id && <ContactThumbnail activity={activity} />}
      <Link to={to} className="text-link hover:underline">
        {name}
      </Link>
    </>
  );
}
