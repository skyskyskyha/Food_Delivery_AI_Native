const express = require("express");
const { get, query, run, withTransaction } = require("../db");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
  generateImageAsset,
  hasGeneratedAsset,
  isConfigured,
} = require("../services/imageService");
const {
  toNumber,
  buildShopSummary,
  buildProduct,
  getModifierGroupsForProduct,
} = require("../lib/dataHelpers");

const router = express.Router();

router.use(requireAuth, requireRole("merchant"));

function getAuthenticatedMerchant(req) {
  return get(
    `SELECT id, account_id, slug, name, description, support_phone
     FROM merchants
     WHERE account_id = ?`,
    [req.account.id]
  );
}

function getOwnedShops(req) {
  const merchant = getAuthenticatedMerchant(req);
  if (!merchant) {
    return [];
  }

  return query(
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
     WHERE shops.merchant_id = ?
     ORDER BY shops.name ASC`,
    [merchant.id]
  );
}

function getOwnedShop(req, shopId) {
  const merchant = getAuthenticatedMerchant(req);
  if (!merchant) {
    return null;
  }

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
     WHERE shops.id = ? AND shops.merchant_id = ?`,
    [shopId, merchant.id]
  );
}

function getOwnedProduct(req, productId) {
  const merchant = getAuthenticatedMerchant(req);
  if (!merchant) {
    return null;
  }

  return get(
    `SELECT
       products.id,
       products.shop_id,
       products.slug,
       products.name,
       products.description,
       products.price,
       products.image_url,
       products.image_prompt,
       products.tags,
       products.is_available
     FROM products
     JOIN shops ON shops.id = products.shop_id
     WHERE products.id = ? AND shops.merchant_id = ?`,
    [productId, merchant.id]
  );
}

function getOwnedGroup(req, groupId) {
  const merchant = getAuthenticatedMerchant(req);
  if (!merchant) {
    return null;
  }

  return get(
    `SELECT
       product_modifier_groups.id,
       product_modifier_groups.product_id,
       product_modifier_groups.name,
       product_modifier_groups.selection_type,
       product_modifier_groups.required,
       product_modifier_groups.min_select,
       product_modifier_groups.max_select,
       product_modifier_groups.display_order,
       product_modifier_groups.is_available
     FROM product_modifier_groups
     JOIN products ON products.id = product_modifier_groups.product_id
     JOIN shops ON shops.id = products.shop_id
     WHERE product_modifier_groups.id = ? AND shops.merchant_id = ?`,
    [groupId, merchant.id]
  );
}

function getOwnedOption(req, optionId) {
  const merchant = getAuthenticatedMerchant(req);
  if (!merchant) {
    return null;
  }

  return get(
    `SELECT
       product_modifier_options.id,
       product_modifier_options.group_id,
       product_modifier_options.name
     FROM product_modifier_options
     JOIN product_modifier_groups ON product_modifier_groups.id = product_modifier_options.group_id
     JOIN products ON products.id = product_modifier_groups.product_id
     JOIN shops ON shops.id = products.shop_id
     WHERE product_modifier_options.id = ? AND shops.merchant_id = ?`,
    [optionId, merchant.id]
  );
}

function buildMerchantShopDetail(shop) {
  const products = query(
    `SELECT id, shop_id, slug, name, description, price, image_url, image_prompt, tags, is_available
     FROM products
     WHERE shop_id = ?
     ORDER BY price ASC, id ASC`,
    [shop.id]
  ).map((product) => ({
    ...buildProduct(product),
    modifierGroups: getModifierGroupsForProduct(product.id),
  }));

  return {
    ...buildShopSummary(shop),
    products,
  };
}

router.get("/shops", (req, res) => {
  const shops = getOwnedShops(req).map((shop) => {
    const productCount = get("SELECT COUNT(*) AS count FROM products WHERE shop_id = ?", [shop.id]);

    return {
      ...buildShopSummary(shop),
      productCount: toNumber(productCount?.count || 0),
    };
  });

  res.json({ shops });
});

router.get("/shops/:shopId", (req, res) => {
  const shop = getOwnedShop(req, req.params.shopId);
  if (!shop) {
    return res.status(404).json({ message: "Shop not found" });
  }

  res.json(buildMerchantShopDetail(shop));
});

router.get("/products/:productId/modifiers", (req, res) => {
  const product = getOwnedProduct(req, req.params.productId);

  if (!product) {
    return res.status(404).json({ message: "Product not found" });
  }

  res.json({
    product: buildProduct(product),
    modifierGroups: getModifierGroupsForProduct(product.id),
  });
});

router.get("/image-service/status", (_req, res) => {
  res.json({
    configured: isConfigured(),
    provider: "OpenAI",
    model: "gpt-image-1.5",
  });
});

