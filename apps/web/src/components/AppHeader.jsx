export function AppHeader({ view, onViewChange }) {
  return (
    <header className="hero">
      <div>
        <span className="eyebrow">Food Delivery Native Demo</span>
        <h1>用户端与商家端分离的本地外卖系统</h1>
        <p>
          用户端只看商家和菜单，商家端单独管理店铺、商品和图片提示词。当前演示库已经扩充到约 10 家店，每家约 20 到 30 个菜品。
        </p>
      </div>

      <div className="hero-card">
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
        <small>切换后地址 hash 会同步，方便你单独看两个端。</small>
      </div>
    </header>
  );
}
