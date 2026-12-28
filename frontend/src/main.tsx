import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import "./index.css";
import { followDevice } from "./shared/theme";

followDevice();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* Otherwise a new page waits until a long list on the page before it is fully drawn. */}
    <BrowserRouter useTransitions={false}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
