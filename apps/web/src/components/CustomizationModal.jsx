import { useEffect, useMemo, useState } from "react";
import { currency } from "../services/api";
import { SmartImage } from "./SmartImage";

function buildDefaultSelections(product) {
  const state = {};

  (product?.modifierGroups || []).forEach((group) => {
    const defaultIds = group.options.filter((option) => option.isDefault).map((option) => option.id);
    state[group.id] = group.selectionType === "single" ? defaultIds[0] || null : defaultIds;
  });

  return state;
}

function resolveSelectedOptions(product, selectionState) {
  return (product?.modifierGroups || []).flatMap((group) => {
    const rawValue = selectionState[group.id];
    const selectedIds = Array.isArray(rawValue) ? rawValue : rawValue ? [rawValue] : [];
    return group.options.filter((option) => selectedIds.includes(option.id));
  });
}

export function CustomizationModal({ product, open, onClose, onConfirm }) {
  const [selectionState, setSelectionState] = useState({});
  const [quantity, setQuantity] = useState(1);
  const visibleGroups = useMemo(
    () => (product?.modifierGroups || []).filter((group) => (group.options || []).length > 0),
    [product]
  );

  useEffect(() => {
    if (open && product) {
      setSelectionState(buildDefaultSelections(product));
      setQuantity(1);
    }
  }, [open, product]);

  const selectedOptions = useMemo(
    () => resolveSelectedOptions(product, selectionState),
    [product, selectionState]
  );

  const modifierTotal = selectedOptions.reduce((sum, option) => sum + option.priceDelta, 0);
  const unitPrice = (product?.price || 0) + modifierTotal;
  const totalPrice = unitPrice * quantity;

  function toggleOption(group, optionId) {
    setSelectionState((current) => {
      const currentValue = current[group.id];

      if (group.selectionType === "single") {
        return {
          ...current,
          [group.id]: optionId,
        };
      }

      const currentIds = Array.isArray(currentValue) ? currentValue : [];
      const exists = currentIds.includes(optionId);
      const nextIds = exists
        ? currentIds.filter((id) => id !== optionId)
        : [...currentIds, optionId].slice(0, group.maxSelect);

      return {
        ...current,
        [group.id]: nextIds,
      };
    });
  }

  function isOptionSelected(group, optionId) {
    const value = selectionState[group.id];
    return Array.isArray(value) ? value.includes(optionId) : value === optionId;
  }

  function handleConfirm() {
    onConfirm({
      product,
      quantity,
      selectedOptions: selectedOptions.map((option) => ({
        optionId: option.id,
        name: option.name,
        priceDelta: option.priceDelta,
      })),
      unitPrice,
    });
  }

  if (!open || !product) {
    return null;
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal-panel" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h3>{product.name}</h3>
            <p>{product.description}</p>
          </div>
          <button className="pill" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body">
          <SmartImage
            src={product.imageUrl}
            alt={product.name}
            title={product.name}
            subtitle={product.tags[0] || "Customize"}
            className="modal-image"
          />

          <div className="modifier-stack">
            {visibleGroups.map((group) => (
              <div key={group.id} className="modifier-group">
                <div className="row between">
                  <strong>{group.name}</strong>
                  <small>
                    {group.selectionType === "single" ? "单选" : `多选 ${group.minSelect}-${group.maxSelect}`}
                  </small>
                </div>
                <div className="modifier-options">
                  {group.options.map((option) => (
                    <button
                      key={option.id}
                      className={`modifier-option ${isOptionSelected(group, option.id) ? "active" : ""}`}
                      onClick={() => toggleOption(group, option.id)}
                    >
                      <span>{option.name}</span>
                      <strong>{option.priceDelta > 0 ? `+${currency(option.priceDelta)}` : "免费"}</strong>
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {visibleGroups.length === 0 ? (
              <div className="modifier-group">
                <p>这个商品当前没有可选规格，可以直接加入订单。</p>
              </div>
            ) : null}

            <div className="quantity-row">
              <span>数量</span>
              <div className="counter">
                <button onClick={() => setQuantity((current) => Math.max(1, current - 1))}>-</button>
                <span>{quantity}</span>
                <button onClick={() => setQuantity((current) => current + 1)}>+</button>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <div>
            <small>基础价 {currency(product.price)}</small>
            <p>规格加价 {currency(modifierTotal)}</p>
          </div>
          <button className="primary-button" onClick={handleConfirm}>
            加入订单 {currency(totalPrice)}
          </button>
        </div>
      </section>
    </div>
  );
}
