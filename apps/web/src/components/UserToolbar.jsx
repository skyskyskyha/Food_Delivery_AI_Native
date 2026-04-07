export function UserToolbar({
  categories,
  activeCategory,
  onCategoryChange,
  search,
  onSearchChange,
  user,
}) {
  return (
    <section className="panel toolbar-panel">
      <div className="toolbar-top">
        <div>
          <h3>发现商家</h3>
          <p>只展示用户会看到的商家列表，不混入商家管理功能。</p>
        </div>
        <div className="wallet-chip">
          <span>{user?.name || "Demo User"}</span>
          <strong>{user ? `余额 ${user.walletBalance}` : "钱包加载中"}</strong>
        </div>
      </div>

      <div className="search-row">
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="搜索商家、分类或描述，例如 奶茶 / 牛排 / 炸鸡"
        />
      </div>

      <div className="pill-row">
        <button
          className={`pill ${activeCategory === "" ? "active" : ""}`}
          onClick={() => onCategoryChange("")}
        >
          全部
        </button>
        {categories.map((category) => (
          <button
            key={category}
            className={`pill ${activeCategory === category ? "active" : ""}`}
            onClick={() => onCategoryChange(category)}
          >
            {category}
          </button>
        ))}
      </div>
    </section>
  );
}
