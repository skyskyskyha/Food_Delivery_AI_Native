require("dotenv").config({ path: require("path").join(__dirname, "../../../.env") });

const express = require("express");
const cors = require("cors");
const { initDb, query, get, run, withTransaction } = require("./db");
const { toAiImageUrl } = require("./db/seed-data");
const {
  generateImageAsset,
  hasGeneratedAsset,
  isConfigured,
} = require("./services/imageService");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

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

function buildShopSummary(shop, userId) {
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
    imageUrl: shop.image_url,
    imagePrompt: shop.image_prompt,
    isFavorite: Boolean(favorite),
  };
}

function buildProduct(product) {
  return {
    id: toNumber(product.id),
    shopId: toNumber(product.shop_id),
    slug: product.slug,
    name: product.name,
    description: product.description,
    price: toNumber(product.price),
    imageUrl: product.image_url,
    imagePrompt: product.image_prompt,
    isAvailable: toNumber(product.is_available) === 1,
    tags: toJsonArray(product.tags),
  };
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

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, message: "Food delivery API is running." });
});

app.get("/api/user/shops", (req, res) => {
  const userId = Number(req.query.userId || 1);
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
    .map((shop) => buildShopSummary(shop, userId));

  const categories = [...new Set(shops.map((shop) => shop.category))];

  res.json({
    shops,
    categories,
  });
});

app.get("/api/user/shops/:id", (req, res) => {
  const userId = Number(req.query.userId || 1);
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
    ...buildProduct(product),
    modifierGroups: getModifierGroupsForProduct(product.id),
  }));

  return res.json({
    ...buildShopSummary(shop, userId),
    products,
  });
});

app.get("/api/user/profile/:userId", (req, res) => {
  const user = get(
    `SELECT id, name, email, wallet_balance, avatar_url
     FROM users
     WHERE id = ?`,
    [req.params.userId]
  );

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  const favorites = query(
    `SELECT shops.id, shops.name, shops.image_url
     FROM favorites
     JOIN shops ON shops.id = favorites.shop_id
     WHERE favorites.user_id = ?
     ORDER BY favorites.id DESC`,
    [req.params.userId]
  ).map((item) => ({
    id: toNumber(item.id),
    name: item.name,
    imageUrl: item.image_url,
  }));

  res.json({
    id: toNumber(user.id),
    name: user.name,
    email: user.email,
    avatarUrl: user.avatar_url,
    walletBalance: toNumber(user.wallet_balance),
    favorites,
  });
});

