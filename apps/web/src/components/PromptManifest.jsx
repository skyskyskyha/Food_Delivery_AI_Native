export function PromptManifest({ prompts, selectedShopId }) {
  const shopPrompts = (prompts?.shops || []).filter((item) => item.id === selectedShopId);
  const productPrompts = (prompts?.products || []).filter((item) => item.shop_id === selectedShopId).slice(0, 8);

  return (
    <section className="panel">
      <div className="panel-title">
        <h3>当前商家 AI 提示词</h3>
        <span>只展示当前选中商家的封面图和商品图提示词</span>
      </div>
      <div className="prompt-grid">
        {shopPrompts.map((item) => (
          <div key={`shop-${item.id}`} className="prompt-card">
            <strong>{item.name}</strong>
            <p>{item.image_prompt}</p>
          </div>
        ))}
        {productPrompts.map((item) => (
          <div key={`product-${item.id}`} className="prompt-card">
            <strong>{item.name}</strong>
            <p>{item.image_prompt}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
