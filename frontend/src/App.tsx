import { useEffect } from "react";
import { Route, Routes, useLocation, useNavigationType } from "react-router";
import { useContacts, useOrganizations } from "./api/queries";
import { ContactPage } from "./sections/contacts/ContactPage";
import { ContactsPage } from "./sections/contacts/ContactsPage";
import { DashboardPage } from "./sections/dashboard/DashboardPage";
import { DealPage } from "./sections/deals/DealPage";
import { DealsPage } from "./sections/deals/DealsPage";
import { OrganizationPage } from "./sections/organizations/OrganizationPage";
import { OrganizationsPage } from "./sections/organizations/OrganizationsPage";
import { ClearSampleData } from "./shared/ClearSampleData";
import { Navigation } from "./shared/Navigation";
import { PipelinePage } from "./sections/pipeline/PipelinePage";
import { NotFound } from "./shared/NotFound";
import { ThemeSwitch } from "./shared/ThemeSwitch";

/** Opens each page at its top. Going back is left to the browser, which returns to where the owner was. */
function useStartAtTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== "POP") window.scrollTo(0, 0);
  }, [pathname, type]);
}

/**
 * Keeps the lists that forms choose from loaded. Otherwise those fields are missing for a moment when a
 * form opens, and a quick Tab lands on the field after them. Apart from App, so new lists don't draw it again.
 */
function FormLists() {
  useContacts();
  useOrganizations();
  return null;
}

export function App() {
  useStartAtTop();
  return (
    <div className="grid grid-cols-[196px_minmax(0,1fr)]">
      <FormLists />
      <Navigation>
        <ThemeSwitch />
        <ClearSampleData />
      </Navigation>
      <main tabIndex={-1} className="min-w-0 outline-none px-6 pt-[26px] pb-[30px]">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/organizations" element={<OrganizationsPage />} />
          <Route path="/organizations/:id" element={<OrganizationPage />} />
          <Route path="/contacts" element={<ContactsPage />} />
          <Route path="/contacts/:id" element={<ContactPage />} />
          <Route path="/deals" element={<DealsPage />} />
          <Route path="/deals/:id" element={<DealPage />} />
          <Route path="/pipeline" element={<PipelinePage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}
