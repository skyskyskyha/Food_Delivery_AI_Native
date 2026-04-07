import { useEffect, useMemo, useState } from "react";
import { api, currency } from "../services/api";

const initialGroupForm = {
  name: "",
  selectionType: "single",
  required: true,
  minSelect: 1,
  maxSelect: 1,
  displayOrder: 0,
};

const initialOptionForm = {
  name: "",
  priceDelta: 0,
  isDefault: false,
  displayOrder: 0,
};

export function MerchantModifierManager({ shops, refreshKey, onDataChanged }) {
  const [selectedShopId, setSelectedShopId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [shopDetail, setShopDetail] = useState(null);
  const [productDetail, setProductDetail] = useState(null);
  const [groupForm, setGroupForm] = useState(initialGroupForm);
  const [optionForms, setOptionForms] = useState({});
  const [busy, setBusy] = useState(false);

  const products = useMemo(() => shopDetail?.products || [], [shopDetail]);
  const selectedProduct =
    productDetail?.product || products.find((item) => item.id === Number(selectedProductId));

  useEffect(() => {
    if (!shops.length) {
      return;
    }

    setSelectedShopId((current) => current || String(shops[0].id));
  }, [shops]);

  useEffect(() => {
    if (!selectedShopId) {
      setShopDetail(null);
      return;
    }

    api
      .getShopDetail(Number(selectedShopId))
      .then((detail) => {
        setShopDetail(detail);
        setSelectedProductId((current) => {
          const hasCurrent = detail.products.some((product) => product.id === Number(current));
          return hasCurrent ? current : String(detail.products[0]?.id || "");
        });
      })
      .catch(console.error);
  }, [selectedShopId, refreshKey]);

  useEffect(() => {
    if (!selectedProductId) {
      setProductDetail(null);
      return;
    }

    api
      .getMerchantProductModifiers(Number(selectedProductId))
      .then(setProductDetail)
      .catch(console.error);
  }, [selectedProductId, refreshKey]);

  function updateGroupForm(field, value) {
    setGroupForm((current) => ({ ...current, [field]: value }));
  }

  function updateOptionForm(groupId, field, value) {
    setOptionForms((current) => ({
      ...current,
      [groupId]: {
        ...(current[groupId] || initialOptionForm),
        [field]: value,
      },
    }));
  }

  async function handleCreateGroup(event) {
    event.preventDefault();
    if (!selectedProductId) {
      return;
    }

    setBusy(true);
    try {
      await api.createModifierGroup(Number(selectedProductId), {
        ...groupForm,
        minSelect: Number(groupForm.minSelect),
        maxSelect: Number(groupForm.maxSelect),
        displayOrder: Number(groupForm.displayOrder),
      });
      setGroupForm(initialGroupForm);
      setProductDetail(await api.getMerchantProductModifiers(Number(selectedProductId)));
      onDataChanged?.();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateOption(event, groupId) {
    event.preventDefault();
    const form = optionForms[groupId] || initialOptionForm;

    setBusy(true);
    try {
      await api.createModifierOption(groupId, {
        ...form,
        priceDelta: Number(form.priceDelta),
        displayOrder: Number(form.displayOrder),
      });
      setOptionForms((current) => ({ ...current, [groupId]: initialOptionForm }));
      setProductDetail(await api.getMerchantProductModifiers(Number(selectedProductId)));
      onDataChanged?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-title">
        <div>
          <h3>商品规格管理</h3>
          <span>按商品配置甜度、冰量、加料、套餐等规则</span>
        </div>
      </div>

      <div className="modifier-admin-grid">
        <div className="modifier-admin-column">
          <div className="form">
            <select value={selectedShopId} onChange={(event) => setSelectedShopId(event.target.value)}>
              <option value="">选择店铺</option>
              {shops.map((shop) => (
                <option key={shop.id} value={shop.id}>
                  {shop.name}
                </option>
              ))}
            </select>

            <select
              value={selectedProductId}
              onChange={(event) => setSelectedProductId(event.target.value)}
              disabled={!products.length}
            >
              <option value="">选择商品</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
          </div>

          {selectedProduct ? (
            <div className="modifier-product-card">
              <strong>{selectedProduct.name}</strong>
              <p>{selectedProduct.description}</p>
              <div className="meta-wrap">
                <small>{currency(selectedProduct.price)}</small>
                <small>
                  {(productDetail?.modifierGroups || []).length > 0 ? "已有规格" : "当前无规格"}
                </small>
              </div>
            </div>
          ) : (
            <p className="empty">先选择一个商品，再为它配置规格。</p>
          )}

          <form className="form modifier-form-card" onSubmit={handleCreateGroup}>
            <div className="panel-title">
              <strong>新增规格组</strong>
              <span>例：甜度 / 冰量 / 加料 / 套餐</span>
            </div>
            <input
              value={groupForm.name}
              onChange={(event) => updateGroupForm("name", event.target.value)}
              placeholder="规格组名称"
              disabled={!selectedProductId || busy}
              required
            />
            <div className="split-row">
              <select
                value={groupForm.selectionType}
                onChange={(event) => {
                  const selectionType = event.target.value;
                  setGroupForm((current) => ({
                    ...current,
                    selectionType,
                    minSelect: selectionType === "single" ? 1 : current.minSelect,
                    maxSelect: selectionType === "single" ? 1 : current.maxSelect,
                  }));
                }}
                disabled={!selectedProductId || busy}
              >
                <option value="single">单选</option>
                <option value="multiple">多选</option>
              </select>
              <select
                value={groupForm.required ? "yes" : "no"}
                onChange={(event) => updateGroupForm("required", event.target.value === "yes")}
                disabled={!selectedProductId || busy}
              >
                <option value="yes">必选</option>
                <option value="no">可选</option>
              </select>
            </div>
            <div className="split-row">
              <input
                type="number"
                min="0"
                value={groupForm.minSelect}
                onChange={(event) => updateGroupForm("minSelect", event.target.value)}
                placeholder="最少选择"
                disabled={!selectedProductId || busy}
              />
              <input
                type="number"
                min="1"
                value={groupForm.maxSelect}
                onChange={(event) => updateGroupForm("maxSelect", event.target.value)}
                placeholder="最多选择"
                disabled={!selectedProductId || busy}
              />
            </div>
            <input
              type="number"
              min="0"
              value={groupForm.displayOrder}
              onChange={(event) => updateGroupForm("displayOrder", event.target.value)}
              placeholder="排序"
              disabled={!selectedProductId || busy}
            />
            <button className="primary-button" type="submit" disabled={!selectedProductId || busy}>
              新增规格组
            </button>
          </form>
        </div>

        <div className="modifier-admin-column">
          <div className="modifier-group-list">
            {(productDetail?.modifierGroups || []).length === 0 ? (
              <div className="empty modifier-empty">
                这个商品目前没有任何规格。像可乐、鸡翅这类标准单品可以保持无规格；奶茶、煎饼、牛排等则建议继续添加规格。
              </div>
            ) : (
              productDetail.modifierGroups.map((group) => {
                const optionForm = optionForms[group.id] || initialOptionForm;
                return (
                  <article key={group.id} className="modifier-admin-card">
                    <div className="panel-title">
                      <div>
                        <strong>{group.name}</strong>
                        <div className="meta-wrap">
                          <small>{group.selectionType === "single" ? "单选" : "多选"}</small>
                          <small>{group.required ? "必选" : "可选"}</small>
                          <small>
                            {group.minSelect} - {group.maxSelect}
                          </small>
                        </div>
                      </div>
                    </div>

                    <div className="modifier-option-admin-list">
                      {group.options.map((option) => (
                        <div key={option.id} className="modifier-option-row">
                          <span>{option.name}</span>
                          <div className="modifier-option-meta">
                            <small>{option.isDefault ? "默认" : "非默认"}</small>
                            <strong>
                              {option.priceDelta > 0 ? `+${currency(option.priceDelta)}` : "不加价"}
                            </strong>
                          </div>
                        </div>
                      ))}
                    </div>

                    <form className="form option-form-card" onSubmit={(event) => handleCreateOption(event, group.id)}>
                      <div className="panel-title">
                        <strong>新增选项</strong>
                        <span>例：少冰 / 五分糖 / 珍珠 +1 元</span>
                      </div>
                      <input
                        value={optionForm.name}
                        onChange={(event) => updateOptionForm(group.id, "name", event.target.value)}
                        placeholder="选项名称"
                        disabled={busy}
                        required
                      />
                      <div className="split-row">
                        <input
                          type="number"
                          step="0.01"
                          value={optionForm.priceDelta}
                          onChange={(event) => updateOptionForm(group.id, "priceDelta", event.target.value)}
                          placeholder="加价金额"
                          disabled={busy}
                        />
                        <input
                          type="number"
                          min="0"
                          value={optionForm.displayOrder}
                          onChange={(event) => updateOptionForm(group.id, "displayOrder", event.target.value)}
                          placeholder="排序"
                          disabled={busy}
                        />
                      </div>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={optionForm.isDefault}
                          onChange={(event) => updateOptionForm(group.id, "isDefault", event.target.checked)}
                          disabled={busy}
                        />
                        <span>设为默认值</span>
                      </label>
                      <button className="pill active" type="submit" disabled={busy}>
                        添加选项
                      </button>
                    </form>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
