import { ShopCard } from "./ShopCard";

export function ShopList({ shops, selectedShopId, onSelect }) {
  return (
    <section className="panel shop-list">
      <div className="panel-title">
        <h3>商家列表</h3>
        <span>{shops.length} 家店</span>
      </div>

      <div className="stack">
        {shops.map((shop) => (
          <ShopCard
            key={shop.id}
            shop={shop}
            isSelected={shop.id === selectedShopId}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}
