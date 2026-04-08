import { useMemo, useState } from "react";
import { currency } from "../services/api";
import { SmartImage } from "./SmartImage";

export function CartPanel({
  user,
  shops,
  cart,
  favorites,
  orderHistory,
  rechargeAmount,
  onRechargeAmountChange,
  onRecharge,
  rechargeFeedback,
  selectedShop,
  items,
  itemsTotal,
  total,
  onSubmit,
  onChangeItemQuantity,
  orderResult,
  orderError,
  onSelectFavoriteShop,
  onSelectShop,
}) {
  const [activeOverlay, setActiveOverlay] = useState(null);

  const cartGroups = useMemo(() => {
    return Object.entries(cart || {})
      .map(([shopId, shopItems]) => {
        const shop = (shops || []).find((item) => item.id === Number(shopId));
        const totalItems = (shopItems || []).reduce((sum, item) => sum + item.quantity, 0);
        const totalAmount = (shopItems || []).reduce((sum, item) => sum + item.subtotal, 0);

        return {
          shopId: Number(shopId),
          shopName: shop?.name || `店铺 #${shopId}`,
          shopImageUrl: shop?.imageUrl,
          items: shopItems || [],
          totalItems,
          totalAmount,
        };
      })
      .filter((group) => group.items.length > 0)
      .sort((a, b) => a.shopName.localeCompare(b.shopName, "zh-CN"));
  }, [cart, shops]);

  const totalCartItemCount = cartGroups.reduce((sum, group) => sum + group.totalItems, 0);

  function closeOverlay() {
    setActiveOverlay(null);
  }

  function handleFavoriteSelect(shopId) {
    onSelectFavoriteShop?.(shopId);
    closeOverlay();
  }

  function handleCartShopSelect(shopId) {
    onSelectShop?.(shopId);
    closeOverlay();
  }

  async function handleConfirmRecharge() {
    const success = await onRecharge?.();
    if (success) {
      closeOverlay();
    }
  }

  async function handleConfirmOrder() {
    const success = await onSubmit?.();
    if (success) {
      closeOverlay();
    }
  }

  function requestRechargeConfirmation(event) {
    event.preventDefault();
    setActiveOverlay("confirmRecharge");
  }

  async function requestOrderConfirmation() {
    if (!items.length) {
      await onSubmit?.();
      return;
    }
    setActiveOverlay("confirmOrder");
  }

  const rechargeValue = Number(rechargeAmount || 0);

  return (
    <>
      <aside className="sidebar">
        <section className="panel">
          <div className="panel-title">
            <h3>用户信息</h3>
            <span>{user?.favorites?.length || 0} 个收藏</span>
          </div>
          <div className="profile-block">
            <SmartImage
              src={
                user?.avatarUrl && !String(user.avatarUrl).includes("image.pollinations.ai")
                  ? user.avatarUrl
                  : "/cartoon-chicken-avatar.svg"
              }
              alt={user?.name || "Demo User"}
              title={user?.name || "Demo User"}
              subtitle="Profile"
              className="avatar"
            />
            <div>
              <strong>{user?.name || "Demo User"}</strong>
              <p>{user?.email || "demo@local.app"}</p>
              <p>钱包余额：{currency(user?.walletBalance || 0)}</p>
            </div>
          </div>
          <div className="merchant-action-row user-action-row">
            <button className="pill active" type="button" onClick={() => setActiveOverlay("favorites")}>
              收藏店铺
            </button>
            <button className="pill" type="button" onClick={() => setActiveOverlay("orders")}>
              历史订单
            </button>
            <button className="pill" type="button" onClick={() => setActiveOverlay("cart")}>
              购物车
            </button>
          </div>
          <form className="compact-form" onSubmit={requestRechargeConfirmation}>
            <input
              type="number"
              min="1"
              max="2000"
              value={rechargeAmount}
              onChange={(event) => onRechargeAmountChange(event.target.value)}
              placeholder="充值金额，单次最多 2000"
            />
            <button className="primary-button" type="submit">
              钱包充值
            </button>
          </form>
          {rechargeFeedback ? (
            <div className={`result-box ${rechargeFeedback.type === "error" ? "result-box-error" : "result-box-success"}`}>
              <strong>{rechargeFeedback.type === "error" ? "充值失败" : "充值成功"}</strong>
              <p>{rechargeFeedback.message}</p>
            </div>
          ) : null}
        </section>

        <section className="panel">
          <div className="panel-title">
            <h3>订单预览</h3>
            <span>{selectedShop?.name || "未选择店铺"}</span>
          </div>

          <div className="cart-list">
            {items.length === 0 ? (
              <p className="empty">先从中间的菜单里加一些菜。</p>
            ) : (
              items.map((item) => (
                <div key={item.cartKey} className="cart-row cart-edit-row">
                  <div>
                    <span>
                      {item.name}
                      {item.selectedOptions?.length
                        ? ` (${item.selectedOptions.map((option) => option.name).join(" / ")})`
                        : ""}
                    </span>
                    <small>{currency(item.unitPrice)} / 份</small>
                  </div>
                  <div className="cart-row-actions">
                    <div className="counter">
                      <button type="button" onClick={() => onChangeItemQuantity?.(item.cartKey, -1)}>
                        -
                      </button>
                      <span>{item.quantity}</span>
                      <button type="button" onClick={() => onChangeItemQuantity?.(item.cartKey, 1)}>
                        +
                      </button>
                    </div>
                    <strong>{currency(item.subtotal)}</strong>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="summary">
            <div className="row between">
              <span>商品小计</span>
              <strong>{currency(itemsTotal)}</strong>
            </div>
            <div className="row between">
              <span>配送费</span>
              <strong>{currency(selectedShop?.deliveryFee || 0)}</strong>
            </div>
            <div className="row between total">
              <span>合计</span>
              <strong>{currency(total)}</strong>
            </div>
          </div>

          <button className="primary-button" onClick={requestOrderConfirmation}>
            提交订单
          </button>

          {orderError && activeOverlay !== "confirmOrder" ? (
            <div className="result-box result-box-error">
              <strong>下单失败</strong>
              <p>{orderError}</p>
            </div>
          ) : null}

          {orderResult ? (
            <div className="result-box result-box-success">
              <strong>订单已创建</strong>
              <p>订单号：#{orderResult.orderId}</p>
              <p>商家：{orderResult.shopName}</p>
              <p>总额：{currency(orderResult.totalAmount)}</p>
              <p>最新余额：{currency(orderResult.walletBalance)}</p>
            </div>
          ) : null}
        </section>
      </aside>

      {activeOverlay === "favorites" ? (
        <div className="modal-backdrop" onClick={closeOverlay}>
          <section className="modal-panel user-overlay-panel" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>收藏店铺</h3>
                <p>点击任意店铺，会直接跳转到对应商家。</p>
              </div>
              <button className="pill" type="button" onClick={closeOverlay}>
                关闭
              </button>
            </div>
            <div className="stack compact-stack overlay-scroll-list">
              {favorites?.length ? (
                favorites.map((shop) => (
                  <button
                    key={shop.id}
                    type="button"
                    className="mini-shop-row mini-shop-button"
                    onClick={() => handleFavoriteSelect(shop.id)}
                  >
                    <SmartImage
                      src={shop.imageUrl}
                      alt={shop.name}
                      title={shop.name}
                      subtitle="Favorite shop"
                    />
                    <div>
                      <strong>{shop.name}</strong>
                      <p>点击进入店铺</p>
                    </div>
                  </button>
                ))
              ) : (
                <p className="empty">你还没有收藏店铺。</p>
              )}
            </div>
          </section>
        </div>
      ) : null}

      {activeOverlay === "orders" ? (
        <div className="modal-backdrop" onClick={closeOverlay}>
          <section className="modal-panel user-overlay-panel" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>历史订单</h3>
                <p>查看最近下单记录和每笔订单明细。</p>
              </div>
              <button className="pill" type="button" onClick={closeOverlay}>
                关闭
              </button>
            </div>
            <div className="stack compact-stack overlay-scroll-list">
              {orderHistory?.length ? (
                orderHistory.map((order) => (
                  <div key={order.id} className="history-order-card">
                    <div className="row between">
                      <strong>#{order.id}</strong>
                      <span>{order.status}</span>
                    </div>
                    <p>{order.shopName}</p>
                    <small>{order.createdAt}</small>
                    <div className="history-order-items">
                      {order.items.map((item) => (
                        <div key={item.id} className="row between">
                          <span>
                            {item.name} x {item.quantity}
                          </span>
                          <strong>{currency(item.subtotal)}</strong>
                        </div>
                      ))}
                    </div>
                    <div className="row between">
                      <span>订单总额</span>
                      <strong>{currency(order.totalAmount)}</strong>
                    </div>
                  </div>
                ))
              ) : (
                <p className="empty">还没有历史订单，先下第一单吧。</p>
              )}
            </div>
          </section>
        </div>
      ) : null}

      {activeOverlay === "cart" ? (
        <div className="modal-backdrop" onClick={closeOverlay}>
          <section className="modal-panel user-overlay-panel" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>全局购物车</h3>
                <p>按店铺分类查看所有已加入商品，点击店铺可直接跳转过去。</p>
              </div>
              <button className="pill" type="button" onClick={closeOverlay}>
                关闭
              </button>
            </div>
            <div className="stack compact-stack overlay-scroll-list">
              {cartGroups.length ? (
                cartGroups.map((group) => (
                  <button
                    key={group.shopId}
                    type="button"
                    className="cart-shop-card"
                    onClick={() => handleCartShopSelect(group.shopId)}
                  >
                    <div className="row between">
                      <strong>{group.shopName}</strong>
                      <span>{group.totalItems} 件</span>
                    </div>
                    <p>{currency(group.totalAmount)}</p>
                    <div className="stack compact-stack cart-shop-items-preview">
                      {group.items.slice(0, 3).map((item) => (
                        <div key={item.cartKey} className="row between">
                          <small>
                            {item.name} x {item.quantity}
                          </small>
                          <small>{currency(item.subtotal)}</small>
                        </div>
                      ))}
                      {group.items.length > 3 ? <small>还有 {group.items.length - 3} 项...</small> : null}
                    </div>
                  </button>
                ))
              ) : (
                <p className="empty">购物车还是空的，先去挑些商品吧。</p>
              )}
            </div>
            <div className="modal-footer">
              <div>
                <small>全部商品数量</small>
                <p>{totalCartItemCount} 件</p>
              </div>
              <button className="pill" type="button" onClick={closeOverlay}>
                知道了
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {activeOverlay === "confirmRecharge" ? (
        <div className="modal-backdrop" onClick={closeOverlay}>
          <section className="modal-panel confirm-modal-panel" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>确认充值</h3>
                <p>单次充值上限为 2000 元，请确认后继续。</p>
              </div>
            </div>
            <div className="stack compact-stack">
              <div className="result-box">
                <strong>充值金额</strong>
                <p>{currency(rechargeValue)}</p>
              </div>
            </div>
            <div className="modal-footer">
              <button className="pill" type="button" onClick={closeOverlay}>
                取消
              </button>
              <button className="primary-button" type="button" onClick={handleConfirmRecharge}>
                确认充值
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {activeOverlay === "confirmOrder" ? (
        <div className="modal-backdrop" onClick={closeOverlay}>
          <section className="modal-panel confirm-modal-panel" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>确认提交订单</h3>
                <p>请确认店铺、金额和钱包余额是否无误。</p>
              </div>
            </div>
            <div className="stack compact-stack">
              <div className="result-box">
                <p>商家：{selectedShop?.name || "未选择店铺"}</p>
                <p>商品小计：{currency(itemsTotal)}</p>
                <p>配送费：{currency(selectedShop?.deliveryFee || 0)}</p>
                <strong>应付总额：{currency(total)}</strong>
                <p>当前余额：{currency(user?.walletBalance || 0)}</p>
              </div>
              {orderError ? (
                <div className="result-box result-box-error">
                  <strong>下单失败</strong>
                  <p>{orderError}</p>
                </div>
              ) : null}
            </div>
            <div className="modal-footer">
              <button className="pill" type="button" onClick={closeOverlay}>
                取消
              </button>
              <button className="primary-button" type="button" onClick={handleConfirmOrder}>
                确认下单
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
