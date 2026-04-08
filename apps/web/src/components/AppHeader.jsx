export function AppHeader({ view, authenticated = false, account, onLogout }) {
  return (
    <header className="hero brand-hero">
      <div className="brand-copy">
        <span className="eyebrow">Tiantian Delivery</span>
        <h1 className="brand-title">
          <span className="brand-title-main">天天外卖</span>
          <span className="brand-title-sub">用户端与商家端分离的本地外卖系统</span>
        </h1>
        <p>
          用户端专注浏览商家、收藏、下单和钱包；商家端独立管理店铺、商品、规格、标签和图片资源。
          当前本地演示已经覆盖约 10 家店、每店约 20 到 30 个菜品，并支持规格客制化与持久化购物车。
        </p>
      </div>

      <div className="hero-card brand-entry-card">
        {authenticated ? (
          <>
            <p>当前入口</p>
            <div className="brand-entry-status">
              <strong>{view === "merchant" ? "商家端工作台" : "用户端主页"}</strong>
              <span>
                {account?.profile?.displayName || account?.username} · {account?.role === "merchant" ? "商家账号" : "用户账号"}
              </span>
            </div>
            <button className="tab-button active" type="button" onClick={onLogout}>
              退出登录
            </button>
            <small>登录状态默认可保持 30 天；登出后本地 token 和服务端 session 都会失效。</small>
          </>
        ) : (
          <>
            <p>登录入口</p>
            <div className="brand-entry-status">
              <strong>请先登录或注册</strong>
              <span>未登录时不会显示用户端或商家端业务页面。</span>
            </div>
            <small>登录成功后会根据账号角色自动进入用户端或商家端。</small>
          </>
        )}
      </div>
    </header>
  );
}
