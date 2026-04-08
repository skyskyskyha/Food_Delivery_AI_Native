const {
  demoUsers,
  seedAccounts,
  shopDefinitions,
  SEED_VERSION,
  normalizeProductTags,
} = require("./seed-data");

function insertSeedData({ run, get, withTransaction }) {
  withTransaction(() => {
    const accountIdsByUsername = new Map();
    seedAccounts.forEach((account) => {
      const accountId = run(
        `INSERT INTO accounts (email, username, password_hash, role, status)
         VALUES (?, ?, ?, ?, ?)`,
        [
          account.email,
          account.username,
          account.passwordHash,
          account.role,
          account.status || "ACTIVE",
        ]
      ).lastInsertRowid;

      accountIdsByUsername.set(account.username, accountId);
    });

    const userIds = demoUsers.map((user, index) => {
      const seedAccount = seedAccounts.filter((account) => account.role === "customer")[index];
      return run(
        `INSERT INTO users (account_id, name, email, wallet_balance, avatar_url)
         VALUES (?, ?, ?, ?, ?)`,
        [
          accountIdsByUsername.get(seedAccount.username),
          user.name,
          user.email,
          user.walletBalance,
          user.avatarUrl,
        ]
      ).lastInsertRowid;
    });

    shopDefinitions.forEach((shopDef, index) => {
      const merchantAccount = seedAccounts.find(
        (account) => account.role === "merchant" && account.shopSlug === shopDef.slug
      );
      const merchantId = run(
        `INSERT INTO merchants (account_id, slug, name, description, support_phone)
         VALUES (?, ?, ?, ?, ?)`,
        [
          accountIdsByUsername.get(merchantAccount.username),
          shopDef.slug,
          shopDef.merchantName,
          shopDef.description,
          shopDef.supportPhone || "",
        ]
      ).lastInsertRowid;

      const shopId = run(
        `INSERT INTO shops (
           merchant_id, slug, name, category, description, delivery_fee, min_order,
           rating, reviews_count, eta_minutes, image_url, image_prompt
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          merchantId,
          shopDef.slug,
          shopDef.name,
          shopDef.category,
          shopDef.description,
          shopDef.deliveryFee,
          shopDef.minOrder,
          shopDef.rating,
          shopDef.reviewsCount,
          shopDef.etaMinutes,
          shopDef.imageUrl || "",
          shopDef.imagePrompt,
        ]
      ).lastInsertRowid;

      shopDef.products.forEach((product) => {
        const normalizedTags = normalizeProductTags(shopDef.slug, product);
        const productId = run(
          `INSERT INTO products (
             shop_id, slug, name, description, price, image_url, image_prompt, tags
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            shopId,
            product.slug,
            product.name,
            product.description,
            product.price,
            product.imageUrl,
            product.imagePrompt,
            JSON.stringify(normalizedTags),
          ]
        ).lastInsertRowid;

        (product.modifiers || []).forEach((group, groupIndex) => {
          const groupId = run(
            `INSERT INTO product_modifier_groups (
               product_id, name, selection_type, required, min_select, max_select, display_order, is_available
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              productId,
              group.name,
              group.selectionType || "single",
              group.required ? 1 : 0,
              Number(group.minSelect || 0),
              Number(group.maxSelect || 1),
              groupIndex,
              1,
            ]
          ).lastInsertRowid;

          (group.options || []).forEach((option, optionIndex) => {
            run(
              `INSERT INTO product_modifier_options (
                 group_id, name, price_delta, is_default, display_order, is_available
               ) VALUES (?, ?, ?, ?, ?, ?)`,
              [
                groupId,
                option.name,
                Number(option.priceDelta || 0),
                option.isDefault ? 1 : 0,
                optionIndex,
                option.isAvailable === false ? 0 : 1,
              ]
            );
          });
        });
      });

      if (index < 3) {
        run("INSERT INTO favorites (user_id, shop_id) VALUES (?, ?)", [userIds[0], shopId]);
      }
    });

    run(
      "INSERT INTO wallet_transactions (user_id, type, amount, note) VALUES (?, 'RECHARGE', ?, ?)",
      [userIds[0], 300, "Initial demo wallet balance"]
    );

    run("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('seed_version', ?)", [
      SEED_VERSION,
    ]);
  });

  return get("SELECT value FROM app_meta WHERE key = 'seed_version'");
}

module.exports = {
  insertSeedData,
};
