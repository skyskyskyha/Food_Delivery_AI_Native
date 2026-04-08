const express = require("express");
const { get, query, run, withTransaction } = require("../db");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
  toNumber,
  buildShopSummary,
  buildProduct,
  buildTaggedProduct,
  getModifierGroupsForProduct,
  getOrderHistoryForUser,
  getCartForUser,
  resolveSelectionsForProduct,
  stringifyOptionIds,
} = require("../lib/dataHelpers");

const router = express.Router();

router.use(requireAuth, requireRole("customer"));

function getAuthenticatedUser(req) {
  return get(
    `SELECT id, account_id, name, email, wallet_balance, avatar_url
     FROM users
     WHERE account_id = ?`,
    [req.account.id]
  );
}

router.get("/shops", (req, res) => {
  const user = getAuthenticatedUser(req);
  const category = (req.query.category || "").trim();
  const search = (req.query.search || "").trim().toLowerCase();

  const shops = query(
    `SELECT
       shops.id,
       shops.slug,
       shops.name,
       shops.category,
       shops.description,
       shops.delivery_fee,
       shops.min_order,
       shops.rating,
       shops.reviews_count,
       shops.eta_minutes,
       shops.image_url,
       shops.image_prompt,
       merchants.name AS merchant_name
     FROM shops
     JOIN merchants ON merchants.id = shops.merchant_id
     ORDER BY shops.rating DESC, shops.reviews_count DESC`
  )
    .filter((shop) => !category || shop.category === category)
    .filter((shop) => {
      if (!search) {
        return true;
      }

      const haystack = `${shop.name} ${shop.category} ${shop.description} ${shop.merchant_name}`.toLowerCase();
      return haystack.includes(search);
    })
    .map((shop) => buildShopSummary(shop, user.id));

  const categories = [...new Set(shops.map((shop) => shop.category))];
  res.json({ shops, categories });
});

router.get("/shops/:id", (req, res) => {
  const user = getAuthenticatedUser(req);
  const shop = get(
    `SELECT
       shops.id,
       shops.slug,
       shops.name,
       shops.category,
       shops.description,
       shops.delivery_fee,
       shops.min_order,
       shops.rating,
       shops.reviews_count,
       shops.eta_minutes,
       shops.image_url,
       shops.image_prompt,
       merchants.name AS merchant_name
     FROM shops
     JOIN merchants ON merchants.id = shops.merchant_id
     WHERE shops.id = ?`,
    [req.params.id]
  );

  if (!shop) {
    return res.status(404).json({ message: "Shop not found" });
  }

  const products = query(
    `SELECT id, shop_id, slug, name, description, price, image_url, image_prompt, tags, is_available
     FROM products
     WHERE shop_id = ?
     ORDER BY price ASC, id ASC`,
    [req.params.id]
  ).map((product) => ({
    ...buildTaggedProduct(product, shop.slug),
    modifierGroups: getModifierGroupsForProduct(product.id),
  }));

  res.json({
    ...buildShopSummary(shop, user.id),
    products,
  });
});

router.get("/me/profile", (req, res) => {
  const user = getAuthenticatedUser(req);

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  const favorites = query(
    `SELECT
       shops.id,
       shops.slug,
       shops.name,
       shops.category,
       shops.description,
       shops.delivery_fee,
       shops.min_order,
       shops.rating,
       shops.reviews_count,
       shops.eta_minutes,
       shops.image_url,
       shops.image_prompt,
       merchants.name AS merchant_name
     FROM favorites
     JOIN shops ON shops.id = favorites.shop_id
     JOIN merchants ON merchants.id = shops.merchant_id
     WHERE favorites.user_id = ?
     ORDER BY favorites.id DESC`,
    [user.id]
  ).map((item) => ({
    id: toNumber(item.id),
    name: item.name,
    imageUrl: buildShopSummary(item, user.id).imageUrl,
  }));

  res.json({
    id: toNumber(user.id),
    name: user.name,
    email: user.email,
    avatarUrl: user.avatar_url || "/cartoon-chicken-avatar.svg",
    walletBalance: toNumber(user.wallet_balance),
    favorites,
  });
});

