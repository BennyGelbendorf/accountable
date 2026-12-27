// Sample records and drawing helpers used by all three mockups.
// Every figure on screen is worked out from these records, using the rules in docs/spec.md.
const TODAY = "2026-12-27";
const STAGES = [
  { name: "New", fill: "#06D6A0", ink: "#04745A", p: 10 },
  { name: "Qualified", fill: "#FFC145", ink: "#8A5A00", p: 25 },
  { name: "Proposal", fill: "#F78C6B", ink: "#A8432A", p: 50 },
  { name: "Negotiation", fill: "#118AB2", ink: "#0D6F90", p: 75 },
  { name: "Won", fill: "#073B4C", ink: "#073B4C", p: 100 },
  { name: "Lost", fill: "#4A6B78", ink: "#4A6B78", p: 0 },
];
const OPEN = STAGES.slice(0, 4);

// name, organization, stage, value, close date, probability set by hand or stage lost from
const DEALS = [
  ["Warehouse shelving", "Tidewater Supply", "New", 18200, "2027-03-05"],
  ["Office fit-out", "Harbor & Finch", "New", 12400, "2027-01-22"],
  ["Fleet tracking trial", "Northgate Haulage", "New", 9500, "2026-12-18"],
  ["Website refresh", "Kestrel Bakery", "New", 6800, "2027-02-03"],
  ["Annual service plan", "Juniper Dental", "New", null, "2027-02-17"],
  ["Security upgrade", "Pinecrest Schools", "Qualified", 31000, "2027-02-26"],
  ["Booking system", "Alder Street Clinic", "Qualified", 22000, "2027-01-29"],
  ["Staff training", "Brightwell Care", "Qualified", 14600, "2027-01-15"],
  ["Spring catalog", "Marlow Textiles", "Qualified", 8750, "2026-12-22"],
  ["Support contract", "Lumen Optics", "Proposal", 36000, "2026-12-31"],
  ["Kitchen equipment", "Copper Kettle", "Proposal", 27500, "2027-01-08"],
  ["Cold storage unit", "Orchard Foods", "Proposal", 24300, "2027-01-20"],
  ["Packaging redesign", "Fenwick Tea", "Proposal", 19800, "2026-12-15"],
  ["Multi-site rollout", "Greenfield Gyms", "Negotiation", 48000, "2027-01-05", 80],
  ["Solar panels", "Whitford Farm", "Negotiation", 42500, "2027-01-12"],
  ["Print management", "Calder Legal", "Negotiation", 15900, "2026-12-23"],
  ["Delivery van lease", "Northgate Haulage", "Won", 22500, "2026-12-21"],
  ["Reception refit", "Alder Street Clinic", "Won", 19400, "2026-12-09"],
  ["Shop lighting", "Lumen Optics", "Won", 17300, "2026-11-19"],
  ["Payroll setup", "Brightwell Care", "Won", 12600, "2026-11-05"],
  ["Playground repair", "Pinecrest Schools", "Won", 28400, "2026-10-27"],
  ["Oven replacement", "Kestrel Bakery", "Won", 15200, "2026-10-14"],
  ["Label printing", "Orchard Foods", "Won", 11900, "2026-10-02"],
  ["Gym flooring", "Greenfield Gyms", "Won", 24000, "2026-09-16"],
  ["Archive scanning", "Calder Legal", "Won", 10500, "2026-09-04"],
  ["Irrigation parts", "Whitford Farm", "Won", 12300, "2026-08-20"],
  ["Tea tins", "Fenwick Tea", "Won", 9900, "2026-08-06"],
  ["Loading ramp", "Tidewater Supply", "Won", 18600, "2026-07-15"],
  ["Patio seating", "Copper Kettle", "Won", 14500, "2026-06-24"],
  ["Fabric samples", "Marlow Textiles", "Won", 13700, "2026-06-11"],
  ["Meeting room desks", "Harbor & Finch", "Won", 6200, "2026-06-03"],
  ["X-ray room signs", "Juniper Dental", "Won", 21000, "2026-05-19"],
  ["Care home bedding", "Brightwell Care", "Won", 8900, "2026-05-07"],
  ["Sports hall sound", "Pinecrest Schools", "Won", 12800, "2026-03-18"],
  ["Pallet racking", "Tidewater Supply", "Won", 11300, "2026-03-05"],
  ["Lens cabinets", "Lumen Optics", "Won", 16200, "2026-02-17"],
  ["Menu boards", "Copper Kettle", "Won", 7500, "2026-02-04"],
  ["Office chairs", "Calder Legal", "Won", 9400, "2026-01-21"],
  ["Route planner", "Northgate Haulage", "Lost", 26000, "2026-12-11", "Negotiation"],
  ["Online ordering", "Kestrel Bakery", "Lost", 13500, "2026-11-24", "Proposal"],
  ["Showroom refit", "Marlow Textiles", "Lost", 34000, "2026-10-08", "Proposal"],
  ["Phone system", "Harbor & Finch", "Lost", 8200, "2026-08-13", "Qualified"],
  ["Greenhouse heaters", "Whitford Farm", "Lost", 17600, "2026-05-28", "Qualified"],
].map(([name, org, stage, value, date, extra]) => {
  const p = typeof extra === "number" ? extra : STAGES.find((s) => s.name === stage).p;
  const open = OPEN.some((s) => s.name === stage);
  return { name, org, stage, value, date, p, open, late: open && date < TODAY,
    reached: stage === "Lost" ? extra : stage, expected: ((value || 0) * p) / 100 };
});

