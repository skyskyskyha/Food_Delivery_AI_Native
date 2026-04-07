import { currency } from "../services/api";
import { SmartImage } from "./SmartImage";

export function MerchantShopTable({ shops, onGenerateShopImage, onGenerateSampleMenuImages, busyShopId }) {
  return (
    <section className="panel">
      <div className="panel-title">
        <h3>商家资产总览</h3>
        <span>店铺与菜品数</span>
      </div>
      <div className="merchant-table">
        {shops.map((shop) => (
          <article key={shop.id} className="merchant-row">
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
                <small>{shop.productCount} 个菜品</small>
                <small>{currency(shop.minOrder)} 起送</small>
                <small>{currency(shop.deliveryFee)} 配送</small>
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
        ))}
      </div>
    </section>
  );
}
