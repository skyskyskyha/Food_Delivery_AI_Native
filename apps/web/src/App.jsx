import { useEffect, useState } from "react";
import { AppHeader } from "./components/AppHeader";
import { MerchantDashboard } from "./pages/MerchantDashboard";
import { UserHome } from "./pages/UserHome";

function getInitialView() {
  return window.location.hash === "#merchant" ? "merchant" : "user";
}

export default function App() {
  const [view, setView] = useState(getInitialView);

  useEffect(() => {
    function onHashChange() {
      setView(getInitialView());
    }

    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  function handleViewChange(nextView) {
    window.location.hash = nextView === "merchant" ? "merchant" : "";
    setView(nextView);
  }

  return (
    <div className="app-shell">
      <AppHeader view={view} onViewChange={handleViewChange} />
      {view === "merchant" ? <MerchantDashboard /> : <UserHome />}
    </div>
  );
}
