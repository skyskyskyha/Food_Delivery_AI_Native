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

const NEW_TAG_VALUE = "__new_tag__";

export function MerchantModifierManager({
  selectedShop,
  selectedShopDetail,
  refreshKey,
  onDataChanged,
}) {
  const [selectedProductId, setSelectedProductId] = useState("");
  const [productDetail, setProductDetail] = useState(null);
  const [groupForm, setGroupForm] = useState(initialGroupForm);
  const [optionForms, setOptionForms] = useState({});
  const [productTag, setProductTag] = useState("");
  const [tagMode, setTagMode] = useState("existing");
  const [tagDraft, setTagDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const products = useMemo(() => selectedShopDetail?.products || [], [selectedShopDetail]);
  const selectedProduct =
    productDetail?.product || products.find((item) => item.id === Number(selectedProductId));

  const existingTags = useMemo(
    () => [...new Set(products.map((product) => product.tags?.[0]).filter(Boolean))],
    [products]
  );

  useEffect(() => {
    if (!products.length) {
      setSelectedProductId("");
      setProductDetail(null);
      setProductTag("");
      setTagDraft("");
      setTagMode("existing");
      setFeedback(null);
      return;
    }

    setSelectedProductId((current) => {
      const hasCurrent = products.some((product) => product.id === Number(current));
      return hasCurrent ? current : String(products[0].id);
    });
  }, [products]);

  useEffect(() => {
    if (!selectedProductId) {
      setProductDetail(null);
      setProductTag("");
      setTagDraft("");
      setTagMode("existing");
      setFeedback(null);
      return;
    }

    api
      .getMerchantProductModifiers(Number(selectedProductId))
      .then((detail) => {
        const currentTag = detail.product?.tags?.[0] || "";
        setProductDetail(detail);
        setProductTag(currentTag);
        setTagDraft(currentTag);
        setTagMode(currentTag && !existingTags.includes(currentTag) ? "new" : "existing");
        setFeedback(null);
      })
      .catch(console.error);
  }, [selectedProductId, refreshKey, existingTags]);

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

  function getResolvedTagValue() {
    return tagMode === "new" ? tagDraft.trim() : productTag.trim();
  }

  async function refreshCurrentProduct() {
    if (!selectedProductId) {
      return;
    }

    const detail = await api.getMerchantProductModifiers(Number(selectedProductId));
    const currentTag = detail.product?.tags?.[0] || "";
    setProductDetail(detail);
    setProductTag(currentTag);
    setTagDraft(currentTag);
    setTagMode(currentTag && !existingTags.includes(currentTag) ? "new" : "existing");
    await onDataChanged?.();
  }

  async function handleSaveProductMeta(event) {
    event.preventDefault();
    if (!selectedProduct) {
      return;
    }

    const nextTag = getResolvedTagValue();

    setBusy(true);
    setFeedback(null);
    try {
      await api.updateMerchantProduct(selectedProduct.id, {
        tag: nextTag,
      });
      await refreshCurrentProduct();
      setFeedback({ type: "success", message: "标签已更新。" });
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "标签保存失败，请稍后重试。" });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateGroup(event) {
    event.preventDefault();
    if (!selectedProductId) {
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const resolvedMinSelect =
        groupForm.selectionType === "single" ? 1 : Number(groupForm.minSelect);
      const resolvedMaxSelect =
        groupForm.selectionType === "single" ? 1 : Number(groupForm.maxSelect);

      await api.createModifierGroup(Number(selectedProductId), {
        ...groupForm,
        minSelect: resolvedMinSelect,
        maxSelect: resolvedMaxSelect,
        displayOrder: Number(groupForm.displayOrder),
      });
      setGroupForm(initialGroupForm);
      await refreshCurrentProduct();
      setFeedback({ type: "success", message: "规格组已创建。" });
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "规格组创建失败。" });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateOption(event, groupId) {
    event.preventDefault();
    const form = optionForms[groupId] || initialOptionForm;

    setBusy(true);
    setFeedback(null);
    try {
      await api.createModifierOption(groupId, {
        ...form,
        priceDelta: Number(form.priceDelta),
        displayOrder: Number(form.displayOrder),
      });
      setOptionForms((current) => ({ ...current, [groupId]: initialOptionForm }));
      await refreshCurrentProduct();
      setFeedback({ type: "success", message: "规格选项已添加。" });
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "规格选项添加失败。" });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteGroup(group) {
    if (!window.confirm(`确定删除规格组“${group.name}”吗？这会一并删除下面所有选项。`)) {
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      await api.deleteModifierGroup(group.id);
      await refreshCurrentProduct();
      setFeedback({ type: "success", message: `规格组“${group.name}”已删除。` });
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "删除规格组失败。" });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteOption(option) {
    if (!window.confirm(`确定删除选项“${option.name}”吗？`)) {
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      await api.deleteModifierOption(option.id);
      await refreshCurrentProduct();
      setFeedback({ type: "success", message: `选项“${option.name}”已删除。` });
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "删除选项失败。" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-title">
        <div>
          <h3>商品规格与标签</h3>
          <span>当前店铺下选择商品，统一维护标签、甜度、冰量、加料、套餐等规则</span>
        </div>
      </div>

      {feedback ? (
        <div className={`result-box ${feedback.type === "error" ? "result-box-error" : "result-box-success"}`}>
          <strong>{feedback.type === "error" ? "操作失败" : "操作成功"}</strong>
          <p>{feedback.message}</p>
        </div>
      ) : null}

      {!selectedShop ? (
        <div className="empty modifier-empty">请先在顶部选择一个商家。</div>
      ) : (
        <div className="modifier-admin-grid">
          <div className="modifier-admin-column">
            <div className="form">
              <div className="field-stack">
                <label className="field-label">选择商品</label>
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
            </div>

            {selectedProduct ? (
              <>
                <div className="modifier-product-card">
                  <strong>{selectedProduct.name}</strong>
                  <p>{selectedProduct.description}</p>
                  <div className="meta-wrap">
                    <small>{currency(selectedProduct.price)}</small>
                    <small>{(productDetail?.modifierGroups || []).length > 0 ? "已有规格" : "当前无规格"}</small>
                    <small>当前标签：{selectedProduct.tags?.[0] || "未设置"}</small>
                  </div>
                </div>

                <form className="form modifier-form-card" onSubmit={handleSaveProductMeta}>
                  <div className="panel-title">
                    <strong>编辑商品标签</strong>
                    <span>先从当前店铺已有标签中选择，也可以切到“新建标签”新增一个</span>
                  </div>

                  <div className="field-stack">
                    <label className="field-label">标签来源</label>
                    <select
                      value={tagMode === "new" ? NEW_TAG_VALUE : productTag}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (value === NEW_TAG_VALUE) {
                          setTagMode("new");
                          setTagDraft(productTag || "");
                        } else {
                          setTagMode("existing");
                          setProductTag(value);
                        }
                      }}
                      disabled={busy}
                    >
                      <option value="">不设置标签</option>
                      {existingTags.map((tag) => (
                        <option key={tag} value={tag}>
                          {tag}
                        </option>
                      ))}
                      <option value={NEW_TAG_VALUE}>新建标签...</option>
                    </select>
                  </div>

                  {tagMode === "new" ? (
                    <div className="field-stack">
                      <label className="field-label">新标签名称</label>
                      <input
                        value={tagDraft}
                        onChange={(event) => setTagDraft(event.target.value)}
                        placeholder="例如：招牌饮品 / 午餐便当 / 夜宵套餐"
                        disabled={busy}
                      />
                    </div>
                  ) : null}

                  <button className="primary-button" type="submit" disabled={busy}>
                    保存标签
                  </button>
                </form>
              </>
            ) : (
              <p className="empty">先选择当前店铺下的一个商品，再编辑标签和规格。</p>
            )}

            <form className="form modifier-form-card" onSubmit={handleCreateGroup}>
              <div className="panel-title">
                <strong>新增规格组</strong>
                <span>例：甜度 / 冰量 / 加料 / 套餐</span>
              </div>

              <div className="field-stack">
                <label className="field-label">规格组名称</label>
                <input
                  value={groupForm.name}
                  onChange={(event) => updateGroupForm("name", event.target.value)}
                  placeholder="例如：冰量"
                  disabled={!selectedProductId || busy}
                  required
                />
              </div>

              <div className="split-row">
                <div className="field-stack">
                  <label className="field-label">选择方式</label>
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
                </div>

                <div className="field-stack">
                  <label className="field-label">是否必选</label>
                  <select
                    value={groupForm.required ? "yes" : "no"}
                    onChange={(event) => updateGroupForm("required", event.target.value === "yes")}
                    disabled={!selectedProductId || busy}
                  >
                    <option value="yes">必选</option>
                    <option value="no">可选</option>
                  </select>
                </div>
              </div>

              <div className="split-row">
                <div className="field-stack">
                  <label className="field-label">最少可选数量</label>
                  <input
                    type="number"
                    min="0"
                    value={groupForm.minSelect}
                    onChange={(event) => updateGroupForm("minSelect", event.target.value)}
                    placeholder={groupForm.selectionType === "single" ? "单选固定为 1" : "例如：1"}
                    disabled={!selectedProductId || busy || groupForm.selectionType === "single"}
                  />
                </div>

                <div className="field-stack">
                  <label className="field-label">最多可选数量</label>
                  <input
                    type="number"
                    min="1"
                    value={groupForm.maxSelect}
                    onChange={(event) => updateGroupForm("maxSelect", event.target.value)}
                    placeholder={groupForm.selectionType === "single" ? "单选固定为 1" : "例如：1 或 3"}
                    disabled={!selectedProductId || busy || groupForm.selectionType === "single"}
                  />
                </div>
              </div>

              <div className="field-stack">
                <label className="field-label">显示排序</label>
                <input
                  type="number"
                  min="0"
                  value={groupForm.displayOrder}
                  onChange={(event) => updateGroupForm("displayOrder", event.target.value)}
                  placeholder="数字越小越靠前"
                  disabled={!selectedProductId || busy}
                />
              </div>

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
                        <button
                          className="danger-button"
                          type="button"
                          onClick={() => handleDeleteGroup(group)}
                          disabled={busy}
                        >
                          删除规格组
                        </button>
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
                              <button
                                className="danger-text-button"
                                type="button"
                                onClick={() => handleDeleteOption(option)}
                                disabled={busy}
                              >
                                删除
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <form className="form option-form-card" onSubmit={(event) => handleCreateOption(event, group.id)}>
                        <div className="panel-title">
                          <strong>新增选项</strong>
                          <span>例：少冰 / 五分糖 / 珍珠 +1 元</span>
                        </div>

                        <div className="field-stack">
                          <label className="field-label">选项名称</label>
                          <input
                            value={optionForm.name}
                            onChange={(event) => updateOptionForm(group.id, "name", event.target.value)}
                            placeholder="例如：少冰"
                            disabled={busy}
                            required
                          />
                        </div>

                        <div className="split-row">
                          <div className="field-stack">
                            <label className="field-label">额外价格</label>
                            <input
                              type="number"
                              step="0.01"
                              value={optionForm.priceDelta}
                              onChange={(event) => updateOptionForm(group.id, "priceDelta", event.target.value)}
                              placeholder="不加价填 0"
                              disabled={busy}
                            />
                          </div>

                          <div className="field-stack">
                            <label className="field-label">显示排序</label>
                            <input
                              type="number"
                              min="0"
                              value={optionForm.displayOrder}
                              onChange={(event) => updateOptionForm(group.id, "displayOrder", event.target.value)}
                              placeholder="数字越小越靠前"
                              disabled={busy}
                            />
                          </div>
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
      )}
    </section>
  );
}
