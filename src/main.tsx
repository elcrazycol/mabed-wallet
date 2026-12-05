import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/manrope";
import "@fontsource-variable/newsreader";

import App from "./App.tsx";
import { I18nProvider } from "./i18n/index.tsx";
import { ToastProvider } from "./state/toast.tsx";
import { ThemeProvider } from "./state/theme.tsx";
import { WalletProvider } from "./state/wallet.tsx";
import "./styles.css";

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
