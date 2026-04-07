export function MerchantSummary({ shops, prompts, imageServiceStatus }) {
  const totalProducts = shops.reduce((sum, shop) => sum + (shop.productCount || 0), 0);

  return (
    <section className="merchant-summary">
      <div className="stat-card">
        <span>演示商家</span>
        <strong>{shops.length}</strong>
      </div>
      <div className="stat-card">
        <span>演示菜品</span>
        <strong>{totalProducts}</strong>
      </div>
      <div className="stat-card">
        <span>图片提示词</span>
        <strong>{(prompts?.shops?.length || 0) + (prompts?.products?.length || 0)}</strong>
      </div>
      <div className="stat-card">
        <span>AI 出图服务</span>
        <strong>{imageServiceStatus?.configured ? "已配置" : "未配置"}</strong>
        <small>{imageServiceStatus?.model || "gpt-image-1.5"}</small>
        <small>已有本地图片时会自动跳过，避免重复扣费。</small>
      </div>
    </section>
  );
}
