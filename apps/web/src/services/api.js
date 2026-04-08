const API_BASE = "http://localhost:4000/api";
const AUTH_TOKEN_KEY = "tt_delivery_auth_token";

export function getStoredAuthToken() {
  return window.localStorage.getItem(AUTH_TOKEN_KEY) || "";
}

export function setStoredAuthToken(token) {
  if (token) {
    window.localStorage.setItem(AUTH_TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  }
}

async function fetchJson(path, options) {
  const token = getStoredAuthToken();
  const headers = new Headers(options?.headers || {});

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const rawText = await response.text();
  let data = {};

  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch (_error) {
      throw new Error("后端接口当前不可用，请确认服务已重启并返回 JSON。");
    }
  }

  if (response.status === 401) {
    setStoredAuthToken("");
  }

  if (!response.ok) {
    throw new Error(data.message || "请求失败，请稍后再试。");
  }

  return data;
}

export const api = {
  getCaptcha() {
    return fetchJson("/auth/captcha");
  },
  getTestAccounts() {
    return fetchJson("/auth/test-accounts");
  },
  register(payload) {
    return fetchJson("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },
  login(payload) {
    return fetchJson("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },
  getCurrentAccount() {
    return fetchJson("/auth/me");
  },
  logout() {
    return fetchJson("/auth/logout", {
      method: "POST",
    });
  },
  getUserShops({ category = "", search = "" } = {}) {
    const query = new URLSearchParams();
    if (category) query.set("category", category);
    if (search) query.set("search", search);
    return fetchJson(`/user/shops?${query.toString()}`);
  },
  getShopDetail(shopId) {
    return fetchJson(`/user/shops/${shopId}`);
  },
  getUserProduct(productId) {
    return fetchJson(`/user/products/${productId}`);
  },
  getMyProfile() {
    return fetchJson("/user/me/profile");
  },
  getMyCart() {
    return fetchJson("/user/me/cart");
  },
  saveMyCart(cart) {
    return fetchJson("/user/me/cart", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cart }),
    });
  },
  getMyOrders() {
    return fetchJson("/user/me/orders");
  },
  toggleFavorite(shopId) {
    return fetchJson("/user/me/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId }),
    });
  },
  recharge(amount) {
    return fetchJson("/user/me/recharge", {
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
  getMerchantShopDetail(shopId) {
    return fetchJson(`/merchant/shops/${shopId}`);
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
