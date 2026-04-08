import { currency } from "../services/api";
import { SmartImage } from "./SmartImage";

export function MerchantShopTable({ shop, onGenerateShopImage, onGenerateSampleMenuImages, busyShopId }) {
  if (!shop) {
    return (
      <section className="panel">
        <div className="empty">请先选择一个商家。</div>
      </section>
    );
  }

  return (
    <section className="panel">
      <div className="panel-title">
        <h3>当前商家总览</h3>
        <span>只显示当前选中商家</span>
      </div>
      <article className="merchant-row">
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
            <small>{shop.productCount} 个商品</small>
            <small>{currency(shop.minOrder)} 起送</small>
            <small>{currency(shop.deliveryFee)} 配送费</small>
          </div>
          <div className="merchant-action-row">
            <button
              className="pill active"
              onClick={() => onGenerateShopImage(shop.id)}
              disabled={busyShopId === shop.id}
            >
              {busyShopId === shop.id ? "生成中..." : "生成店铺封面"}
            </button>
            <button
              className="pill"
              onClick={() => onGenerateSampleMenuImages(shop.id)}
              disabled={busyShopId === shop.id}
            >
              只补缺失的 6 张菜品图
            </button>
          </div>
        </div>
      </article>
    </section>
  );
}
