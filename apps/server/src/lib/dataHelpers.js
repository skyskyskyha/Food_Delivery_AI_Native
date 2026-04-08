const { query, get } = require("../db");
const { normalizeProductTags } = require("../db/seed-data");
const { findExistingGeneratedAsset } = require("../services/imageService");

function toNumber(value) {
  return typeof value === "number" ? value : Number(value);
}

function toJsonArray(value) {
  if (!value) {
    return [];
  }

  try {
    return JSON.parse(value);
  } catch (_error) {
    return [];
  }
}

function sortOptionIds(optionIds = []) {
  return [...optionIds]
    .map((optionId) => Number(optionId))
    .filter(Boolean)
    .sort((a, b) => a - b);
}

function stringifyOptionIds(optionIds = []) {
  return JSON.stringify(sortOptionIds(optionIds));
}

function buildShopSummary(shop, userId) {
  const rawImageUrl = String(shop.image_url || "");
  const sanitizedImageUrl = rawImageUrl.startsWith("/") ? rawImageUrl : "";
  const localShopAsset =
    !sanitizedImageUrl && findExistingGeneratedAsset("shops", shop.slug || shop.name);

  const favorite = userId
    ? get("SELECT 1 AS found FROM favorites WHERE user_id = ? AND shop_id = ?", [
        userId,
        shop.id,
      ])
    : null;

  return {
    id: toNumber(shop.id),
    slug: shop.slug,
    name: shop.name,
    category: shop.category,
    description: shop.description,
    deliveryFee: toNumber(shop.delivery_fee),
    minOrder: toNumber(shop.min_order),
    rating: toNumber(shop.rating),
    reviewsCount: toNumber(shop.reviews_count),
    etaMinutes: toNumber(shop.eta_minutes),
    merchantName: shop.merchant_name,
    imageUrl: localShopAsset?.publicUrl || sanitizedImageUrl,
    imagePrompt: shop.image_prompt,
    isFavorite: Boolean(favorite),
  };
}

function buildProduct(product) {
  const rawImageUrl = String(product.image_url || "");
  const sanitizedImageUrl = rawImageUrl.startsWith("/") ? rawImageUrl : "";
  const localProductAsset =
    !sanitizedImageUrl && findExistingGeneratedAsset("products", product.slug || product.name);

  return {
    id: toNumber(product.id),
    shopId: toNumber(product.shop_id),
    slug: product.slug,
    name: product.name,
    description: product.description,
    price: toNumber(product.price),
    imageUrl: localProductAsset?.publicUrl || sanitizedImageUrl,
    imagePrompt: product.image_prompt,
    isAvailable: toNumber(product.is_available) === 1,
    tags: toJsonArray(product.tags),
  };
}

function buildTaggedProduct(product, shopSlug) {
  const built = buildProduct(product);
  if (built.tags.length > 0) {
    return built;
  }

  return {
    ...built,
    tags: normalizeProductTags(shopSlug, {
      ...product,
      imagePrompt: product.image_prompt || product.imagePrompt,
    }),
  };
}

function getOrderHistoryForUser(userId) {
  const orders = query(
    `SELECT
       orders.id,
       orders.shop_id,
       orders.status,
       orders.total_amount,
       orders.created_at,
       shops.name AS shop_name
     FROM orders
     JOIN shops ON shops.id = orders.shop_id
     WHERE orders.user_id = ?
     ORDER BY orders.id DESC
     LIMIT 12`,
    [userId]
  );

  return orders.map((order) => {
    const items = query(
      `SELECT id, product_id, quantity, unit_price, subtotal
       FROM order_items
       WHERE order_id = ?
       ORDER BY id ASC`,
      [order.id]
    ).map((item) => {
      const product = get("SELECT name FROM products WHERE id = ?", [item.product_id]);
      const selections = query(
        `SELECT modifier_option_name, price_delta
         FROM order_item_modifier_selections
         WHERE order_item_id = ?
         ORDER BY id ASC`,
        [item.id]
      ).map((selection) => ({
        optionName: selection.modifier_option_name,
        priceDelta: toNumber(selection.price_delta),
      }));

      return {
        id: toNumber(item.id),
        productId: toNumber(item.product_id),
        name: product?.name || "Unavailable product",
        quantity: toNumber(item.quantity),
        unitPrice: toNumber(item.unit_price),
        subtotal: toNumber(item.subtotal),
        selections,
      };
    });

    return {
      id: toNumber(order.id),
      shopId: toNumber(order.shop_id),
      shopName: order.shop_name,
      status: order.status,
      totalAmount: toNumber(order.total_amount),
      createdAt: order.created_at,
      items,
    };
  });
}

