# Spec: Accountable

What Accountable is and does today: a short summary of the whole product, with an index of the files in `docs/specs/` that hold the detail, one for each area. Together they are the authority on the product. A change that alters the product updates the files it affects too.

The stack is in `docs/TECH_STACK.md`. How to run the app is in `docs/STATUS.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system. Today it is a complete sales CRM that a small team shares on the web: a private Salesforce that does the everyday essentials really well. Everyone signs in and works on the same records, and each record shows who added it. It will grow into a full Business OS, including ERP.

**Who it's for:** the owner of a small business and the few people who sell with them, who use Accountable every day in place of a spreadsheet. They are busy and not technical, so adding a record is quick and what needs doing next is easy to see.

**Five sections:**

- **Dashboard**, the landing page: how sales are going, and what needs doing next.
- **Organizations**: the companies we do business with.
- **Contacts**: the people we deal with. A lead is a contact with the Lead status, so there is no separate list of leads. Each has a picture, or their initials, to make them easy to recognize.
- **Deals**: the potential sales, with their stage, value and close date.
- **Pipeline**: the deals as cards on a board, one column per stage.

On every page, a search box in the top bar finds any organization, contact or deal, and a menu under the person's initials holds the theme and signing out.

It should feel sharp, modern and professional. The dashboard and the pipeline get the most polish; the other sections are complete and solid.

### Not included

- Roles and permissions: everyone who signs in can do everything
- A sign-up page, a password reset, magic links, or signing in with Google. People are added in Supabase's dashboard
- A full history of changes. A record keeps who added it and who last changed it, and no more
- Use without the internet
- Moving records from the SQLite file of the earlier, one-person version
- A separate database for development. The app on this computer and on Render share one Supabase project
- A layout for phones
- AI features
- Email, calendar or phone integrations. Email addresses and phone numbers are links that open the computer's own apps
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags, custom fields, or changing the pipeline stages
- Importing or exporting data, or backups. Nothing keeps a second copy of the records

## Index

Read the files for the areas you are working on.

| File | What it covers | Requirements |
|---|---|---|
| [sign-in.md](specs/sign-in.md) | Signing in and out, the user menu, people and their names | R43 to R46 |
| [search.md](specs/search.md) | The search box in the top bar | R48, R49 |
| [records.md](specs/records.md) | What all records share: checks on what is entered, what "today" means, who added a record, forms, tables, searching and sorting a table, deleting | R1, R12 to R15, R21, R47 |
| [organizations.md](specs/organizations.md) | Organizations: fields, table, record page, deleting | R17 |
| [contacts.md](specs/contacts.md) | Contacts: fields, status filter, table, record page and what its timeline includes, deleting | R16, R18 |
| [avatars.md](specs/avatars.md) | Pictures of contacts: adding, checking and removing them, the initials used without one, where they appear | R50 to R53 |
| [deals.md](specs/deals.md) | Deals: fields, stages, probability, close dates, late deals, expected revenue, table, record page, deleting | R2, R3, R5 to R11, R19 |
| [activities.md](specs/activities.md) | Notes, calls and emails, timelines, marking follow-ups done | R4, R20 |
| [pipeline.md](specs/pipeline.md) | The board: columns, cards, moving them, totals, look | R22 to R25 |
| [dashboard.md](specs/dashboard.md) | Headline figures, charts, funnel, follow-ups, recent activity, look | R26 to R33 |
| [sample-data.md](specs/sample-data.md) | Sample data, clearing it, `npm run seed`, what `docs/STATUS.md` explains | R34 to R36, R38 |
| [app.md](specs/app.md) | Every screen: addresses, navigation, top bar, messages, loading, empty states, speed, browser, keyboard | R37, R39 to R41 |
| [look-and-feel.md](specs/look-and-feel.md) | Type, surfaces, colors, words, light and dark mode, following the device | R42 |
| [architecture.md](specs/architecture.md) | How the parts fit together, settings, starting the app, running on Render, database, API and its safety, frontend libraries | None |
| [testing.md](specs/testing.md) | The kinds of test, which tests cover which requirements, and the check by hand | None |

Each requirement keeps its number. New ones continue from the last.
