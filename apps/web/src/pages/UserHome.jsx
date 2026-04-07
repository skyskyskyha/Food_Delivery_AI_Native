import { useEffect, useMemo, useState } from "react";
import { CartPanel } from "../components/CartPanel";
import { ShopDetail } from "../components/ShopDetail";
import { ShopList } from "../components/ShopList";
import { UserToolbar } from "../components/UserToolbar";
import { api, DEMO_USER_ID } from "../services/api";

export function UserHome() {
  const [shops, setShops] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedShop, setSelectedShop] = useState(null);
  const [selectedShopId, setSelectedShopId] = useState(null);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [user, setUser] = useState(null);
  const [cart, setCart] = useState({});
  const [rechargeAmount, setRechargeAmount] = useState("50");
  const [orderResult, setOrderResult] = useState(null);

  async function loadShopList(nextCategory = activeCategory, nextSearch = search) {
    const data = await api.getUserShops({
      userId: DEMO_USER_ID,
      category: nextCategory,
      search: nextSearch,
    });

    setShops(data.shops);
    setCategories(data.categories);

    const nextShopId =
      data.shops.find((shop) => shop.id === selectedShopId)?.id || data.shops[0]?.id || null;
    setSelectedShopId(nextShopId);
  }

  async function loadSelectedShop(shopId) {
    if (!shopId) {
      setSelectedShop(null);
      return;
    }

    const detail = await api.getShopDetail(shopId, DEMO_USER_ID);
    setSelectedShop(detail);
  }

  async function loadProfile() {
    setUser(await api.getUserProfile(DEMO_USER_ID));
  }

  useEffect(() => {
    Promise.all([loadShopList("", ""), loadProfile()]).catch(console.error);
  }, []);

  useEffect(() => {
    loadSelectedShop(selectedShopId).catch(console.error);
  }, [selectedShopId]);

  const selectedQuantities = selectedShop ? cart[selectedShop.id] || {} : {};

  const cartItems = useMemo(() => {
    if (!selectedShop) {
      return [];
    }

    return selectedShop.products
      .filter((product) => selectedQuantities[product.id] > 0)
      .map((product) => ({
        ...product,
        quantity: selectedQuantities[product.id],
        subtotal: selectedQuantities[product.id] * product.price,
      }));
  }, [selectedShop, selectedQuantities]);

  const itemsTotal = cartItems.reduce((sum, item) => sum + item.subtotal, 0);
  const total = itemsTotal + (selectedShop?.deliveryFee || 0);

  function updateQuantity(productId, delta) {
    if (!selectedShop) {
      return;
    }

    setOrderResult(null);
    setCart((current) => {
      const nextShopCart = { ...(current[selectedShop.id] || {}) };
      const nextValue = Math.max((nextShopCart[productId] || 0) + delta, 0);

      if (nextValue === 0) {
        delete nextShopCart[productId];
      } else {
        nextShopCart[productId] = nextValue;
      }

      return {
        ...current,
        [selectedShop.id]: nextShopCart,
      };
    });
  }

  async function handleFavorite(shopId) {
    await api.toggleFavorite(shopId, DEMO_USER_ID);
    await Promise.all([loadShopList(), loadSelectedShop(shopId), loadProfile()]);
  }

  async function handleRecharge(event) {
    event.preventDefault();
    await api.recharge(Number(rechargeAmount), DEMO_USER_ID);
    await loadProfile();
  }

  async function handleOrderSubmit() {
    if (!selectedShop || cartItems.length === 0) {
      return;
    }

    const result = await api.simulateOrder({
      userId: DEMO_USER_ID,
      shopId: selectedShop.id,
      items: cartItems.map((item) => ({
        productId: item.id,
        quantity: item.quantity,
      })),
    });

    setOrderResult(result);
    setCart((current) => ({ ...current, [selectedShop.id]: {} }));
  }

  async function handleCategoryChange(nextCategory) {
    setActiveCategory(nextCategory);
    await loadShopList(nextCategory, search);
  }

  async function handleSearchChange(nextSearch) {
    setSearch(nextSearch);
    await loadShopList(activeCategory, nextSearch);
  }

  return (
    <>
      <UserToolbar
        categories={categories}
        activeCategory={activeCategory}
        onCategoryChange={handleCategoryChange}
        search={search}
        onSearchChange={handleSearchChange}
        user={user}
      />

      <main className="layout">
        <ShopList shops={shops} selectedShopId={selectedShopId} onSelect={setSelectedShopId} />
        <ShopDetail
          shop={selectedShop}
          quantities={selectedQuantities}
          onToggleFavorite={handleFavorite}
          onDecrease={(productId) => updateQuantity(productId, -1)}
          onIncrease={(productId) => updateQuantity(productId, 1)}
        />
        <CartPanel
          user={user}
          rechargeAmount={rechargeAmount}
          onRechargeAmountChange={setRechargeAmount}
          onRecharge={handleRecharge}
          selectedShop={selectedShop}
          items={cartItems}
          itemsTotal={itemsTotal}
          total={total}
          onSubmit={handleOrderSubmit}
          orderResult={orderResult}
        />
      </main>
    </>
  );
}
