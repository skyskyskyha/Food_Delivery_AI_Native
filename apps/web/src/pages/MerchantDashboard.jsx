import { useEffect, useState } from "react";
import { MerchantForms } from "../components/MerchantForms";
import { MerchantModifierManager } from "../components/MerchantModifierManager";
import { MerchantShopTable } from "../components/MerchantShopTable";
import { MerchantSummary } from "../components/MerchantSummary";
import { PromptManifest } from "../components/PromptManifest";
import { api } from "../services/api";

const initialShopForm = {
  name: "",
  category: "",
  description: "",
  deliveryFee: "",
  minOrder: "",
};

const initialProductForm = {
  name: "",
  description: "",
  price: "",
  tag: "",
};

export function MerchantDashboard({ account }) {
  const [shops, setShops] = useState([]);
  const [prompts, setPrompts] = useState({ shops: [], products: [] });
  const [imageServiceStatus, setImageServiceStatus] = useState(null);
  const [selectedShopId, setSelectedShopId] = useState("");
  const [selectedShopDetail, setSelectedShopDetail] = useState(null);
  const [shopForm, setShopForm] = useState(initialShopForm);
  const [productForm, setProductForm] = useState(initialProductForm);
  const [busyShopId, setBusyShopId] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  async function loadData() {
    const [shopData, promptData, serviceStatus] = await Promise.all([
      api.getMerchantShops(),
      api.getPromptManifest(),
      api.getImageServiceStatus(),
    ]);

    setShops(shopData.shops);
    setPrompts(promptData);
    setImageServiceStatus(serviceStatus);
  }

  const selectedShop = shops.find((shop) => shop.id === Number(selectedShopId)) || null;

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  useEffect(() => {
    if (!shops.length) {
      setSelectedShopId("");
      return;
    }

    setSelectedShopId((current) => {
      const hasCurrent = shops.some((shop) => shop.id === Number(current));
      return hasCurrent ? current : String(shops[0].id);
    });
  }, [shops]);

  useEffect(() => {
    if (!selectedShopId) {
      setSelectedShopDetail(null);
      return;
    }

    api
      .getMerchantShopDetail(Number(selectedShopId))
      .then(setSelectedShopDetail)
      .catch(console.error);
  }, [selectedShopId, refreshTick]);

  function updateShopForm(field, value) {
    setShopForm((current) => ({ ...current, [field]: value }));
  }

  function updateProductForm(field, value) {
    setProductForm((current) => ({ ...current, [field]: value }));
  }

  async function handleCreateShop(event) {
    event.preventDefault();
    const created = await api.createMerchantShop({
      ...shopForm,
      deliveryFee: Number(shopForm.deliveryFee || 0),
      minOrder: Number(shopForm.minOrder || 0),
    });
    setShopForm(initialShopForm);
    await loadData();
    setSelectedShopId(String(created.id));
    setRefreshTick((current) => current + 1);
  }

  async function handleCreateProduct(event) {
    event.preventDefault();
    if (!selectedShopId) {
      return;
    }

    await api.createMerchantProduct({
      ...productForm,
      shopId: Number(selectedShopId),
      price: Number(productForm.price),
      tag: productForm.tag.trim(),
    });
    setProductForm(initialProductForm);
    await loadData();
    setRefreshTick((current) => current + 1);
  }

  async function handleGenerateShopImage(shopId) {
    setBusyShopId(shopId);
    try {
      await api.generateShopImage(shopId);
      await loadData();
    } finally {
      setBusyShopId(null);
    }
  }

  async function handleGenerateSampleMenuImages(shopId) {
    setBusyShopId(shopId);
    try {
      await api.generateSampleMenuImages(shopId, 6);
      await loadData();
    } finally {
      setBusyShopId(null);
    }
  }

  async function handleMerchantDataChanged() {
    await loadData();
    setRefreshTick((current) => current + 1);
  }

  return (
    <main className="merchant-layout">
      <section className="panel merchant-selector-panel">
        <div className="panel-title">
          <div>
            <h3>当前商家工作台</h3>
            <span>所有模块都只围绕当前选中的店铺展开</span>
          </div>
        </div>
        <div className="merchant-selector-row">
          <select
            value={selectedShopId}
            onChange={(event) => setSelectedShopId(event.target.value)}
            disabled={!shops.length}
          >
            <option value="">选择店铺</option>
            {shops.map((shop) => (
              <option key={shop.id} value={shop.id}>
                {shop.name}
              </option>
            ))}
          </select>
          {selectedShop ? (
            <div className="merchant-selector-meta">
              <strong>{selectedShop.name}</strong>
              <span>
                {selectedShop.category} · {selectedShop.productCount} 个商品
              </span>
            </div>
          ) : (
            <div className="merchant-selector-meta">
              <strong>还没有店铺</strong>
              <span>先创建一家店铺，再继续上架商品和配置规格。</span>
            </div>
          )}
        </div>
      </section>

      <MerchantSummary
        selectedShop={selectedShop}
        selectedShopDetail={selectedShopDetail}
        imageServiceStatus={imageServiceStatus}
      />

      <MerchantForms
        account={account}
        selectedShop={selectedShop}
        shopForm={shopForm}
        onShopFormChange={updateShopForm}
        onCreateShop={handleCreateShop}
        productForm={productForm}
        onProductFormChange={updateProductForm}
        onCreateProduct={handleCreateProduct}
      />

      <MerchantShopTable
        shop={selectedShop}
        onGenerateShopImage={handleGenerateShopImage}
        onGenerateSampleMenuImages={handleGenerateSampleMenuImages}
        busyShopId={busyShopId}
      />

      <MerchantModifierManager
        selectedShop={selectedShop}
        selectedShopDetail={selectedShopDetail}
        refreshKey={refreshTick}
        onDataChanged={handleMerchantDataChanged}
      />

      <PromptManifest prompts={prompts} selectedShopId={Number(selectedShopId)} />
    </main>
  );
}
