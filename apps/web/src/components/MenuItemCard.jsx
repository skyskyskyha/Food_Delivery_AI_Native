import { currency } from "../services/api";
import { SmartImage } from "./SmartImage";

export function MenuItemCard({ product, quantity, onCustomize, onQuickAdd }) {
  const hasModifiers = (product.modifierGroups || []).length > 0;

  function handleAction() {
    if (hasModifiers) {
      onCustomize(product.id);
      return;
    }

    onQuickAdd(product);
  }

  return (
    <article className="product-card">
      <SmartImage
        src={product.imageUrl}
        alt={product.name}
        title={product.name}
        subtitle={product.tags[0] || "Menu item"}
      />
      <div className="product-content">
        <div className="row between">
          <h4>{product.name}</h4>
          <span className="tag-inline">{product.tags[0] || "招牌"}</span>
        </div>
        <p>{product.description}</p>
        <div className="product-action-meta">
          <small>{hasModifiers ? "支持客制化" : "标准单品"}</small>
        </div>
        <div className="row between">
          <strong>{currency(product.price)}</strong>
          <button className="primary-button" onClick={handleAction}>
            {hasModifiers
              ? quantity > 0
                ? `已选 ${quantity}`
                : "选规格"
              : quantity > 0
                ? "再来一份"
                : "加入订单"}
          </button>
        </div>
      </div>
    </article>
  );
}
