import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Route, Routes, useLocation, useNavigationType } from "react-router";
import { createQueryClient, useContacts, useOrganizations } from "./api/queries";
import { useSignedIn } from "./api/session";
import { ContactPage } from "./sections/contacts/ContactPage";
import { ContactsPage } from "./sections/contacts/ContactsPage";
import { DashboardPage } from "./sections/dashboard/DashboardPage";
import { DealPage } from "./sections/deals/DealPage";
import { DealsPage } from "./sections/deals/DealsPage";
import { OrganizationPage } from "./sections/organizations/OrganizationPage";
import { OrganizationsPage } from "./sections/organizations/OrganizationsPage";
import { PipelinePage } from "./sections/pipeline/PipelinePage";
import { SignIn } from "./sections/sign-in/SignIn";
import { ClearSampleData } from "./shared/ClearSampleData";
import { MessageProvider } from "./shared/messages";
import { Navigation } from "./shared/Navigation";
import { NotFound } from "./shared/NotFound";
import { TopBar } from "./shared/TopBar";
import { UserMenu } from "./shared/UserMenu";

/** Opens each page at its top. Going back is left to the browser, which returns to where the person was. */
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
  const person = useSignedIn();
  return person ? <SignedIn key={person} /> : <SignIn />;
}

/** Holds everything that is loaded, so that all of it goes when the person signs out. */
function SignedIn() {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <MessageProvider>
        <Screens />
      </MessageProvider>
    </QueryClientProvider>
  );
}

function Screens() {
  useStartAtTop();
  return (
    <div className="grid grid-cols-[196px_minmax(0,1fr)]">
      <FormLists />
      <Navigation>
        <ClearSampleData />
      </Navigation>
      <div className="min-w-0">
        <TopBar>
          <UserMenu />
        </TopBar>
        <main tabIndex={-1} className="outline-none px-6 pt-5 pb-[30px]">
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
    </div>
  );
}
