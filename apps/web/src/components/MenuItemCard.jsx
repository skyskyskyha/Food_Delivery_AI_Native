import { currency } from "../services/api";
import { SmartImage } from "./SmartImage";

export function MenuItemCard({ product, quantity, onDecrease, onIncrease }) {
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
        <div className="row between">
          <strong>{currency(product.price)}</strong>
          <div className="counter">
            <button onClick={() => onDecrease(product.id)}>-</button>
            <span>{quantity || 0}</span>
            <button onClick={() => onIncrease(product.id)}>+</button>
          </div>
        </div>
      </div>
    </article>
  );
}
