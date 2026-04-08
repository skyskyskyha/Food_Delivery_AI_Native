import { useEffect, useMemo, useState } from "react";
import { currency } from "../services/api";
import { MenuItemCard } from "./MenuItemCard";
import { SmartImage } from "./SmartImage";

export function ShopDetail({
  shop,
  onToggleFavorite,
  quantities,
  onCustomize,
  onQuickAdd,
}) {
  const [activeTag, setActiveTag] = useState("");

  const productTags = useMemo(() => {
    if (!shop) {
      return [];
    }

    return [...new Set(shop.products.map((product) => product.tags?.[0]).filter(Boolean))];
  }, [shop]);

  const visibleProducts = useMemo(() => {
    if (!shop) {
      return [];
    }

    if (!activeTag) {
      return shop.products;
    }

    return shop.products.filter((product) => product.tags?.[0] === activeTag);
  }, [shop, activeTag]);

  useEffect(() => {
    setActiveTag("");
  }, [shop?.id]);

  if (!shop) {
    return (
      <section className="panel catalog">
        <div className="empty">请选择一家店铺查看详情。</div>
      </section>
    );
  }

  return (
    <section className="panel catalog">
      <div className="detail-hero">
        <SmartImage
          src={shop.imageUrl}
          alt={shop.name}
          title={shop.name}
          subtitle={shop.category}
          className="detail-cover"
        />
        <div className="detail-copy">
          <div className="panel-title">
            <div>
              <h3>{shop.name}</h3>
              <span>{shop.merchantName}</span>
            </div>
            <button
              className={`favorite-button ${shop.isFavorite ? "saved" : ""}`}
              onClick={() => onToggleFavorite(shop.id)}
            >
              {shop.isFavorite ? "已收藏" : "收藏商家"}
            </button>
          </div>
          <p>{shop.description}</p>
          <div className="meta-wrap">
            <small>评分 {shop.rating.toFixed(1)}</small>
            <small>{shop.reviewsCount} 条评价</small>
            <small>{shop.etaMinutes} 分钟送达</small>
            <small>{currency(shop.minOrder)} 起送</small>
          </div>
        </div>
      </div>

      {productTags.length > 0 ? (
        <div className="pill-row menu-tag-row">
          <button
            className={`pill ${activeTag === "" ? "active" : ""}`}
            onClick={() => setActiveTag("")}
          >
            全部
          </button>
          {productTags.map((tag) => (
            <button
              key={tag}
              className={`pill ${activeTag === tag ? "active" : ""}`}
              onClick={() => setActiveTag(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      ) : null}

      <div className="product-grid">
        {visibleProducts.map((product) => (
          <MenuItemCard
            key={product.id}
            product={product}
            quantity={quantities[product.id]}
            onCustomize={onCustomize}
            onQuickAdd={onQuickAdd}
          />
        ))}
      </div>
    </section>
  );
}