function getModifierGroupsForProduct(productId) {
  const groups = query(
    `SELECT id, product_id, name, selection_type, required, min_select, max_select, display_order, is_available
     FROM product_modifier_groups
     WHERE product_id = ? AND is_available = 1
     ORDER BY display_order ASC, id ASC`,
    [productId]
  );

  return groups.map((group) => ({
    id: toNumber(group.id),
    productId: toNumber(group.product_id),
    name: group.name,
    selectionType: group.selection_type,
    required: toNumber(group.required) === 1,
    minSelect: toNumber(group.min_select),
    maxSelect: toNumber(group.max_select),
    displayOrder: toNumber(group.display_order),
    isAvailable: toNumber(group.is_available) === 1,
    options: query(
      `SELECT id, group_id, name, price_delta, is_default, display_order, is_available
       FROM product_modifier_options
       WHERE group_id = ? AND is_available = 1
       ORDER BY display_order ASC, id ASC`,
      [group.id]
    ).map((option) => ({
      id: toNumber(option.id),
      groupId: toNumber(option.group_id),
      name: option.name,
      priceDelta: toNumber(option.price_delta),
      isDefault: toNumber(option.is_default) === 1,
      displayOrder: toNumber(option.display_order),
      isAvailable: toNumber(option.is_available) === 1,
    })),
  }));
}

function resolveSelectionsForProduct(productId, selectedOptions = []) {
  const groups = getModifierGroupsForProduct(productId);
  const normalizedSelectedOptionIds = (selectedOptions || [])
    .map((item) => Number(item.optionId || item))
    .filter(Boolean);
  const selectedOptionIds = new Set(normalizedSelectedOptionIds);
  const knownOptionIds = new Set(
    groups.flatMap((group) => group.options.map((option) => option.id))
  );

  normalizedSelectedOptionIds.forEach((optionId) => {
    if (!knownOptionIds.has(optionId)) {
      throw new Error(`Invalid modifier option: ${optionId}`);
    }
  });

  const resolvedSelections = [];
  let modifierTotal = 0;

  groups.forEach((group) => {
    const selectedInGroup = group.options.filter((option) => selectedOptionIds.has(option.id));
    const effectiveOptions =
      selectedInGroup.length > 0
        ? selectedInGroup
        : group.options.filter((option) => option.isDefault);

    if (group.selectionType === "single" && effectiveOptions.length > 1) {
      throw new Error(`Group "${group.name}" only allows one option`);
    }

    if (group.required && effectiveOptions.length === 0) {
      throw new Error(`Group "${group.name}" requires a selection`);
    }

    if (effectiveOptions.length < group.minSelect) {
      throw new Error(`Group "${group.name}" requires at least ${group.minSelect} selections`);
    }

    if (effectiveOptions.length > group.maxSelect) {
      throw new Error(`Group "${group.name}" allows at most ${group.maxSelect} selections`);
    }

    effectiveOptions.forEach((option) => {
      modifierTotal += option.priceDelta;
      resolvedSelections.push({
        groupId: group.id,
        optionId: option.id,
        groupName: group.name,
        optionName: option.name,
        priceDelta: option.priceDelta,
      });
    });
  });

  return {
    groups,
    selections: resolvedSelections,
    modifierTotal: Number(modifierTotal.toFixed(2)),
  };
}

function buildCartItemRecord(cartItem) {
  const product = get(
    `SELECT id, shop_id, slug, name, description, price, image_url, image_prompt, tags, is_available
     FROM products
     WHERE id = ?`,
    [cartItem.product_id]
  );

  if (!product || toNumber(product.shop_id) !== toNumber(cartItem.shop_id)) {
    return null;
  }

  const optionIds = toJsonArray(cartItem.selected_option_ids);
  const modifierResolution = resolveSelectionsForProduct(product.id, optionIds);
  const unitPrice = Number((toNumber(product.price) + modifierResolution.modifierTotal).toFixed(2));
  const quantity = Math.max(1, toNumber(cartItem.quantity));

  return {
    cartKey: `${product.id}:${sortOptionIds(optionIds).join("-")}`,
    productId: toNumber(product.id),
    name: product.name,
    quantity,
    basePrice: toNumber(product.price),
    unitPrice,
    subtotal: Number((unitPrice * quantity).toFixed(2)),
    selectedOptions: modifierResolution.selections.map((selection) => ({
      optionId: selection.optionId,
      groupId: selection.groupId,
      name: selection.optionName,
      groupName: selection.groupName,
      priceDelta: selection.priceDelta,
    })),
  };
}

function getCartForUser(userId) {
  const rows = query(
    `SELECT id, user_id, shop_id, product_id, quantity, selected_option_ids
     FROM cart_items
     WHERE user_id = ?
     ORDER BY shop_id ASC, id ASC`,
    [userId]
  );

  return rows.reduce((acc, row) => {
    const item = buildCartItemRecord(row);
    if (!item) {
      return acc;
    }

    const shopId = String(toNumber(row.shop_id));
    if (!acc[shopId]) {
      acc[shopId] = [];
    }
    acc[shopId].push(item);
    return acc;
  }, {});
}

module.exports = {
  toNumber,
  toJsonArray,
  sortOptionIds,
  stringifyOptionIds,
  buildShopSummary,
  buildProduct,
  buildTaggedProduct,
  getOrderHistoryForUser,
  getModifierGroupsForProduct,
  resolveSelectionsForProduct,
  buildCartItemRecord,
  getCartForUser,
};