app.get("/api/user/products/:productId", (req, res) => {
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

app.post("/api/user/profile/:userId/favorites", (req, res) => {
  const userId = Number(req.params.userId);
  const shopId = Number(req.body.shopId);

  if (!shopId) {
    return res.status(400).json({ message: "shopId is required" });
  }

  const existing = get("SELECT id FROM favorites WHERE user_id = ? AND shop_id = ?", [
    userId,
    shopId,
  ]);

  if (existing) {
    run("DELETE FROM favorites WHERE id = ?", [existing.id]);
    return res.json({ favorited: false });
  }

  run("INSERT INTO favorites (user_id, shop_id) VALUES (?, ?)", [userId, shopId]);
  return res.json({ favorited: true });
});

app.post("/api/user/profile/:userId/recharge", (req, res) => {
  const userId = Number(req.params.userId);
  const amount = Number(req.body.amount);

  if (!amount || amount <= 0) {
    return res.status(400).json({ message: "amount must be greater than 0" });
  }

  const user = withTransaction(() => {
    run("UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?", [
      amount,
      userId,
    ]);
    run(
      "INSERT INTO wallet_transactions (user_id, type, amount, note) VALUES (?, 'RECHARGE', ?, ?)",
      [userId, amount, "Wallet top up from user portal"]
    );
    return get("SELECT id, name, wallet_balance FROM users WHERE id = ?", [userId]);
  });

  res.json({
    id: toNumber(user.id),
    name: user.name,
    walletBalance: toNumber(user.wallet_balance),
  });
});

app.post("/api/user/orders/simulate", (req, res, next) => {
  try {
    const userId = Number(req.body.userId || 1);
    const shopId = Number(req.body.shopId);
    const items = Array.isArray(req.body.items) ? req.body.items : [];

    if (!shopId || items.length === 0) {
      return res.status(400).json({ message: "shopId and items are required" });
    }

    const shop = get(
      "SELECT id, name, delivery_fee, min_order FROM shops WHERE id = ?",
      [shopId]
    );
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

    const user = get("SELECT id, name, wallet_balance FROM users WHERE id = ?", [userId]);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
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
        [userId, shopId, totalAmount]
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
        userId,
      ]);
      run(
        "INSERT INTO wallet_transactions (user_id, type, amount, note) VALUES (?, 'ORDER', ?, ?)",
        [userId, -totalAmount, `Order #${order.lastInsertRowid} at ${shop.name}`]
      );

      const updatedUser = get("SELECT wallet_balance FROM users WHERE id = ?", [userId]);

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

app.get("/api/merchant/shops", (_req, res) => {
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
     ORDER BY shops.name ASC`
  ).map((shop) => {
    const productCount = get("SELECT COUNT(*) AS count FROM products WHERE shop_id = ?", [
      shop.id,
    ]);

    return {
      ...buildShopSummary(shop),
      productCount: toNumber(productCount?.count || 0),
    };
  });

  res.json({ shops });
});

app.get("/api/merchant/products/:productId/modifiers", (req, res) => {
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
    product: buildProduct(product),
    modifierGroups: getModifierGroupsForProduct(product.id),
  });
});

app.get("/api/merchant/image-service/status", (_req, res) => {
  res.json({
    configured: isConfigured(),
    provider: "OpenAI",
    model: "gpt-image-1.5",
  });
});

app.post("/api/merchant/shops", (req, res) => {
  const {
    merchantName,
    merchantDescription,
    supportPhone,
    name,
    category,
    description,
    deliveryFee,
    minOrder,
  } = req.body;

  if (!merchantName || !name || !category) {
    return res.status(400).json({
      message: "merchantName, name and category are required",
    });
  }

  const slugBase = `${merchantName}-${name}-${Date.now()}`;
  const slug = slugBase.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-");
  const imagePrompt = `hero cover image for ${name}, ${category} restaurant, realistic delivery app storefront photo`;
  const imageUrl = toAiImageUrl(imagePrompt);

  const result = withTransaction(() => {
    const merchantId = run(
      `INSERT INTO merchants (slug, name, description, support_phone)
       VALUES (?, ?, ?, ?)`,
      [slug, merchantName, merchantDescription || description || "", supportPhone || ""]
    ).lastInsertRowid;

    const shopId = run(
      `INSERT INTO shops (
         merchant_id, slug, name, category, description, delivery_fee, min_order,
         rating, reviews_count, eta_minutes, image_url, image_prompt
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        merchantId,
        slug,
        name,
        category,
        description || "",
        Number(deliveryFee || 0),
        Number(minOrder || 0),
        4.5,
        0,
        30,
        imageUrl,
        imagePrompt,
      ]
    ).lastInsertRowid;

    return get(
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
      [shopId]
    );
  });

  return res.status(201).json(buildShopSummary(result));
});

app.post("/api/merchant/products", (req, res) => {
  const { shopId, name, description, price, tags = [] } = req.body;

  if (!shopId || !name || price === undefined || price === null || price === "") {
    return res.status(400).json({ message: "shopId, name and price are required" });
  }

  const shop = get("SELECT id, name FROM shops WHERE id = ?", [shopId]);
  if (!shop) {
    return res.status(404).json({ message: "Shop not found" });
  }

  const slug = `${name}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-");
  const imagePrompt = `menu item for ${shop.name}: ${name}, ${description || "restaurant takeout dish"}, realistic food photography`;
  const imageUrl = toAiImageUrl(imagePrompt, 640, 480);

  const result = run(
    `INSERT INTO products (
       shop_id, slug, name, description, price, image_url, image_prompt, tags
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      Number(shopId),
      slug,
      name,
      description || "",
      Number(price),
      imageUrl,
      imagePrompt,
      JSON.stringify(tags),
    ]
  );

  const product = get(
    `SELECT id, shop_id, slug, name, description, price, image_url, image_prompt, tags, is_available
     FROM products
     WHERE id = ?`,
    [result.lastInsertRowid]
  );

  return res.status(201).json(buildProduct(product));
});

