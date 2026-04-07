import { currency } from "../services/api";
import { SmartImage } from "./SmartImage";

export function ShopCard({ shop, isSelected, onSelect }) {
  return (
    <button className={`shop-card ${isSelected ? "active" : ""}`} onClick={() => onSelect(shop.id)}>
      <SmartImage
        src={shop.imageUrl}
        alt={shop.name}
        title={shop.name}
        subtitle={shop.category}
      />
      <div>
        <div className="row between">
          <strong>{shop.name}</strong>
          <span>{shop.category}</span>
        </div>
        <p>{shop.description}</p>
        <div className="meta-wrap">
          <small>评分 {shop.rating.toFixed(1)}</small>
          <small>{shop.etaMinutes} 分钟</small>
          <small>{currency(shop.deliveryFee)} 配送</small>
        </div>
      </div>
    </button>
  );
}
