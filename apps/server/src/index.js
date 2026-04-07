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
  ).map(buildProduct);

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

      return {
        productId: toNumber(product.id),
        name: product.name,
        unitPrice: price,
        quantity,
        subtotal: Number((price * quantity).toFixed(2)),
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

    const result = withTransaction(() => {
      const order = run(
        "INSERT INTO orders (user_id, shop_id, status, total_amount) VALUES (?, ?, 'SIMULATED', ?)",
        [userId, shopId, totalAmount]
      );

      normalizedItems.forEach((item) => {
        run(
          `INSERT INTO order_items (order_id, product_id, quantity, unit_price, subtotal)
           VALUES (?, ?, ?, ?, ?)`,
          [order.lastInsertRowid, item.productId, item.quantity, item.unitPrice, item.subtotal]
        );
      });

      return {
        orderId: order.lastInsertRowid,
        shopName: shop.name,
        items: normalizedItems,
        itemsTotal: Number(itemsTotal.toFixed(2)),
        deliveryFee,
        totalAmount,
        status: "SIMULATED",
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
