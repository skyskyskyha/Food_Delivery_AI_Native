export function AppHeader({ view, onViewChange }) {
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
          现在这套本地演示已经覆盖约 10 家店、每店约 20 到 30 个菜品，并支持客制化点单。
        </p>
      </div>

      <div className="hero-card brand-entry-card">
        <p>当前入口</p>
        <div className="tab-row">
          <button
            className={`tab-button ${view === "user" ? "active" : ""}`}
            onClick={() => onViewChange("user")}
          >
            用户端
          </button>
          <button
            className={`tab-button ${view === "merchant" ? "active" : ""}`}
            onClick={() => onViewChange("merchant")}
          >
            商家端
          </button>
        </div>
        <small>切换后地址 hash 会同步，方便你分别查看两端界面。</small>
      </div>
    </header>
  );
}
