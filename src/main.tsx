import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";

import App from "./App.tsx";
import { normalizeDeepLink } from "./core/links.ts";
import { I18nProvider } from "./i18n/index.tsx";
import { ToastProvider } from "./state/toast.tsx";
import { ThemeProvider } from "./state/theme.tsx";
import { WalletProvider } from "./state/wallet.tsx";
import "./styles.css";

normalizeDeepLink();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider>
      <ThemeProvider>
        <ToastProvider>
          <WalletProvider>
            <App />
          </WalletProvider>
        </ToastProvider>
      </ThemeProvider>
    </I18nProvider>
  </StrictMode>,
);
