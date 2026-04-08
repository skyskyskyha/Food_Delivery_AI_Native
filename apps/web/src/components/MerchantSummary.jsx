export function MerchantSummary({ selectedShop, selectedShopDetail, imageServiceStatus }) {
  const productCount = selectedShopDetail?.products?.length || selectedShop?.productCount || 0;

  return (
    <section className="merchant-summary">
      <div className="stat-card">
        <span>当前店铺</span>
        <strong>{selectedShop?.name || "未选择"}</strong>
      </div>
      <div className="stat-card">
        <span>店内商品</span>
        <strong>{productCount}</strong>
      </div>
      <div className="stat-card">
        <span>店铺分类</span>
        <strong>{selectedShop?.category || "-"}</strong>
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
