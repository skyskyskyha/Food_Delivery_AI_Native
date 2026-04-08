import { useEffect, useState } from "react";
import { AppHeader } from "./components/AppHeader";
import { AuthPanel } from "./components/AuthPanel";
import { MerchantDashboard } from "./pages/MerchantDashboard";
import { UserHome } from "./pages/UserHome";
import { api, setStoredAuthToken } from "./services/api";

export default function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [account, setAccount] = useState(null);

  useEffect(() => {
    api
      .getCurrentAccount()
      .then((data) => {
        setAccount(data.account || null);
      })
      .catch(() => {
        setStoredAuthToken("");
        setAccount(null);
      })
      .finally(() => {
        setAuthLoading(false);
      });
  }, []);

  function handleAccountChange(nextAccount) {
    setAccount(nextAccount);
    if (nextAccount?.role === "merchant") {
      window.location.hash = "merchant";
      return;
    }

    window.location.hash = "";
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch (_error) {
      // Ignore logout errors while cleaning up local auth state.
    }
    setStoredAuthToken("");
    handleAccountChange(null);
  }

  const view = account?.role === "merchant" ? "merchant" : "user";

  if (authLoading) {
    return (
      <div className="app-shell">
        <AppHeader view="user" authenticated={false} />
        <section className="panel auth-screen-panel">
          <div className="auth-screen-card">
            <h3>正在检查登录状态</h3>
            <p>如果本地 30 天 session 仍然有效，系统会自动恢复到对应的用户端或商家端。</p>
          </div>
        </section>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="app-shell">
        <AppHeader view="user" authenticated={false} />
        <section className="auth-screen-panel">
          <AuthPanel account={null} onAccountChange={handleAccountChange} />
        </section>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <AppHeader view={view} authenticated account={account} onLogout={handleLogout} />
      {view === "merchant" ? <MerchantDashboard account={account} /> : <UserHome />}
    </div>
  );
}
