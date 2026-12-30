# Dashboard

Part of the [spec](../spec.md). The rules for stages, late deals and expected revenue are in [deals.md](deals.md). What "today" means is in [records.md](records.md).

## Contents

- **R26. Headline figures:** open pipeline, expected revenue, revenue won this month (compared with last month), and overdue follow-ups (with how late the oldest is).
- **R27. Revenue won:** line chart by month, for the last 12 months including this one. The best month and this month have their amounts written on the chart, or only the best month if the two would overlap.
- **R28. Deals won:** bar chart of the count, over the same months. A deal counts in the month of its close date, and months with no wins show as zero.
- **R29. Open pipeline:** number of deals, value and expected revenue for each open stage. Each stage links to the pipeline.
- **R30. Sales funnel:** the value that reached New, Qualified, Proposal, Negotiation and Won, with a sentence saying how much of the value that entered the pipeline has been won. A deal counts in its current stage and every one before it; a lost deal counts up to the stage it was lost from, or New if it was created as Lost. It covers open deals and those closed in the same 12 months as the charts.
- **R31. Follow-ups:** everything not done, whoever added it, overdue first, then by date. It shows the first 8 and a "Show all" control. Each links to its record and can be marked done there. One due today is "Due today", not overdue. A contact named here has their picture or initials beside the name ([avatars.md](avatars.md)).
- **R32. Recent activity:** the latest 10 entries that have already happened, including stage changes, each linked to its record and with the name of who added it. A contact named here has their picture or initials too.
- **R33.** The figures cover the whole team. Tooltips on the charts, the open pipeline and the funnel give exact figures. The dashboard is up to date each time it is opened or the window regains focus, and so is every other screen.

## Look

- **Dashboard, top to bottom:** the open pipeline as the largest figure, with the other three headline figures beside it; a band of the four open stages, each as wide as its value, with its deals and expected revenue underneath; revenue won and deals won; follow-ups and recent activity; the sales funnel.
- **Sales funnel:** centered, from New at the top to Won at the bottom. Each stage is as wide at the top as the value that reached it, and narrows to the width of the next. The name and value are written inside, or beside the shape when it is too narrow to hold them.
- **Stages with no value:** a stage in the band keeps enough width to show its name and value, even at $0.