router.get("/products/:productId", (req, res) => {
  const product = get(
    `SELECT id, shop_id, slug, name, description, price, image_url, image_prompt, tags, is_available
     FROM products
     WHERE id = ?`,
    [req.params.productId]
  );

  if (!product) {
    return res.status(404).json({ message: "Product not found" });
  }

  res.json({
    ...buildProduct(product),
    modifierGroups: getModifierGroupsForProduct(product.id),
  });
});

router.get("/me/orders", (req, res) => {
  const user = getAuthenticatedUser(req);

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  res.json({
    orders: getOrderHistoryForUser(user.id),
  });
});

router.get("/me/cart", (req, res) => {
  const user = getAuthenticatedUser(req);

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  res.json({
    cart: getCartForUser(user.id),
  });
});

router.put("/me/cart", (req, res, next) => {
  try {
    const user = getAuthenticatedUser(req);
    const incomingCart = req.body.cart && typeof req.body.cart === "object" ? req.body.cart : {};

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    withTransaction(() => {
      run("DELETE FROM cart_items WHERE user_id = ?", [user.id]);

      Object.entries(incomingCart).forEach(([shopId, items]) => {
        const numericShopId = Number(shopId);
        const shop = get("SELECT id FROM shops WHERE id = ?", [numericShopId]);

        if (!shop) {
          throw new Error(`Invalid shopId: ${shopId}`);
        }

        (Array.isArray(items) ? items : []).forEach((item) => {
          const productId = Number(item.productId);
          const quantity = Math.max(1, Number(item.quantity || 1));
          const product = get(
            `SELECT id, shop_id
             FROM products
             WHERE id = ?`,
            [productId]
          );

          if (!product || toNumber(product.shop_id) !== numericShopId) {
            throw new Error(`Invalid productId: ${productId}`);
          }

          const optionIds = (Array.isArray(item.selectedOptions) ? item.selectedOptions : [])
            .map((option) => Number(option.optionId || option.id || option))
            .filter(Boolean);

          resolveSelectionsForProduct(productId, optionIds);

          run(
            `INSERT INTO cart_items (
               user_id, shop_id, product_id, quantity, selected_option_ids, updated_at
             ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
            [user.id, numericShopId, productId, quantity, stringifyOptionIds(optionIds)]
          );
        });
      });
    });

    res.json({
      cart: getCartForUser(user.id),
    });
  } catch (error) {
    next(error);
  }
});

router.post("/me/favorites", (req, res) => {
  const user = getAuthenticatedUser(req);
  const shopId = Number(req.body.shopId);

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  if (!shopId) {
    return res.status(400).json({ message: "shopId is required" });
  }

  const existing = get("SELECT id FROM favorites WHERE user_id = ? AND shop_id = ?", [
    user.id,
    shopId,
  ]);

  if (existing) {
    run("DELETE FROM favorites WHERE id = ?", [existing.id]);
    return res.json({ favorited: false });
  }

  run("INSERT INTO favorites (user_id, shop_id) VALUES (?, ?)", [user.id, shopId]);
  return res.json({ favorited: true });
});

router.post("/me/recharge", (req, res) => {
  const user = getAuthenticatedUser(req);
  const amount = Number(req.body.amount);

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  if (!amount || amount <= 0) {
    return res.status(400).json({ message: "amount must be greater than 0" });
  }

  if (amount > 2000) {
    return res.status(400).json({ message: "Single recharge cannot exceed 2000" });
  }

  const updatedUser = withTransaction(() => {
    run("UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?", [amount, user.id]);
    run(
      "INSERT INTO wallet_transactions (user_id, type, amount, note) VALUES (?, 'RECHARGE', ?, ?)",
      [user.id, amount, "Wallet top up from user portal"]
    );
    return get("SELECT id, name, wallet_balance FROM users WHERE id = ?", [user.id]);
  });

  res.json({
    id: toNumber(updatedUser.id),
    name: updatedUser.name,
    walletBalance: toNumber(updatedUser.wallet_balance),
  });
});

router.post("/orders/simulate", (req, res, next) => {
  try {
    const user = getAuthenticatedUser(req);
    const shopId = Number(req.body.shopId);
    const items = Array.isArray(req.body.items) ? req.body.items : [];

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!shopId || items.length === 0) {
      return res.status(400).json({ message: "shopId and items are required" });
    }

    const shop = get("SELECT id, name, delivery_fee, min_order FROM shops WHERE id = ?", [shopId]);
    if (!shop) {
      return res.status(404).json({ message: "Shop not found" });
    }

    const normalizedItems = items.map((item) => {
      const product = get(
        `SELECT id, shop_id, name, price
         FROM products
         WHERE id = ?`,
        [item.productId]
      );

      if (!product || Number(product.shop_id) !== shopId) {
        throw new Error(`Invalid productId: ${item.productId}`);
      }

      const quantity = Number(item.quantity || 1);
      const price = toNumber(product.price);
      const modifierResolution = resolveSelectionsForProduct(product.id, item.selectedOptions || []);
      const configuredUnitPrice = Number((price + modifierResolution.modifierTotal).toFixed(2));

      return {
        productId: toNumber(product.id),
        name: product.name,
        unitPrice: configuredUnitPrice,
        basePrice: price,
        quantity,
        selectedOptions: modifierResolution.selections,
        subtotal: Number((configuredUnitPrice * quantity).toFixed(2)),
      };
    });

    const itemsTotal = normalizedItems.reduce((sum, item) => sum + item.subtotal, 0);
    const deliveryFee = toNumber(shop.delivery_fee);
    const totalAmount = Number((itemsTotal + deliveryFee).toFixed(2));

    if (itemsTotal < toNumber(shop.min_order)) {
      return res.status(400).json({
        message: `Minimum order is ${toNumber(shop.min_order)}`,
      });
    }

    const walletBalance = toNumber(user.wallet_balance);
    if (walletBalance < totalAmount) {
      return res.status(400).json({
        message: `Insufficient wallet balance. Current balance is ${walletBalance.toFixed(2)}`,
      });
    }

    const result = withTransaction(() => {
      const order = run(
        "INSERT INTO orders (user_id, shop_id, status, total_amount) VALUES (?, ?, 'PLACED', ?)",
        [user.id, shopId, totalAmount]
      );

      normalizedItems.forEach((item) => {
        const orderItemId = run(
          `INSERT INTO order_items (order_id, product_id, quantity, unit_price, subtotal)
           VALUES (?, ?, ?, ?, ?)`,
          [order.lastInsertRowid, item.productId, item.quantity, item.unitPrice, item.subtotal]
        ).lastInsertRowid;

        item.selectedOptions.forEach((selection) => {
          run(
            `INSERT INTO order_item_modifier_selections (
               order_item_id, modifier_group_id, modifier_option_id, modifier_group_name, modifier_option_name, price_delta
             ) VALUES (?, ?, ?, ?, ?, ?)`,
            [
              orderItemId,
              selection.groupId,
              selection.optionId,
              selection.groupName,
              selection.optionName,
              selection.priceDelta,
            ]
          );
        });
      });

      run("UPDATE users SET wallet_balance = wallet_balance - ? WHERE id = ?", [
        totalAmount,
        user.id,
      ]);
      run("DELETE FROM cart_items WHERE user_id = ? AND shop_id = ?", [user.id, shopId]);
      run(
        "INSERT INTO wallet_transactions (user_id, type, amount, note) VALUES (?, 'ORDER', ?, ?)",
        [user.id, -totalAmount, `Order #${order.lastInsertRowid} at ${shop.name}`]
      );

      const updatedUser = get("SELECT wallet_balance FROM users WHERE id = ?", [user.id]);

      return {
        orderId: order.lastInsertRowid,
        shopName: shop.name,
        items: normalizedItems,
        itemsTotal: Number(itemsTotal.toFixed(2)),
        deliveryFee,
        totalAmount,
        status: "PLACED",
        walletBalance: toNumber(updatedUser.wallet_balance),
      };
    });

    return res.json(result);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
