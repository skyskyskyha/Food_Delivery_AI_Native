import { useEffect, useMemo, useRef, useState } from "react";
import { CartPanel } from "../components/CartPanel";
import { CustomizationModal } from "../components/CustomizationModal";
import { ShopDetail } from "../components/ShopDetail";
import { ShopList } from "../components/ShopList";
import { UserToolbar } from "../components/UserToolbar";
import { api } from "../services/api";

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
  const [orderHistory, setOrderHistory] = useState([]);
  const [cart, setCart] = useState({});
  const [rechargeAmount, setRechargeAmount] = useState("50");
  const [rechargeFeedback, setRechargeFeedback] = useState(null);
  const [orderResult, setOrderResult] = useState(null);
  const [orderError, setOrderError] = useState("");
  const [customizingProduct, setCustomizingProduct] = useState(null);
  const hasHydratedCart = useRef(false);

  async function loadShopList(nextCategory = activeCategory, nextSearch = search) {
    const data = await api.getUserShops({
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

    const detail = await api.getShopDetail(shopId);
    setSelectedShop(detail);
  }

  async function loadProfile() {
    setUser(await api.getMyProfile());
  }

  async function loadOrderHistory() {
    const data = await api.getMyOrders();
    setOrderHistory(data.orders || []);
  }

  async function loadCart() {
    const data = await api.getMyCart();
    setCart(data.cart || {});
    hasHydratedCart.current = true;
  }

  useEffect(() => {
    Promise.all([loadShopList("", ""), loadProfile(), loadOrderHistory(), loadCart()]).catch(
      console.error
    );
  }, []);

  useEffect(() => {
    loadSelectedShop(selectedShopId).catch(console.error);
  }, [selectedShopId]);

  useEffect(() => {
    if (!hasHydratedCart.current) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      api.saveMyCart(cart).catch((error) => {
        console.error("Failed to save cart", error);
      });
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [cart]);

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
    setOrderError("");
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
    setOrderError("");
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

  function handleCartQuantityChange(cartKey, delta) {
    if (!selectedShop) {
      return;
    }

    setOrderResult(null);
    setOrderError("");
    setCart((current) => {
      const currentItems = [...(current[selectedShop.id] || [])];
      const index = currentItems.findIndex((entry) => entry.cartKey === cartKey);

      if (index < 0) {
        return current;
      }

      const target = currentItems[index];
      const nextQuantity = target.quantity + delta;

      if (nextQuantity <= 0) {
        currentItems.splice(index, 1);
      } else {
        currentItems[index] = {
          ...target,
          quantity: nextQuantity,
          subtotal: Number((target.unitPrice * nextQuantity).toFixed(2)),
        };
      }

      return {
        ...current,
        [selectedShop.id]: currentItems,
      };
    });
  }

  async function handleFavorite(shopId) {
    await api.toggleFavorite(shopId);
    await Promise.all([loadShopList(), loadSelectedShop(shopId), loadProfile()]);
  }

  async function handleRecharge() {
    const amount = Number(rechargeAmount);
    setRechargeFeedback(null);

    try {
      if (!amount || amount <= 0) {
        throw new Error("充值金额必须大于 0");
      }
      if (amount > 2000) {
        throw new Error("单次充值不能超过 2000 元");
      }

      await api.recharge(amount);
      await loadProfile();
      setRechargeFeedback({ type: "success", message: `已成功充值 ${amount} 元。` });
      return true;
    } catch (error) {
      setRechargeFeedback({ type: "error", message: error.message || "充值失败，请稍后重试" });
      return false;
    }
  }

  async function handleOrderSubmit() {
    if (!selectedShop || cartItems.length === 0) {
      setOrderResult(null);
      setOrderError("请先选购一些商品，再提交订单。");
      return false;
    }

    setOrderError("");

    try {
      const result = await api.simulateOrder({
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
      await Promise.all([loadProfile(), loadOrderHistory()]);
      return true;
    } catch (error) {
      setOrderResult(null);
      setOrderError(error.message || "下单失败，请稍后重试");
      return false;
    }
  }

  async function handleCategoryChange(nextCategory) {
    setActiveCategory(nextCategory);
    await loadShopList(nextCategory, search);
  }

  async function handleSearchChange(nextSearch) {
    setSearch(nextSearch);
    await loadShopList(activeCategory, nextSearch);
  }

  function handleFavoriteShopSelect(shopId) {
    setSelectedShopId(shopId);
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
          shops={shops}
          cart={cart}
          rechargeAmount={rechargeAmount}
          onRechargeAmountChange={setRechargeAmount}
          onRecharge={handleRecharge}
          rechargeFeedback={rechargeFeedback}
          selectedShop={selectedShop}
          items={cartItems}
          itemsTotal={itemsTotal}
          total={total}
          onSubmit={handleOrderSubmit}
          onChangeItemQuantity={handleCartQuantityChange}
          orderResult={orderResult}
          orderError={orderError}
          favorites={user?.favorites || []}
          orderHistory={orderHistory}
          onSelectFavoriteShop={handleFavoriteShopSelect}
          onSelectShop={setSelectedShopId}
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
