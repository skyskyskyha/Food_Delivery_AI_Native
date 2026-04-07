import { currency } from "../services/api";
import { SmartImage } from "./SmartImage";

export function CartPanel({
  user,
  rechargeAmount,
  onRechargeAmountChange,
  onRecharge,
  selectedShop,
  items,
  itemsTotal,
  total,
  onSubmit,
  orderResult,
}) {
  return (
    <aside className="sidebar">
      <section className="panel">
        <div className="panel-title">
          <h3>用户信息</h3>
          <span>{user?.favorites?.length || 0} 个收藏</span>
        </div>
        <div className="profile-block">
          <SmartImage
            src={user?.avatarUrl}
            alt={user?.name || "Demo User"}
            title={user?.name || "Demo User"}
            subtitle="Profile"
            className="avatar"
          />
          <div>
            <strong>{user?.name || "Demo User"}</strong>
            <p>{user?.email || "demo@local.app"}</p>
          </div>
        </div>
        <form className="compact-form" onSubmit={onRecharge}>
          <input
            type="number"
            min="1"
            value={rechargeAmount}
            onChange={(event) => onRechargeAmountChange(event.target.value)}
            placeholder="充值金额"
          />
          <button className="primary-button" type="submit">
            钱包充值
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="panel-title">
          <h3>模拟订单</h3>
          <span>{selectedShop?.name || "未选择店铺"}</span>
        </div>

        <div className="cart-list">
              {items.length === 0 ? (
                <p className="empty">先从中间的菜单里加一些菜。</p>
              ) : (
                items.map((item) => (
                  <div key={item.cartKey} className="cart-row">
                    <span>
                      {item.name} x {item.quantity}
                      {item.selectedOptions?.length ? ` (${item.selectedOptions.map((option) => option.name).join(" / ")})` : ""}
                    </span>
                    <strong>{currency(item.subtotal)}</strong>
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

        <button className="primary-button" onClick={onSubmit}>
          提交模拟订单
        </button>

        {orderResult ? (
          <div className="result-box">
            <strong>订单已生成</strong>
            <p>订单号 #{orderResult.orderId}</p>
            <p>商家：{orderResult.shopName}</p>
            <p>总额：{currency(orderResult.totalAmount)}</p>
          </div>
        ) : null}
      </section>
    </aside>
  );
}
