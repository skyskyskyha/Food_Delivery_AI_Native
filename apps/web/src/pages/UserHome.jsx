import { useEffect, useMemo, useState } from "react";
import { CartPanel } from "../components/CartPanel";
import { CustomizationModal } from "../components/CustomizationModal";
import { ShopDetail } from "../components/ShopDetail";
import { ShopList } from "../components/ShopList";
import { UserToolbar } from "../components/UserToolbar";
import { api, DEMO_USER_ID } from "../services/api";

function buildCartKey(productId, selectedOptions) {
  const optionIds = (selectedOptions || [])
    .map((option) => Number(option.optionId || option.id))
    .sort((a, b) => a - b);
  return `${productId}:${optionIds.join("-")}`;
}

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
  const [customizingProduct, setCustomizingProduct] = useState(null);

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

  const selectedCartItems = selectedShop ? cart[selectedShop.id] || [] : [];
  const selectedQuantities = selectedCartItems.reduce((acc, item) => {
    acc[item.productId] = (acc[item.productId] || 0) + item.quantity;
    return acc;
  }, {});

  const cartItems = useMemo(() => selectedCartItems, [selectedCartItems]);

  const itemsTotal = cartItems.reduce((sum, item) => sum + item.subtotal, 0);
  const total = itemsTotal + (selectedShop?.deliveryFee || 0);

  async function handleCustomize(productId) {
    const product = await api.getUserProduct(productId);
    setCustomizingProduct(product);
  }

  function handleQuickAdd(product) {
    if (!selectedShop) {
      return;
    }

    const cartKey = buildCartKey(product.id, []);
    setOrderResult(null);
    setCart((current) => {
      const currentItems = [...(current[selectedShop.id] || [])];
      const existingIndex = currentItems.findIndex((entry) => entry.cartKey === cartKey);

      if (existingIndex >= 0) {
        currentItems[existingIndex] = {
          ...currentItems[existingIndex],
          quantity: currentItems[existingIndex].quantity + 1,
          subtotal: currentItems[existingIndex].subtotal + product.price,
        };
      } else {
        currentItems.push({
          cartKey,
          productId: product.id,
          name: product.name,
          quantity: 1,
          basePrice: product.price,
          unitPrice: product.price,
          subtotal: product.price,
          selectedOptions: [],
        });
      }

      return {
        ...current,
        [selectedShop.id]: currentItems,
      };
    });
  }

  function handleCustomizationConfirm(item) {
    if (!selectedShop) {
      return;
    }

    const cartKey = buildCartKey(item.product.id, item.selectedOptions);
    setOrderResult(null);
    setCart((current) => {
      const currentItems = [...(current[selectedShop.id] || [])];
      const existingIndex = currentItems.findIndex((entry) => entry.cartKey === cartKey);
      const nextEntry = {
        cartKey,
        productId: item.product.id,
        name: item.product.name,
        quantity: item.quantity,
        basePrice: item.product.price,
        unitPrice: item.unitPrice,
        subtotal: item.unitPrice * item.quantity,
        selectedOptions: item.selectedOptions,
      };

      if (existingIndex >= 0) {
        currentItems[existingIndex] = {
          ...currentItems[existingIndex],
          quantity: currentItems[existingIndex].quantity + item.quantity,
          subtotal:
            currentItems[existingIndex].subtotal + item.unitPrice * item.quantity,
        };
      } else {
        currentItems.push(nextEntry);
      }

      return {
        ...current,
        [selectedShop.id]: currentItems,
      };
    });
    setCustomizingProduct(null);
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
          productId: item.productId,
          quantity: item.quantity,
          selectedOptions: item.selectedOptions.map((option) => ({
            optionId: option.optionId,
          })),
        })),
    });

    setOrderResult(result);
    setCart((current) => ({ ...current, [selectedShop.id]: [] }));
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
          onCustomize={handleCustomize}
          onQuickAdd={handleQuickAdd}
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

      <CustomizationModal
        open={Boolean(customizingProduct)}
        product={customizingProduct}
        onClose={() => setCustomizingProduct(null)}
        onConfirm={handleCustomizationConfirm}
      />
    </>
  );
}
