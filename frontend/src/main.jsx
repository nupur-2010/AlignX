import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setDefaultLicenseKey } from "@tldraw/tldraw";
import "./index.css";
import App from "./App.jsx";
import { CallProvider } from "./context/CallContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";

setDefaultLicenseKey(
  "tldraw-2026-08-11/WyJfaGNvUF9rayIsWyIqIl0sMTYsIjIwMjYtMDgtMTEiXQ.Ex+QRwGptkMJDo1icDqmhZd8HJMg7uFxPTXNFUkrBg6+wWvNv0l3XjmH+ARIwHebXifjG2yvJDN4lxlD0y0tFQ"
);

const queryClient = new QueryClient();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <CallProvider>
            <App />
          </CallProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </BrowserRouter>
  </StrictMode>,
);
