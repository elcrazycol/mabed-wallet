import { HashRouter, Navigate, Route, Routes } from "react-router-dom";

import { Layout } from "./components/Layout.tsx";
import { ScrollIndicator } from "./components/ScrollIndicator.tsx";
import { Splash } from "./components/Splash.tsx";
import { Activity } from "./screens/Activity.tsx";
import { Create } from "./screens/Create.tsx";
import { Guardians } from "./screens/Guardians.tsx";
import { Home } from "./screens/Home.tsx";
import { Import } from "./screens/Import.tsx";
import { NeedsAccount } from "./screens/NeedsAccount.tsx";
import { Pay } from "./screens/Pay.tsx";
import { PhraseSetup } from "./screens/PhraseSetup.tsx";
import { GuardianApprove } from "./screens/GuardianApprove.tsx";
import { RecoverPending } from "./screens/RecoverPending.tsx";
import { RecoverStart } from "./screens/RecoverStart.tsx";
import { People } from "./screens/People.tsx";
import { Receive } from "./screens/Receive.tsx";
import { Recovery } from "./screens/Recovery.tsx";
import { Request } from "./screens/Request.tsx";
import { Scan } from "./screens/Scan.tsx";
import { Send } from "./screens/Send.tsx";
import { SendConfirm } from "./screens/SendConfirm.tsx";
import { Settings } from "./screens/Settings.tsx";
import { SubscriptionDetail } from "./screens/SubscriptionDetail.tsx";
import { SubscriptionNew } from "./screens/SubscriptionNew.tsx";
import { Subscriptions } from "./screens/Subscriptions.tsx";
import { Unlock } from "./screens/Unlock.tsx";
import { Welcome } from "./screens/Welcome.tsx";
import { useWallet } from "./state/wallet.tsx";

export default function App() {
  const { phase, phrasePending } = useWallet();

  return (
    <HashRouter>
      {phase === "boot" ? <Splash /> : null}
      {phase === "empty" ? (
        <Routes>
          <Route path="/create" element={<Create />} />
          <Route path="/import" element={<Import />} />
          <Route path="/recover" element={<RecoverStart />} />
          <Route path="*" element={<Welcome />} />
        </Routes>
      ) : null}
      {phase === "locked" ? <Unlock /> : null}
      {phase === "needs_account" ? <NeedsAccount /> : null}
      {phase === "recovering" ? <RecoverPending /> : null}
      {phase === "unlocked" && phrasePending ? <PhraseSetup /> : null}
      {phase === "unlocked" && !phrasePending ? (
        <Routes>
          <Route path="scan" element={<Scan />} />
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="send" element={<Send />} />
            <Route path="send/confirm" element={<SendConfirm />} />
            <Route path="receive" element={<Receive />} />
            <Route path="request" element={<Request />} />
            <Route path="pay/:intentId" element={<Pay />} />
            <Route path="people" element={<People />} />
            <Route path="activity" element={<Activity />} />
            <Route path="guardian" element={<GuardianApprove />} />
            <Route path="settings" element={<Settings />} />
            <Route path="subscriptions" element={<Subscriptions />} />
            <Route path="subscriptions/new" element={<SubscriptionNew />} />
            <Route path="subscriptions/:id" element={<SubscriptionDetail />} />
            <Route path="settings/recovery" element={<Recovery />} />
            <Route path="settings/guardians" element={<Guardians />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      ) : null}
      <ScrollIndicator />
    </HashRouter>
  );
}