app.post("/api/merchant/products/:productId/modifier-groups", (req, res) => {
  const {
    name,
    selectionType = "single",
    required = false,
    minSelect = 0,
    maxSelect = selectionType === "single" ? 1 : 99,
    displayOrder = 0,
  } = req.body;

  const product = get("SELECT id FROM products WHERE id = ?", [req.params.productId]);
  if (!product) {
    return res.status(404).json({ message: "Product not found" });
  }

  if (!name) {
    return res.status(400).json({ message: "name is required" });
  }

  const groupId = run(
    `INSERT INTO product_modifier_groups (
       product_id, name, selection_type, required, min_select, max_select, display_order, is_available
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      req.params.productId,
      name,
      selectionType,
      required ? 1 : 0,
      Number(minSelect),
      Number(maxSelect),
      Number(displayOrder),
    ]
  ).lastInsertRowid;

  const created = get(
    `SELECT id, product_id, name, selection_type, required, min_select, max_select, display_order, is_available
     FROM product_modifier_groups
     WHERE id = ?`,
    [groupId]
  );

  res.status(201).json({
    id: toNumber(created.id),
    productId: toNumber(created.product_id),
    name: created.name,
    selectionType: created.selection_type,
    required: toNumber(created.required) === 1,
    minSelect: toNumber(created.min_select),
    maxSelect: toNumber(created.max_select),
    displayOrder: toNumber(created.display_order),
    isAvailable: toNumber(created.is_available) === 1,
    options: [],
  });
});

app.post("/api/merchant/modifier-groups/:groupId/options", (req, res) => {
  const {
    name,
    priceDelta = 0,
    isDefault = false,
    displayOrder = 0,
  } = req.body;

  const group = get(
    `SELECT id, selection_type
     FROM product_modifier_groups
     WHERE id = ?`,
    [req.params.groupId]
  );

  if (!group) {
    return res.status(404).json({ message: "Modifier group not found" });
  }

  if (!name) {
    return res.status(400).json({ message: "name is required" });
  }

  if (isDefault && group.selection_type === "single") {
    run("UPDATE product_modifier_options SET is_default = 0 WHERE group_id = ?", [req.params.groupId]);
  }

  const optionId = run(
    `INSERT INTO product_modifier_options (
       group_id, name, price_delta, is_default, display_order, is_available
     ) VALUES (?, ?, ?, ?, ?, 1)`,
    [
      req.params.groupId,
      name,
      Number(priceDelta),
      isDefault ? 1 : 0,
      Number(displayOrder),
    ]
  ).lastInsertRowid;

  const created = get(
    `SELECT id, group_id, name, price_delta, is_default, display_order, is_available
     FROM product_modifier_options
     WHERE id = ?`,
    [optionId]
  );

  res.status(201).json({
    id: toNumber(created.id),
    groupId: toNumber(created.group_id),
    name: created.name,
    priceDelta: toNumber(created.price_delta),
    isDefault: toNumber(created.is_default) === 1,
    displayOrder: toNumber(created.display_order),
    isAvailable: toNumber(created.is_available) === 1,
  });
});

app.post("/api/merchant/shops/:shopId/generate-image", async (req, res, next) => {
  try {
    const shop = get(
      `SELECT id, slug, name, category, image_prompt
       , image_url
       FROM shops
       WHERE id = ?`,
      [req.params.shopId]
    );

    if (!shop) {
      return res.status(404).json({ message: "Shop not found" });
    }

    if (shop.image_url && hasGeneratedAsset(shop.image_url)) {
      const updated = get(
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
        [req.params.shopId]
      );

      return res.json({
        shop: buildShopSummary(updated),
        generatedAssetUrl: shop.image_url,
        skipped: true,
        reason: "Shop image already exists",
      });
    }

    const asset = await generateImageAsset({
      prompt:
        req.body.prompt ||
        shop.image_prompt ||
        `hero cover image for ${shop.name}, ${shop.category} restaurant, realistic storefront`,
      fileStem: shop.slug || shop.name,
      folder: "shops",
      size: "1536x1024",
      quality: "medium",
    });

    run("UPDATE shops SET image_url = ? WHERE id = ?", [asset.publicUrl, req.params.shopId]);

    const updated = get(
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
      [req.params.shopId]
    );

    res.json({
      shop: buildShopSummary(updated),
      generatedAssetUrl: asset.publicUrl,
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/merchant/products/:productId/generate-image", async (req, res, next) => {
  try {
    const product = get(
      `SELECT id, shop_id, slug, name, description, image_prompt, image_url
       FROM products
       WHERE id = ?`,
      [req.params.productId]
    );

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (product.image_url && hasGeneratedAsset(product.image_url)) {
      const updated = get(
        `SELECT id, shop_id, slug, name, description, price, image_url, image_prompt, tags, is_available
         FROM products
         WHERE id = ?`,
        [req.params.productId]
      );

      return res.json({
        product: buildProduct(updated),
        generatedAssetUrl: product.image_url,
        skipped: true,
        reason: "Product image already exists",
      });
    }

    const asset = await generateImageAsset({
      prompt:
        req.body.prompt ||
        product.image_prompt ||
        `menu item photo for ${product.name}, ${product.description || "restaurant dish"}, realistic food photography`,
      fileStem: product.slug || product.name,
      folder: "products",
      size: "1024x1024",
      quality: "medium",
    });

    run("UPDATE products SET image_url = ? WHERE id = ?", [asset.publicUrl, req.params.productId]);

    const updated = get(
      `SELECT id, shop_id, slug, name, description, price, image_url, image_prompt, tags, is_available
       FROM products
       WHERE id = ?`,
      [req.params.productId]
    );

    res.json({
      product: buildProduct(updated),
      generatedAssetUrl: asset.publicUrl,
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/merchant/shops/:shopId/generate-sample-menu-images", async (req, res, next) => {
  try {
    const limit = Math.max(1, Math.min(Number(req.body.limit || 6), 12));
    const products = query(
      `SELECT id, shop_id, slug, name, description, image_prompt, image_url
       FROM products
       WHERE shop_id = ?
       ORDER BY id ASC
       LIMIT ?`,
      [req.params.shopId, limit]
    );

    if (products.length === 0) {
      return res.status(404).json({ message: "No products found for this shop" });
    }

    const generated = [];
    let skippedCount = 0;
    for (const product of products) {
      if (product.image_url && hasGeneratedAsset(product.image_url)) {
        skippedCount += 1;
        generated.push({
          productId: toNumber(product.id),
          imageUrl: product.image_url,
          skipped: true,
        });
        continue;
      }

      const asset = await generateImageAsset({
        prompt:
          product.image_prompt ||
          `menu item photo for ${product.name}, ${product.description || "restaurant dish"}, realistic food photography`,
        fileStem: product.slug || product.name,
        folder: "products",
        size: "1024x1024",
        quality: "medium",
      });

      run("UPDATE products SET image_url = ? WHERE id = ?", [asset.publicUrl, product.id]);
      generated.push({
        productId: toNumber(product.id),
        imageUrl: asset.publicUrl,
      });
    }

    res.json({
      generatedCount: generated.filter((item) => !item.skipped).length,
      skippedCount,
      items: generated,
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/merchant/prompts", (_req, res) => {
  const shops = query(
    `SELECT name, image_prompt
     FROM shops
     ORDER BY id ASC`
  );
  const products = query(
    `SELECT name, image_prompt
     FROM products
     ORDER BY id ASC
     LIMIT 50`
  );

  res.json({
    shops,
    products,
  });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({
    message: err.message || "Internal server error",
  });
});

async function start() {
  await initDb();
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

start().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
