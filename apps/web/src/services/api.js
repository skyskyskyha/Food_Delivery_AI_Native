const API_BASE = "http://localhost:4000/api";
export const DEMO_USER_ID = 1;

async function fetchJson(path, options) {
  const response = await fetch(`${API_BASE}${path}`, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}

export const api = {
  getUserShops({ userId = DEMO_USER_ID, category = "", search = "" } = {}) {
    const query = new URLSearchParams();
    query.set("userId", String(userId));
    if (category) query.set("category", category);
    if (search) query.set("search", search);
    return fetchJson(`/user/shops?${query.toString()}`);
  },
  getShopDetail(shopId, userId = DEMO_USER_ID) {
    return fetchJson(`/user/shops/${shopId}?userId=${userId}`);
  },
  getUserProduct(productId) {
    return fetchJson(`/user/products/${productId}`);
  },
  getUserProfile(userId = DEMO_USER_ID) {
    return fetchJson(`/user/profile/${userId}`);
  },
  getUserOrders(userId = DEMO_USER_ID) {
    return fetchJson(`/user/profile/${userId}/orders`);
  },
  toggleFavorite(shopId, userId = DEMO_USER_ID) {
    return fetchJson(`/user/profile/${userId}/favorites`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId }),
    });
  },
  recharge(amount, userId = DEMO_USER_ID) {
    return fetchJson(`/user/profile/${userId}/recharge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount }),
    });
  },
  simulateOrder(payload) {
    return fetchJson("/user/orders/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },
  getMerchantShops() {
    return fetchJson("/merchant/shops");
  },
  createMerchantShop(payload) {
    return fetchJson("/merchant/shops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },
  createMerchantProduct(payload) {
    return fetchJson("/merchant/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },
  updateMerchantProduct(productId, payload) {
    return fetchJson(`/merchant/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },
  getMerchantProductModifiers(productId) {
    return fetchJson(`/merchant/products/${productId}/modifiers`);
  },
  createModifierGroup(productId, payload) {
    return fetchJson(`/merchant/products/${productId}/modifier-groups`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },
  createModifierOption(groupId, payload) {
    return fetchJson(`/merchant/modifier-groups/${groupId}/options`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },
  deleteModifierGroup(groupId) {
    return fetchJson(`/merchant/modifier-groups/${groupId}`, { method: "DELETE" });
  },
  deleteModifierOption(optionId) {
    return fetchJson(`/merchant/modifier-options/${optionId}`, { method: "DELETE" });
  },
  getPromptManifest() {
    return fetchJson("/merchant/prompts");
  },
  getImageServiceStatus() {
    return fetchJson("/merchant/image-service/status");
  },
  generateShopImage(shopId, prompt) {
    return fetchJson(`/merchant/shops/${shopId}/generate-image`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
  },
  generateProductImage(productId, prompt) {
    return fetchJson(`/merchant/products/${productId}/generate-image`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
  },
  generateSampleMenuImages(shopId, limit = 6) {
    return fetchJson(`/merchant/shops/${shopId}/generate-sample-menu-images`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ limit }),
    });
  },
};

export function currency(value) {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
  }).format(value || 0);
}
