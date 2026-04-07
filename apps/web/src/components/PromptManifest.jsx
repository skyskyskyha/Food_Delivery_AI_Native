export function PromptManifest({ prompts }) {
  return (
    <section className="panel">
      <div className="panel-title">
        <h3>AI 图片提示词清单</h3>
        <span>用于后续切真实出图服务</span>
      </div>
      <div className="prompt-grid">
        {(prompts?.shops || []).slice(0, 6).map((item) => (
          <div key={`shop-${item.name}`} className="prompt-card">
            <strong>{item.name}</strong>
            <p>{item.image_prompt}</p>
          </div>
        ))}
        {(prompts?.products || []).slice(0, 6).map((item) => (
          <div key={`product-${item.name}`} className="prompt-card">
            <strong>{item.name}</strong>
            <p>{item.image_prompt}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
