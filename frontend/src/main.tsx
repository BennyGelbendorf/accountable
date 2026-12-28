import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { createQueryClient } from "./api/queries";
import { App } from "./App";
import "./index.css";
import { MessageProvider } from "./shared/messages";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={createQueryClient()}>
      <MessageProvider>
        {/* Otherwise a new page waits until a long list on the page before it is fully drawn. */}
        <BrowserRouter useTransitions={false}>
          <App />
        </BrowserRouter>
      </MessageProvider>
    </QueryClientProvider>
  </StrictMode>,
);