// what to do, record, due date, person
const FOLLOWUPS = [
  ["Send the revised quote", "Packaging redesign", "2026-12-16", "Priya Nair"],
  ["Call about contract terms", "Print management", "2026-12-21", "Owen Calder"],
  ["Ask who signs off the budget", "Spring catalog", "2026-12-22", "Elena Marlow"],
  ["Check the trial went well", "Fleet tracking trial", "2026-12-24", "Sam Okafor"],
  ["Confirm the renewal price", "Support contract", "2026-12-27", "Ruth Adler"],
  ["Agree the installation date", "Multi-site rollout", "2026-12-29", "Marcus Greene"],
  ["Share two customer references", "Booking system", "2026-12-30", "Dr. Mei Lin"],
  ["Visit to measure the kitchen", "Kitchen equipment", "2027-01-04", "Tom Barlow"],
  ["Send the solar survey", "Solar panels", "2027-01-06", "Hana Whitford"],
  ["Introduce the training lead", "Staff training", "2027-01-08", "Lucy Brightwell"],
  ["Call to book a site visit", "Warehouse shelving", "2027-01-12", "Joel Pratt"],
].map(([what, deal, due, who]) => ({ what, deal, due, who, state: due < TODAY ? "overdue" : due === TODAY ? "today" : "soon" }));

const ACTIVITY = [
  ["Stage change", "Moved from Proposal to Negotiation", "Multi-site rollout", "2026-12-26"],
  ["Call", "Marcus wants all four sites open by March", "Multi-site rollout", "2026-12-26"],
  ["Email", "Sent the renewal terms for 2027", "Support contract", "2026-12-24"],
  ["Note", "Prefers the larger unit if it fits the yard", "Cold storage unit", "2026-12-23"],
  ["Stage change", "Moved from Negotiation to Won", "Delivery van lease", "2026-12-21"],
  ["Call", "Talked through the lease and agreed the price", "Delivery van lease", "2026-12-21"],
  ["Email", "Asked for two references", "Booking system", "2026-12-18"],
  ["Note", "School board meets in the last week of January", "Security upgrade", "2026-12-17"],
  ["Stage change", "Moved from New to Qualified", "Staff training", "2026-12-16"],
  ["Call", "Left a message with the office", "Print management", "2026-12-15"],
].map(([type, text, deal, date]) => ({ type, text, deal, date }));

const MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
const value = (d) => (d.value === null ? "No value" : usd(d.value));
const day = (iso) => `${MON[+iso.slice(5, 7) - 1]} ${+iso.slice(8)}`;
const daysLate = (iso) => Math.round((Date.parse(TODAY) - Date.parse(iso)) / 864e5);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const dueText = (f) => f.state === "today" ? "Due today" : f.state === "overdue" ? plural(daysLate(f.due), "day") + " overdue" : day(f.due);
const sum = (list, f) => list.reduce((t, x) => t + (f(x) || 0), 0);
const inStage = (s) => DEALS.filter((d) => d.stage === s);

const openDeals = DEALS.filter((d) => d.open);
const T = {
  open: sum(openDeals, (d) => d.value), expected: sum(openDeals, (d) => d.expected),
  late: openDeals.filter((d) => d.late).length,
  overdue: FOLLOWUPS.filter((f) => f.state === "overdue").length,
  months: MON.map((label, i) => {
    const won = inStage("Won").filter((d) => +d.date.slice(5, 7) === i + 1);
    return { label, won: sum(won, (d) => d.value), count: won.length };
  }),
  stages: STAGES.map((s) => {
    const deals = inStage(s.name);
    return { ...s, deals, count: deals.length, value: sum(deals, (d) => d.value), expected: sum(deals, (d) => d.expected) };
  }),
};
T.wonNow = T.months[11].won;
T.wonBefore = T.months[10].won;
T.funnel = STAGES.slice(0, 5).map((s, i) => ({ ...s, reached: sum(DEALS.filter((d) => STAGES.findIndex((x) => x.name === d.reached) >= i), (d) => d.value) }));

