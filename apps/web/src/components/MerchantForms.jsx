export function MerchantForms({
  selectedShop,
  shopForm,
  onShopFormChange,
  onCreateShop,
  productForm,
  onProductFormChange,
  onCreateProduct,
}) {
  return (
    <div className="merchant-form-grid">
      <section className="panel">
        <div className="panel-title">
          <h3>新建店铺</h3>
          <span>商家后台</span>
        </div>
        <form className="form" onSubmit={onCreateShop}>
          <input
            value={shopForm.merchantName}
            onChange={(event) => onShopFormChange("merchantName", event.target.value)}
            placeholder="商家名称"
            required
          />
          <input
            value={shopForm.name}
            onChange={(event) => onShopFormChange("name", event.target.value)}
            placeholder="店铺名称"
            required
          />
          <input
            value={shopForm.category}
            onChange={(event) => onShopFormChange("category", event.target.value)}
            placeholder="分类，例如：奶茶 / 炸鸡 / 牛排"
            required
          />
          <textarea
            value={shopForm.description}
            onChange={(event) => onShopFormChange("description", event.target.value)}
            placeholder="店铺描述"
            rows="3"
          />
          <div className="split-row">
            <input
              value={shopForm.deliveryFee}
              onChange={(event) => onShopFormChange("deliveryFee", event.target.value)}
              type="number"
              min="0"
              placeholder="配送费"
            />
            <input
              value={shopForm.minOrder}
              onChange={(event) => onShopFormChange("minOrder", event.target.value)}
              type="number"
              min="0"
              placeholder="起送价"
            />
          </div>
          <button className="primary-button" type="submit">
            创建店铺
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="panel-title">
          <h3>上架商品</h3>
          <span>
            {selectedShop
              ? `当前店铺：${selectedShop.name}，每个商品只保留一个标签`
              : "先在顶部选择店铺，再上架商品"}
          </span>
        </div>
        <form className="form" onSubmit={onCreateProduct}>
          <input
            value={productForm.name}
            onChange={(event) => onProductFormChange("name", event.target.value)}
            placeholder="商品名称"
            disabled={!selectedShop}
            required
          />
          <input
            value={productForm.price}
            onChange={(event) => onProductFormChange("price", event.target.value)}
            type="number"
            step="0.01"
            min="0"
            placeholder="价格"
            disabled={!selectedShop}
            required
          />
          <textarea
            value={productForm.description}
            onChange={(event) => onProductFormChange("description", event.target.value)}
            placeholder="商品描述"
            rows="3"
            disabled={!selectedShop}
          />
          <input
            value={productForm.tag}
            onChange={(event) => onProductFormChange("tag", event.target.value)}
            placeholder="商品标签，例如：奶茶饮品 / 甜品 / 套餐"
            disabled={!selectedShop}
          />
          <button className="primary-button" type="submit" disabled={!selectedShop}>
            创建商品
          </button>
        </form>
      </section>
    </div>
  );
}