router.post("/shops", (req, res) => {
  const merchant = getAuthenticatedMerchant(req);
  const { name, category, description, deliveryFee, minOrder } = req.body;

  if (!merchant) {
    return res.status(404).json({ message: "Merchant profile not found" });
  }

  if (!name || !category) {
    return res.status(400).json({
      message: "name and category are required",
    });
  }

  const slugBase = `${merchant.slug}-${name}-${Date.now()}`;
  const slug = slugBase.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-");
  const imagePrompt = `hero cover image for ${name}, ${category} restaurant, realistic delivery app storefront photo`;

  const shopId = run(
    `INSERT INTO shops (
       merchant_id, slug, name, category, description, delivery_fee, min_order,
       rating, reviews_count, eta_minutes, image_url, image_prompt
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      merchant.id,
      slug,
      name,
      category,
      description || "",
      Number(deliveryFee || 0),
      Number(minOrder || 0),
      4.5,
      0,
      30,
      "",
      imagePrompt,
    ]
  ).lastInsertRowid;

  const result = getOwnedShop(req, shopId);
  return res.status(201).json(buildShopSummary(result));
});

router.post("/products", (req, res) => {
  const { shopId, name, description, price, tags = [], tag = "" } = req.body;

  if (!shopId || !name || price === undefined || price === null || price === "") {
    return res.status(400).json({ message: "shopId, name and price are required" });
  }

  const shop = getOwnedShop(req, shopId);
  if (!shop) {
    return res.status(404).json({ message: "Shop not found" });
  }

  const slug = `${name}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-");
  const imagePrompt = `menu item for ${shop.name}: ${name}, ${description || "restaurant takeout dish"}, realistic food photography`;
  const normalizedTag = Array.isArray(tags)
    ? tags.map((item) => String(item).trim()).filter(Boolean)[0] || ""
    : String(tag || "").trim();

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
      "",
      imagePrompt,
      JSON.stringify(normalizedTag ? [normalizedTag] : []),
    ]
  );

  const product = getOwnedProduct(req, result.lastInsertRowid);
  return res.status(201).json(buildProduct(product));
});

router.patch("/products/:productId", (req, res) => {
  const productId = Number(req.params.productId);
  const { tag = "", name, description, price } = req.body;
  const product = getOwnedProduct(req, productId);

  if (!product) {
    return res.status(404).json({ message: "Product not found" });
  }

  const normalizedTag = String(tag || "").trim();

  run(
    `UPDATE products
     SET name = ?, description = ?, price = ?, tags = ?
     WHERE id = ?`,
    [
      name === undefined ? product.name : name,
      description === undefined ? product.description : description,
      price === undefined || price === null || price === "" ? product.price : Number(price),
      JSON.stringify(normalizedTag ? [normalizedTag] : []),
      productId,
    ]
  );

  const updated = getOwnedProduct(req, productId);
  res.json(buildProduct(updated));
});

router.post("/products/:productId/modifier-groups", (req, res) => {
  const {
    name,
    selectionType = "single",
    required = false,
    minSelect = 0,
    maxSelect = selectionType === "single" ? 1 : 99,
    displayOrder = 0,
  } = req.body;

  const product = getOwnedProduct(req, req.params.productId);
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

  const created = getOwnedGroup(req, groupId);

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

router.post("/modifier-groups/:groupId/options", (req, res) => {
  const { name, priceDelta = 0, isDefault = false, displayOrder = 0 } = req.body;
  const group = getOwnedGroup(req, req.params.groupId);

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
    [req.params.groupId, name, Number(priceDelta), isDefault ? 1 : 0, Number(displayOrder)]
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

router.delete("/modifier-groups/:groupId", (req, res) => {
  const groupId = Number(req.params.groupId);
  const group = getOwnedGroup(req, groupId);

  if (!group) {
    return res.status(404).json({ message: "Modifier group not found" });
  }

  withTransaction(() => {
    run("DELETE FROM product_modifier_options WHERE group_id = ?", [groupId]);
    run("DELETE FROM product_modifier_groups WHERE id = ?", [groupId]);
  });

  res.json({
    deleted: true,
    groupId,
    productId: toNumber(group.product_id),
    name: group.name,
  });
});

router.delete("/modifier-options/:optionId", (req, res) => {
  const optionId = Number(req.params.optionId);
  const option = getOwnedOption(req, optionId);

  if (!option) {
    return res.status(404).json({ message: "Modifier option not found" });
  }

  run("DELETE FROM product_modifier_options WHERE id = ?", [optionId]);

  res.json({
    deleted: true,
    optionId,
    groupId: toNumber(option.group_id),
    name: option.name,
  });
});

router.post("/shops/:shopId/generate-image", async (req, res, next) => {
  try {
    const shop = getOwnedShop(req, req.params.shopId);

    if (!shop) {
      return res.status(404).json({ message: "Shop not found" });
    }

    if (shop.image_url && hasGeneratedAsset(shop.image_url)) {
      return res.json({
        shop: buildShopSummary(shop),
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

    const updated = getOwnedShop(req, req.params.shopId);

    res.json({
      shop: buildShopSummary(updated),
      generatedAssetUrl: asset.publicUrl,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/products/:productId/generate-image", async (req, res, next) => {
  try {
    const product = getOwnedProduct(req, req.params.productId);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (product.image_url && hasGeneratedAsset(product.image_url)) {
      return res.json({
        product: buildProduct(product),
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

    const updated = getOwnedProduct(req, req.params.productId);

    res.json({
      product: buildProduct(updated),
      generatedAssetUrl: asset.publicUrl,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/shops/:shopId/generate-sample-menu-images", async (req, res, next) => {
  try {
    const shop = getOwnedShop(req, req.params.shopId);
    if (!shop) {
      return res.status(404).json({ message: "Shop not found" });
    }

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

router.get("/prompts", (req, res) => {
  const merchant = getAuthenticatedMerchant(req);
  if (!merchant) {
    return res.json({ shops: [], products: [] });
  }

  const shops = query(
    `SELECT id, name, image_prompt
     FROM shops
     WHERE merchant_id = ?
     ORDER BY id ASC`,
    [merchant.id]
  );
  const products = query(
    `SELECT products.id, products.shop_id, products.name, products.image_prompt
     FROM products
     JOIN shops ON shops.id = products.shop_id
     WHERE shops.merchant_id = ?
     ORDER BY products.id ASC
     LIMIT 50`,
    [merchant.id]
  );

  res.json({ shops, products });
});

module.exports = router;
