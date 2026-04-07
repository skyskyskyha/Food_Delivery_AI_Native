const fs = require("fs");
const path = require("path");
const OpenAI = require("openai");
const { slugify } = require("../db/seed-data");

const GENERATED_ROOT = path.join(__dirname, "../../../web/public/generated");

function ensureDirectory(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function isConfigured() {
  return Boolean(process.env.OPENAI_API_KEY);
}

function resolvePublicAsset(publicUrl) {
  if (!publicUrl || !publicUrl.startsWith("/generated/")) {
    return null;
  }

  const relativePath = publicUrl.replace(/^\/generated\//, "");
  return path.join(GENERATED_ROOT, relativePath);
}

function hasGeneratedAsset(publicUrl) {
  const absolutePath = resolvePublicAsset(publicUrl);
  return Boolean(absolutePath && fs.existsSync(absolutePath));
}

function findExistingGeneratedAsset(folder, fileStem) {
  const safeStem = slugify(fileStem || "");
  if (!safeStem) {
    return null;
  }

  const dirPath = path.join(GENERATED_ROOT, folder);
  if (!fs.existsSync(dirPath)) {
    return null;
  }

  const match = fs
    .readdirSync(dirPath)
    .find((fileName) => fileName.startsWith(`${safeStem}-`) && fileName.endsWith(".png"));

  if (!match) {
    return null;
  }

  return {
    absolutePath: path.join(dirPath, match),
    publicUrl: `/generated/${folder}/${match}`,
  };
}

function getClient() {
  if (!isConfigured()) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
}

async function generateImageAsset({
  prompt,
  fileStem,
  folder,
  size = "1024x1024",
  quality = "medium",
}) {
  const client = getClient();
  const outputDir = path.join(GENERATED_ROOT, folder);
  ensureDirectory(outputDir);

  const result = await client.images.generate({
    model: "gpt-image-1.5",
    prompt,
    size,
    quality,
  });

  const base64 = result.data?.[0]?.b64_json;
  if (!base64) {
    throw new Error("Image API did not return image data");
  }

  const safeStem = slugify(fileStem || `image-${Date.now()}`) || `image-${Date.now()}`;
  const filename = `${safeStem}-${Date.now()}.png`;
  const absolutePath = path.join(outputDir, filename);
  fs.writeFileSync(absolutePath, Buffer.from(base64, "base64"));

  return {
    absolutePath,
    publicUrl: `/generated/${folder}/${filename}`,
  };
}

module.exports = {
  findExistingGeneratedAsset,
  generateImageAsset,
  hasGeneratedAsset,
  isConfigured,
};
