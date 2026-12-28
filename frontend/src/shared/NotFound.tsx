import { Link } from "react-router";

/** For an unknown address, or a record that has been deleted. */
export function NotFound({
  what = "page",
  to = "/",
  back = "Go to the dashboard",
}: {
  what?: string;
  to?: string;
  back?: string;
}) {
  return (
    <div className="grid min-h-[70vh] place-content-center text-center">
      <h1 className="text-[28px]">We can't find that {what}</h1>
      <p className="mt-2 mb-6 text-soft">It may have been deleted, or the address may be wrong.</p>
      <Link to={to} className="justify-self-center rounded-[9px] bg-ink px-4 py-2.5 font-semibold text-on-ink">
        {back}
      </Link>
    </div>
  );
}
