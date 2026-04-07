require("dotenv").config({ path: require("path").join(__dirname, "../../../../.env") });

const { initDb, query, run } = require("../db");
const {
  findExistingGeneratedAsset,
  generateImageAsset,
  hasGeneratedAsset,
  isConfigured,
} = require("../services/imageService");

async function generateMissingShopImages() {
  const shops = query(
    `SELECT id, slug, name, category, image_prompt, image_url
     FROM shops
     ORDER BY id ASC`
  );

  let generated = 0;
  let skipped = 0;

  for (const shop of shops) {
    if (shop.image_url && hasGeneratedAsset(shop.image_url)) {
      skipped += 1;
      console.log(`Skip shop ${shop.id}: ${shop.name}`);
      continue;
    }

    const existingAsset = findExistingGeneratedAsset("shops", shop.slug || shop.name);
    if (existingAsset) {
      run("UPDATE shops SET image_url = ? WHERE id = ?", [existingAsset.publicUrl, shop.id]);
      skipped += 1;
      console.log(`Reuse shop ${shop.id}: ${shop.name} -> ${existingAsset.publicUrl}`);
      continue;
    }

    const asset = await generateImageAsset({
      prompt:
        shop.image_prompt ||
        `hero cover image for ${shop.name}, ${shop.category} restaurant, realistic storefront`,
      fileStem: shop.slug || shop.name,
      folder: "shops",
      size: "1536x1024",
      quality: "medium",
    });

    run("UPDATE shops SET image_url = ? WHERE id = ?", [asset.publicUrl, shop.id]);
    generated += 1;
    console.log(`Generated shop ${shop.id}: ${shop.name} -> ${asset.publicUrl}`);
  }

  return { generated, skipped };
}

async function generateMissingProductImages() {
  const products = query(
    `SELECT id, slug, name, description, image_prompt, image_url
     FROM products
     ORDER BY id ASC`
  );

  let generated = 0;
  let skipped = 0;

  for (const product of products) {
    if (product.image_url && hasGeneratedAsset(product.image_url)) {
      skipped += 1;
      console.log(`Skip product ${product.id}: ${product.name}`);
      continue;
    }

    const existingAsset = findExistingGeneratedAsset("products", product.slug || product.name);
    if (existingAsset) {
      run("UPDATE products SET image_url = ? WHERE id = ?", [existingAsset.publicUrl, product.id]);
      skipped += 1;
      console.log(`Reuse product ${product.id}: ${product.name} -> ${existingAsset.publicUrl}`);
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
    generated += 1;
    console.log(`Generated product ${product.id}: ${product.name} -> ${asset.publicUrl}`);
  }

  return { generated, skipped };
}

async function main() {
  if (!isConfigured()) {
    throw new Error("OPENAI_API_KEY is not configured in .env");
  }

  await initDb();

  console.log("Starting bulk image generation...");

  const shopResult = await generateMissingShopImages();
  const productResult = await generateMissingProductImages();

  console.log("Done.");
  console.log(
    JSON.stringify(
      {
        shops: shopResult,
        products: productResult,
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