// Charts are drawn at the real width of their box, so text never stretches.
function lineChart(box, h) {
  const w = box.clientWidth, L = 44, R = 14, top = 26, B = 26, max = 60000, m = T.months;
  const x = (i) => L + (i * (w - L - R)) / 11, y = (v) => top + (h - top - B) * (1 - v / max);
  const peak = m.reduce((a, b, i) => (b.won > m[a].won ? i : a), 0);
  box.innerHTML = `<svg width="${w}" height="${h}" role="img" aria-label="Revenue won by month">
    ${[0, 20000, 40000, 60000].map((v) => `<path d="M${L} ${y(v)}H${w - R}" stroke="#E3EAEC"/><text x="${L - 10}" y="${y(v) + 4}" text-anchor="end">${v ? `$${v / 1000}k` : "$0"}</text>`).join("")}
    <polyline points="${m.map((d, i) => `${x(i)},${y(d.won)}`).join(" ")}" fill="none" stroke="#118AB2" stroke-width="2.5" stroke-linejoin="round"/>
    ${m.map((d, i) => `<circle cx="${x(i)}" cy="${y(d.won)}" r="4.5" fill="#118AB2" stroke="#fff" stroke-width="2"/>
      <text x="${x(i)}" y="${h - 6}" text-anchor="middle">${d.label}</text>
      <rect x="${x(i) - 18}" y="0" width="36" height="${h}" fill="transparent" data-tip="${d.label} 2026: ${usd(d.won)} won"/>`).join("")}
    ${[peak, 11].map((i) => `<text class="mark" x="${x(i)}" y="${y(m[i].won) - 12}" text-anchor="${i === 11 ? "end" : "middle"}">${usd(m[i].won)}</text>`).join("")}</svg>`;
}
function barChart(box, h) {
  const w = box.clientWidth, L = 24, B = 26, top = 14, m = T.months, step = (w - L) / 12, bw = Math.min(26, step * 0.6);
  const y = (v) => top + (h - top - B) * (1 - v / 3);
  box.innerHTML = `<svg width="${w}" height="${h}" role="img" aria-label="Deals won by month">
    ${[0, 1, 2, 3].map((v) => `<path d="M${L} ${y(v)}H${w}" stroke="#E3EAEC"/><text x="${L - 10}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("")}
    ${m.map((d, i) => { const cx = L + step * (i + 0.5), t = y(d.count), b = y(0);
      return `${d.count ? `<path d="M${cx - bw / 2} ${b}V${t + 4}q0-4 4-4h${bw - 8}q4 0 4 4V${b}z" fill="#06D6A0"/>` : ""}
      <text x="${cx}" y="${h - 6}" text-anchor="middle">${step < 30 ? d.label[0] : d.label}</text>
      <rect x="${cx - step / 2}" y="0" width="${step}" height="${h}" fill="transparent" data-tip="${d.label} 2026: ${plural(d.count, "deal")} won"/>`; }).join("")}</svg>`;
}

const NAV = [
  ["Dashboard", "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z"],
  ["Organizations", "M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2"],
  ["Contacts", "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6"],
  ["Deals", "M3 8h18v12H3zM9 8V4h6v4M3 13h18"],
  ["Pipeline", "M4 4h4v16H4zM10 4h4v11h-4zM16 4h4v7h-4z"],
];
const nav = () => NAV.map(([n, d]) => `<a class="nav" href="${n === "Pipeline" ? "#pipeline" : n === "Dashboard" ? "#dashboard" : "#"}" data-nav="${n.toLowerCase()}">
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg><span>${n}</span></a>`).join("");

// Shows the dashboard or the pipeline, depending on the address: #dashboard or #pipeline.
function start(drawCharts) {
  const show = () => {
    const page = location.hash === "#pipeline" ? "pipeline" : "dashboard";
    document.querySelectorAll("[data-page]").forEach((el) => (el.hidden = el.dataset.page !== page));
    document.querySelectorAll("[data-nav]").forEach((a) => a.dataset.nav === page ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    if (page === "dashboard") drawCharts();
  };
  const tip = document.body.appendChild(Object.assign(document.createElement("div"), { id: "tip", hidden: true }));
  addEventListener("mousemove", (e) => {
    const el = e.target.closest?.("[data-tip]");
    tip.hidden = !el;
    if (!el) return;
    tip.textContent = el.dataset.tip;
    tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + "px";
    tip.style.top = e.clientY + 16 + "px";
  });
  addEventListener("hashchange", show);
  addEventListener("resize", show);
  document.fonts.ready.then(show);
  show();
}
