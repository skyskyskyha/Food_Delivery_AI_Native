import { useEffect, useState } from "react";
import { MerchantForms } from "../components/MerchantForms";
import { MerchantModifierManager } from "../components/MerchantModifierManager";
import { MerchantShopTable } from "../components/MerchantShopTable";
import { MerchantSummary } from "../components/MerchantSummary";
import { PromptManifest } from "../components/PromptManifest";
import { api } from "../services/api";

const initialShopForm = {
  merchantName: "",
  name: "",
  category: "",
  description: "",
  deliveryFee: "",
  minOrder: "",
};

const initialProductForm = {
  shopId: "",
  name: "",
  description: "",
  price: "",
  tags: "",
};

export function MerchantDashboard() {
  const [shops, setShops] = useState([]);
  const [prompts, setPrompts] = useState({ shops: [], products: [] });
  const [imageServiceStatus, setImageServiceStatus] = useState(null);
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

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  function updateShopForm(field, value) {
    setShopForm((current) => ({ ...current, [field]: value }));
  }

  function updateProductForm(field, value) {
    setProductForm((current) => ({ ...current, [field]: value }));
  }

  async function handleCreateShop(event) {
    event.preventDefault();
    await api.createMerchantShop({
      ...shopForm,
      deliveryFee: Number(shopForm.deliveryFee || 0),
      minOrder: Number(shopForm.minOrder || 0),
    });
    setShopForm(initialShopForm);
    await loadData();
    setRefreshTick((current) => current + 1);
  }

  async function handleCreateProduct(event) {
    event.preventDefault();
    await api.createMerchantProduct({
      ...productForm,
      shopId: Number(productForm.shopId),
      price: Number(productForm.price),
      tags: productForm.tags
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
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

  return (
    <main className="merchant-layout">
      <MerchantSummary
        shops={shops}
        prompts={prompts}
        imageServiceStatus={imageServiceStatus}
      />
      <MerchantForms
        shops={shops}
        shopForm={shopForm}
        onShopFormChange={updateShopForm}
        onCreateShop={handleCreateShop}
        productForm={productForm}
        onProductFormChange={updateProductForm}
        onCreateProduct={handleCreateProduct}
      />
      <MerchantShopTable
        shops={shops}
        onGenerateShopImage={handleGenerateShopImage}
        onGenerateSampleMenuImages={handleGenerateSampleMenuImages}
        busyShopId={busyShopId}
      />
      <MerchantModifierManager
        shops={shops}
        refreshKey={refreshTick}
        onDataChanged={() => setRefreshTick((current) => current + 1)}
      />
      <PromptManifest prompts={prompts} />
    </main>
  );
}
