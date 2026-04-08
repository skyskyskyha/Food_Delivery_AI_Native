const crypto = require("crypto");

const SEED_VERSION = "v7-local-image-only";

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function createProduct(name, price, description, prompt, tags = [], modifiers = []) {
  return {
    slug: slugify(name),
    name,
    price,
    description,
    imagePrompt: prompt,
    imageUrl: "",
    tags,
    modifiers,
  };
}

function buildMenu(baseItems, extraItems) {
  return [...baseItems, ...extraItems];
}

function includesAny(text, keywords) {
  return keywords.some((keyword) => text.includes(keyword));
}

function inferTagForProduct(shopSlug, product) {
  const haystack = `${product.name} ${product.description} ${product.imagePrompt}`.toLowerCase();

  switch (shopSlug) {
    case "kfc-crispy-hub":
      if (includesAny(haystack, ["combo", "family", "breakfast", "rice bowl"])) return "套餐";
      if (includesAny(haystack, ["cola", "tea", "sundae", "tart", "corn", "fries", "potatoes"])) return "小食饮品";
      return "汉堡炸鸡";
    case "spicy-crab-pot":
      if (includesAny(haystack, ["combo", "feast"])) return "套餐";
      if (includesAny(haystack, ["side", "ingredient", "plate", "juice", "cola", "wings", "appetizer"])) return "加菜小食";
      return "锅物主菜";
    case "grain-pancake-lab":
      if (includesAny(haystack, ["combo", "family", "set"])) return "套餐";
      if (includesAny(haystack, ["soy milk", "porridge", "tea egg", "youtiao", "drink"])) return "饮品小吃";
      return "煎饼卷饼";
    case "bubble-tea-corner":
      if (includesAny(haystack, ["combo", "share", "two bubble tea"])) return "套餐";
      if (includesAny(haystack, ["dessert", "cake", "tiramisu", "mochi", "cheesecake", "box"])) return "甜品";
      return "奶茶饮品";
    case "malatang-street":
      if (includesAny(haystack, ["combo", "night snack"])) return "套餐";
      if (includesAny(haystack, ["ingredient", "side", "plum", "dessert", "jelly"])) return "加菜小食";
      return "麻辣烫";
    case "sushi-yoko":
      if (includesAny(haystack, ["platter", "family"])) return "套餐";
      if (includesAny(haystack, ["dessert", "salad", "drink", "soda", "pudding", "side dish", "appetizer"])) return "小食甜品";
      return "寿司主食";
    case "korean-fried-chicken":
      if (includesAny(haystack, ["combo", "feast"])) return "套餐";
      if (includesAny(haystack, ["drink", "wine", "fries", "snack", "salad", "corn dog"])) return "小食饮品";
      return "韩式主食";
    case "burger-garage":
      if (includesAny(haystack, ["combo", "family", "kids"])) return "套餐";
      if (includesAny(haystack, ["milkshake", "cola", "soda", "rings", "fries", "tenders"])) return "小食饮品";
      return "汉堡主食";
    case "healthy-bowl-club":
      if (includesAny(haystack, ["combo", "catering", "office"])) return "套餐";
      if (includesAny(haystack, ["juice", "coffee", "shake", "smoothie", "dessert", "snack", "bar"])) return "饮品轻食";
      return "能量碗沙拉";
    default:
      if (includesAny(haystack, ["combo", "set", "family", "share"])) return "套餐";
      if (includesAny(haystack, ["drink", "tea", "coffee", "dessert", "cake", "juice"])) return "饮品甜品";
      return "招牌主食";
  }
}

function normalizeProductTags(shopSlug, product) {
  const explicitTag = Array.isArray(product.tags)
    ? product.tags.find(Boolean)
    : product.tags || product.tag;

  return explicitTag ? [explicitTag] : [inferTagForProduct(shopSlug, product)];
}

const shopDefinitions = [
  {
    slug: "kfc-crispy-hub",
    merchantName: "KFC 脆香站",
    name: "KFC 脆香站",
    category: "炸鸡汉堡",
    description: "参考美式快餐逻辑，主打炸鸡、汉堡、卷饼和多人分享桶。",
    deliveryFee: 6,
    minOrder: 20,
    rating: 4.7,
    reviewsCount: 3214,
    etaMinutes: 26,
    supportPhone: "400-800-1001",
    imagePrompt:
      "hero photo of a modern fried chicken fast food storefront, bright red accents, clean signage, appetizing crispy chicken posters, realistic food delivery app cover image",
    products: buildMenu(
      [
        createProduct(
          "香辣鸡腿堡",
          19.9,
          "经典辣味鸡腿堡，生菜和沙拉酱平衡口感。",
          "crispy spicy chicken burger on a tray, realistic fast food product photo",
          [],
          [
            {
              name: "套餐选择",
              selectionType: "single",
              required: true,
              minSelect: 1,
              maxSelect: 1,
              options: [
                { name: "单点", priceDelta: 0, isDefault: true },
                { name: "配薯条和可乐", priceDelta: 8 },
                { name: "配鸡米花和可乐", priceDelta: 11 },
              ],
            },
            {
              name: "加料",
              selectionType: "multiple",
              required: false,
              minSelect: 0,
              maxSelect: 3,
              options: [
                { name: "加芝士", priceDelta: 2 },
                { name: "加培根", priceDelta: 3 },
                { name: "加生菜", priceDelta: 1 },
              ],
            },
          ]
        ),
        createProduct("新奥尔良烤鸡腿堡", 20.9, "微甜微辣，口感更偏烤香。", "grilled chicken burger with glossy bun, realistic takeout food photo"),
        createProduct("原味鸡 2 块", 18.0, "外皮酥脆，肉汁饱满。", "two pieces of fried chicken in a paper bucket, realistic food photo"),
        createProduct("香辣鸡翅 4 只", 16.5, "热辣脆香，适合加餐。", "spicy fried chicken wings close-up, realistic food delivery photo"),
        createProduct("吮指鸡块 10 块", 15.0, "一口一个，适合分享。", "crispy chicken nuggets in box, realistic fast food photography"),
        createProduct("老北京鸡肉卷", 17.5, "酱香风味，饼皮柔软。", "chicken wrap cut open, realistic meal ad"),
        createProduct("劲脆鸡腿饭", 25.0, "炸鸡搭配米饭和时蔬。", "fried chicken rice bowl with vegetables, realistic food shot"),
        createProduct("薯条（大）", 12.0, "粗切薯条，外脆里绵。", "large french fries in branded box, realistic food photo"),
        createProduct("土豆泥", 8.0, "奶香浓郁，口感绵密。", "creamy mashed potatoes in takeout cup, realistic food photo"),
        createProduct("黄金鸡米花", 14.0, "酥脆小食，聚会必备。", "popcorn chicken in cup, realistic fast food product"),
      ],
      [
        createProduct("奥尔良烤翅 4 只", 15.5, "甜辣平衡，适合配饮料。", "grilled new orleans chicken wings, realistic food photo"),
        createProduct("双层芝士牛堡", 24.0, "双层牛肉搭配浓郁芝士。", "double cheeseburger close-up, realistic takeout menu photo"),
        createProduct("藤椒鸡排堡", 21.0, "轻麻微辣，层次丰富。", "pepper chicken burger with green garnish, realistic ad photo"),
        createProduct("鸡肉帕尼尼", 22.5, "烤纹面包，肉香更足。", "pressed panini sandwich with chicken, realistic food photography"),
        createProduct("香甜玉米杯", 9.5, "热玉米粒，口感清甜。", "sweet corn cup product shot, realistic food"),
        createProduct("柠檬红茶", 9.0, "清爽解腻。", "iced lemon black tea in clear cup, realistic drink photo"),
        createProduct("百事可乐", 7.0, "标准冰饮。", "cola drink cup with ice, realistic food photo"),
        createProduct("香草圣代", 10.0, "绵密奶香甜品。", "vanilla sundae dessert cup, realistic dessert shot"),
        createProduct("葡式蛋挞 2 个", 13.0, "热烤出炉，层次酥脆。", "two portuguese egg tarts, realistic bakery product"),
        createProduct("全家分享桶", 79.0, "炸鸡、鸡块、薯条和饮料组合。", "family fried chicken bucket combo on table, realistic food spread"),
        createProduct("双人欢聚套餐", 58.0, "适合双人点餐的高性价比套餐。", "two person fast food combo meal, realistic restaurant photography"),
        createProduct("早餐鸡蛋堡", 14.0, "早餐档经典选择。", "breakfast egg sandwich, realistic cafe food photo"),
      ]
    ),
  },
  {
    slug: "spicy-crab-pot",
    merchantName: "蟹满堂肉蟹煲",
    name: "蟹满堂肉蟹煲",
    category: "肉蟹煲",
    description: "锅气和酱香为主，搭配鸡爪、虾、年糕和锅底小料。",
    deliveryFee: 7,
    minOrder: 38,
    rating: 4.8,
    reviewsCount: 2148,
    etaMinutes: 38,
    supportPhone: "400-800-1002",
    imagePrompt:
      "dramatic seafood clay pot restaurant cover, steaming crab pot, warm golden restaurant lighting, realistic delivery app hero image",
    products: buildMenu(
      [
        createProduct("招牌肉蟹煲", 128.0, "肉蟹、鸡爪、土豆、年糕一锅满足。", "steaming crab pot with chicken feet and vegetables, realistic chinese food photo"),
        createProduct("明虾鸡爪煲", 118.0, "鲜虾和软糯鸡爪的经典组合。", "shrimp and chicken feet clay pot, realistic chinese restaurant photo"),
        createProduct("肥肠鸡煲", 99.0, "酱香浓郁，下饭必备。", "spicy chicken and intestines clay pot, realistic food shot"),
        createProduct("牛蛙煲", 108.0, "牛蛙鲜嫩，锅底浓郁。", "spicy bullfrog clay pot, realistic chinese cuisine photo"),
        createProduct("香辣排骨煲", 88.0, "酥香排骨搭配蔬菜。", "spicy ribs pot with potatoes, realistic food photo"),
        createProduct("麻辣鸡爪煲", 72.0, "软糯脱骨，胶质满满。", "spicy chicken feet pot, realistic close-up"),
        createProduct("金针菇", 12.0, "经典加菜。", "fresh enoki mushrooms plate, realistic ingredient photo"),
        createProduct("手工年糕", 12.0, "煮透后糯香十足。", "rice cakes side dish, realistic food photo"),
        createProduct("土豆片", 10.0, "吸满锅汁更好吃。", "sliced potatoes side dish, realistic ingredient plate"),
        createProduct("豆腐泡", 11.0, "口感柔软，吸汁一流。", "tofu puffs in bowl, realistic food photo"),
      ],
      [
        createProduct("鲜虾拼盘", 26.0, "适合额外加海鲜。", "fresh shrimp side plate, realistic seafood ingredient photo"),
        createProduct("宽粉", 10.0, "适合久煮更入味。", "wide glass noodles on plate, realistic food ingredient photo"),
        createProduct("娃娃菜", 10.0, "清甜解腻。", "baby napa cabbage plate, realistic ingredient photo"),
        createProduct("木耳", 9.0, "脆嫩爽口。", "black fungus side plate, realistic chinese ingredient photo"),
        createProduct("鹌鹑蛋", 12.0, "绵密小料。", "quail eggs side dish, realistic food photo"),
        createProduct("东北拉皮", 11.0, "顺滑有嚼劲。", "broad noodles side dish, realistic food shot"),
        createProduct("酸梅汤", 12.0, "甜酸平衡，解腻搭配。", "plum juice in glass, realistic chinese drink photo"),
        createProduct("冰镇可乐", 7.0, "标准冰饮。", "ice cola can with condensation, realistic beverage photo"),
        createProduct("双人经典煲套餐", 158.0, "肉蟹煲加两份主食和饮料。", "two person crab pot combo table spread, realistic dining photo"),
        createProduct("四人豪华煲套餐", 268.0, "适合聚会，配菜丰富。", "large family seafood clay pot feast, realistic restaurant photo"),
        createProduct("蒜香鸡翅", 28.0, "外焦里嫩的小吃。", "garlic chicken wings platter, realistic chinese appetizer photo"),
        createProduct("麻辣藕片", 15.0, "爽脆开胃。", "spicy lotus root appetizer, realistic food photography"),
      ]
    ),
  },
  {
    slug: "grain-pancake-lab",
    merchantName: "谷物杂粮煎饼铺",
    name: "谷物杂粮煎饼铺",
    category: "煎饼早餐",
    description: "从传统煎饼到加料卷饼，适合早餐和轻午餐。",
    deliveryFee: 4,
    minOrder: 12,
    rating: 4.6,
    reviewsCount: 1726,
    etaMinutes: 18,
    supportPhone: "400-800-1003",
    imagePrompt:
      "street food pancake stall hero image, chinese grain pancake on hot griddle, warm morning market atmosphere, realistic food app cover",
    products: buildMenu(
      [
        createProduct(
          "经典杂粮煎饼",
          9.9,
          "薄脆、鸡蛋、酱料和平衡葱香。",
          "classic chinese jianbing folded on paper wrap, realistic street food photo",
          [],
          [
            {
              name: "辣度",
              selectionType: "single",
              required: true,
              minSelect: 1,
              maxSelect: 1,
              options: [
                { name: "不辣", priceDelta: 0, isDefault: true },
                { name: "微辣", priceDelta: 0 },
                { name: "中辣", priceDelta: 0 },
              ],
            },
            {
              name: "加料",
              selectionType: "multiple",
              required: false,
              minSelect: 0,
              maxSelect: 4,
              options: [
                { name: "加蛋", priceDelta: 2 },
                { name: "加火腿", priceDelta: 3 },
                { name: "加鸡柳", priceDelta: 4 },
                { name: "加薄脆", priceDelta: 1 },
              ],
            },
          ]
        ),
        createProduct("火腿鸡蛋煎饼", 12.9, "火腿增加咸香层次。", "jianbing with ham and egg, realistic breakfast photo"),
        createProduct("培根生菜煎饼", 14.0, "更偏西式口感。", "bacon lettuce chinese pancake wrap, realistic food shot"),
        createProduct("香肠双蛋煎饼", 15.5, "双蛋更满足。", "jianbing with sausage and double egg, realistic breakfast photo"),
        createProduct("鸡柳豪华煎饼", 16.9, "鸡柳、薄脆和生菜加量。", "crispy chicken strip jianbing, realistic food image"),
        createProduct("里脊肉松煎饼", 17.5, "肉松和里脊双重口感。", "pork floss and tenderloin jianbing, realistic street food photo"),
        createProduct("土豆丝卷饼", 13.0, "家常风味，清爽耐吃。", "shredded potato wrap, realistic chinese breakfast photo"),
        createProduct("鸡蛋灌饼", 10.5, "外层酥脆，内里柔软。", "egg stuffed flatbread, realistic breakfast food"),
        createProduct("手抓饼", 9.5, "酥层明显，适合加料。", "scallion hand grab pancake, realistic breakfast photo"),
        createProduct("豆浆", 5.0, "现磨豆香。", "fresh soy milk in cup, realistic breakfast drink"),
      ],
      [
        createProduct("黑椒牛柳煎饼", 18.0, "黑椒牛柳咸香浓郁。", "beef strip jianbing wrap, realistic food photo"),
        createProduct("金枪鱼沙拉煎饼", 17.0, "轻食路线选择。", "tuna salad chinese pancake wrap, realistic cafe food photo"),
        createProduct("双薄脆煎饼", 12.0, "酥脆翻倍。", "extra crispy jianbing, realistic street food"),
        createProduct("辣条煎饼", 11.5, "重口味快乐组合。", "spicy snack strip jianbing, realistic snack photo"),
        createProduct("泡菜鸡排卷", 16.0, "韩式风味。", "kimchi chicken wrap, realistic street food shot"),
        createProduct("芝士鸡蛋饼", 14.0, "融化芝士更浓郁。", "cheese egg pancake, realistic breakfast food"),
        createProduct("紫米豆浆", 6.5, "谷物香气更足。", "purple rice soy milk, realistic drink photo"),
        createProduct("南瓜小米粥", 6.0, "温热顺口。", "pumpkin millet porridge, realistic breakfast shot"),
        createProduct("油条", 4.0, "现炸蓬松。", "crispy youtiao on tray, realistic chinese breakfast photo"),
        createProduct("茶叶蛋 2 个", 4.5, "早餐标配。", "two tea eggs close-up, realistic food photo"),
        createProduct("早餐双人套餐", 26.0, "两份主食加两杯热饮。", "two person chinese breakfast set, realistic food spread"),
        createProduct("全家早餐拼盘", 49.0, "煎饼、灌饼、小食和饮品组合。", "family breakfast spread with jianbing and drinks, realistic table photo"),
      ]
    ),
  },
  {
    slug: "bubble-tea-corner",
    merchantName: "云朵奶茶研究所",
    name: "云朵奶茶研究所",
    category: "奶茶甜品",
    description: "奶茶、果茶、芝士奶盖和甜品杯组合，适合下午茶。",
    deliveryFee: 3,
    minOrder: 15,
    rating: 4.8,
    reviewsCount: 4281,
    etaMinutes: 17,
    supportPhone: "400-800-1004",
    imagePrompt:
      "modern bubble tea cafe storefront, pastel orange and cream palette, stylish takeaway drinks display, realistic delivery app cover image",
    products: buildMenu(
      [
        createProduct(
          "黑糖波波奶茶",
          18.0,
          "黑糖挂壁和弹牙珍珠。",
          "brown sugar bubble milk tea in clear cup, realistic drink photography",
          [],
          [
            {
              name: "温度",
              selectionType: "single",
              required: true,
              minSelect: 1,
              maxSelect: 1,
              options: [
                { name: "热", priceDelta: 0 },
                { name: "常温", priceDelta: 0 },
                { name: "少冰", priceDelta: 0, isDefault: true },
                { name: "正常冰", priceDelta: 0 },
                { name: "去冰", priceDelta: 0 },
              ],
            },
            {
              name: "甜度",
              selectionType: "single",
              required: true,
              minSelect: 1,
              maxSelect: 1,
              options: [
                { name: "无糖", priceDelta: 0 },
                { name: "三分糖", priceDelta: 0 },
                { name: "五分糖", priceDelta: 0, isDefault: true },
                { name: "全糖", priceDelta: 0 },
              ],
            },
            {
              name: "加料",
              selectionType: "multiple",
              required: false,
              minSelect: 0,
              maxSelect: 4,
              options: [
                { name: "珍珠", priceDelta: 1, isDefault: true },
                { name: "椰果", priceDelta: 1 },
                { name: "奶盖", priceDelta: 3 },
                { name: "芋圆", priceDelta: 2 },
              ],
            },
          ]
        ),
        createProduct(
          "招牌珍珠奶茶",
          16.0,
          "经典奶香搭配珍珠。",
          "classic pearl milk tea, realistic cafe drink photo",
          [],
          [
            {
              name: "温度",
              selectionType: "single",
              required: true,
              minSelect: 1,
              maxSelect: 1,
              options: [
                { name: "热", priceDelta: 0 },
                { name: "少冰", priceDelta: 0, isDefault: true },
                { name: "正常冰", priceDelta: 0 },
              ],
            },
            {
              name: "甜度",
              selectionType: "single",
              required: true,
              minSelect: 1,
              maxSelect: 1,
              options: [
                { name: "三分糖", priceDelta: 0 },
                { name: "五分糖", priceDelta: 0, isDefault: true },
                { name: "七分糖", priceDelta: 0 },
              ],
            },
          ]
        ),
        createProduct("茉莉奶绿", 15.0, "花香清新。", "jasmine milk green tea drink, realistic beverage photo"),
        createProduct("芋泥波波奶茶", 19.0, "绵密芋泥加珍珠。", "taro milk tea with purple yam cream, realistic dessert drink"),
        createProduct("杨枝甘露", 20.0, "芒果、西柚和椰奶结合。", "mango pomelo sago dessert drink, realistic photo"),
        createProduct("满杯百香果", 17.0, "果香浓郁，酸甜醒神。", "passion fruit tea with fruit pulp, realistic beverage shot"),
        createProduct("芝士葡萄", 19.5, "清甜葡萄配咸香奶盖。", "grape cheese foam tea, realistic drink photo"),
        createProduct("多肉桃桃", 18.5, "桃香柔和，果肉丰富。", "peach fruit tea with jelly, realistic beverage photo"),
        createProduct("海盐奶盖红茶", 16.5, "咸甜层次明显。", "sea salt cheese tea in cup, realistic cafe photo"),
        createProduct("手打柠檬茶", 14.0, "清爽解腻。", "handmade lemon tea with ice, realistic drink photography"),
      ],
      [
        createProduct("抹茶鲜奶", 18.0, "茶香干净，奶感柔和。", "matcha milk drink in clear cup, realistic photo"),
        createProduct("生椰拿铁", 19.0, "椰香和咖啡融合。", "coconut latte iced drink, realistic cafe beverage photo"),
        createProduct("草莓酸奶昔", 21.0, "莓果酸甜，口感顺滑。", "strawberry yogurt smoothie, realistic drink photo"),
        createProduct("奥利奥奶昔", 20.0, "甜品感更强。", "oreo milkshake with cookie crumbs, realistic dessert drink"),
        createProduct("芒果冰沙", 18.0, "夏日清凉选择。", "mango smoothie in clear cup, realistic beverage photo"),
        createProduct("奶冻红豆奶茶", 17.5, "奶冻和红豆更有层次。", "red bean milk tea with pudding, realistic photo"),
        createProduct("布丁奶茶", 17.0, "香甜顺滑。", "milk tea with pudding topping, realistic cafe photo"),
        createProduct("芝士蛋糕杯", 15.0, "下午茶热门小甜品。", "cheesecake dessert cup, realistic dessert product shot"),
        createProduct("提拉米苏盒子", 18.0, "浓郁咖啡香。", "tiramisu box dessert, realistic pastry photo"),
        createProduct("爆浆麻薯盒", 14.0, "软糯拉丝。", "mochi dessert box, realistic bakery photo"),
        createProduct("双杯下午茶套餐", 34.0, "两杯招牌饮品任选。", "two bubble tea drinks styled together, realistic cafe ad photo"),
        createProduct("甜品饮品分享套装", 56.0, "适合办公室分享。", "assorted bubble tea and desserts table spread, realistic photo"),
      ]
    ),
  },
  {
    slug: "steak-house-prime",
    merchantName: "炙火牛排馆",
    name: "炙火牛排馆",
    category: "牛排西餐",
    description: "西式主餐、意面和配菜更完整，走偏正式的外卖西餐路线。",
    deliveryFee: 8,
    minOrder: 45,
    rating: 4.7,
    reviewsCount: 1835,
    etaMinutes: 34,
    supportPhone: "400-800-1005",
    imagePrompt:
      "elegant steakhouse storefront for delivery app cover, warm wood interior, premium grilled steak hero, realistic restaurant photo",
    products: buildMenu(
      [
        createProduct(
          "西冷牛排",
          88.0,
          "七分熟推荐，搭配黑椒汁。",
          "sirloin steak plated with grill marks, realistic restaurant photo",
          [],
          [
            {
              name: "熟度",
              selectionType: "single",
              required: true,
              minSelect: 1,
              maxSelect: 1,
              options: [
                { name: "三分熟", priceDelta: 0 },
                { name: "五分熟", priceDelta: 0 },
                { name: "七分熟", priceDelta: 0, isDefault: true },
                { name: "全熟", priceDelta: 0 },
              ],
            },
            {
              name: "酱汁",
              selectionType: "single",
              required: true,
              minSelect: 1,
              maxSelect: 1,
              options: [
                { name: "黑椒汁", priceDelta: 0, isDefault: true },
                { name: "蘑菇汁", priceDelta: 0 },
                { name: "海盐", priceDelta: 0 },
              ],
            },
            {
              name: "配菜升级",
              selectionType: "multiple",
              required: false,
              minSelect: 0,
              maxSelect: 2,
              options: [
                { name: "加薯角", priceDelta: 6 },
                { name: "加凯撒沙拉", priceDelta: 8 },
              ],
            },
          ]
        ),
        createProduct("菲力牛排", 108.0, "更嫩口，适合清淡口味。", "filet mignon plated elegantly, realistic steakhouse food photo"),
        createProduct("肉眼牛排", 128.0, "脂香更明显。", "ribeye steak with rosemary and butter, realistic food photography"),
        createProduct("战斧猪排", 78.0, "厚切猪排，焦香十足。", "tomahawk pork chop plated, realistic restaurant food"),
        createProduct("香煎三文鱼", 76.0, "外焦里嫩，适合轻负担。", "pan seared salmon with vegetables, realistic western dinner photo"),
        createProduct("奶油蘑菇意面", 45.0, "奶香浓郁，蘑菇丰富。", "creamy mushroom pasta in bowl, realistic restaurant photo"),
        createProduct("肉酱意面", 42.0, "经典番茄肉酱。", "bolognese spaghetti plated, realistic pasta photo"),
        createProduct("鸡排意面", 48.0, "鸡排和意面双主食组合。", "chicken cutlet pasta dish, realistic western food"),
        createProduct("凯撒沙拉", 26.0, "清爽解腻。", "caesar salad in bowl, realistic restaurant side dish"),
        createProduct("奶油玉米浓汤", 18.0, "热汤温润。", "creamy corn chowder in soup bowl, realistic food photo"),
      ],
      [
        createProduct("香蒜面包", 12.0, "热烤出炉。", "garlic bread slices on plate, realistic appetizer photo"),
        createProduct("薯角拼盘", 18.0, "外脆里软。", "potato wedges appetizer, realistic western snack photo"),
        createProduct("芝士焗土豆", 22.0, "奶香拉丝。", "cheesy baked potato side dish, realistic food photo"),
        createProduct("黑椒鸡排", 46.0, "性价比更高的主餐。", "black pepper chicken steak plate, realistic meal photo"),
        createProduct("香草鸡胸沙拉", 32.0, "高蛋白轻食。", "herb chicken salad, realistic healthy meal photo"),
        createProduct("松露薯条", 24.0, "更高级的小食选择。", "truffle fries in basket, realistic gourmet photo"),
        createProduct("草莓气泡饮", 16.0, "酸甜清爽。", "strawberry sparkling drink, realistic cafe photo"),
        createProduct("冰美式", 14.0, "西餐搭配咖啡。", "iced americano in clear cup, realistic beverage photo"),
        createProduct("提拉米苏", 20.0, "经典甜点。", "tiramisu plated elegantly, realistic dessert photo"),
        createProduct("双人牛排套餐", 188.0, "两份主餐加配菜和饮品。", "two person steak dinner set, realistic restaurant table photo"),
        createProduct("家庭西餐分享套餐", 298.0, "适合家庭聚餐。", "family western dinner feast with steak and pasta, realistic photo"),
        createProduct("儿童鸡排餐", 32.0, "适合亲子点单。", "kids chicken steak meal, realistic plated food"),
      ]
    ),
  },
  {
    slug: "malatang-street",
    merchantName: "热辣麻辣烫铺",
    name: "热辣麻辣烫铺",
    category: "麻辣烫",
    description: "汤底和配菜自由组合，外卖人气高、覆盖全天时段。",
    deliveryFee: 5,
    minOrder: 22,
    rating: 4.5,
    reviewsCount: 2619,
    etaMinutes: 24,
    supportPhone: "400-800-1006",
    imagePrompt:
      "busy chinese malatang restaurant cover image, steaming spicy soup bowls, vibrant red atmosphere, realistic delivery app hero",
    products: buildMenu(
      [
        createProduct("骨汤麻辣烫", 24.0, "浓汤底，口感更温和。", "malatang soup bowl with mixed ingredients, realistic chinese food photo"),
        createProduct("番茄麻辣烫", 25.0, "酸甜汤底更开胃。", "tomato malatang bowl, realistic food photography"),
        createProduct("麻辣牛肉锅", 32.0, "牛肉和丸类搭配均衡。", "spicy beef malatang bowl, realistic chinese takeout photo"),
        createProduct("肥牛麻辣烫", 31.0, "肥牛卷口感更满足。", "spicy fatty beef soup bowl, realistic food shot"),
        createProduct("海鲜麻辣烫", 35.0, "鲜虾、鱼豆腐和蟹棒组合。", "seafood malatang bowl, realistic soup photo"),
        createProduct("菌菇麻辣烫", 28.0, "蘑菇风味鲜明。", "mushroom malatang bowl, realistic healthy soup photo"),
        createProduct("宽粉", 5.0, "热门主食。", "wide noodles ingredient plate, realistic food ingredient photo"),
        createProduct("娃娃菜", 4.5, "经典蔬菜。", "baby cabbage side dish, realistic ingredient"),
        createProduct("肥牛卷", 9.0, "加肉首选。", "thin sliced beef rolls on plate, realistic ingredient photo"),
        createProduct("鱼豆腐", 6.0, "口感细腻。", "fish tofu side plate, realistic ingredient photo"),
      ],
      [
        createProduct("蟹柳", 5.0, "火锅小料常客。", "crab stick ingredient plate, realistic food photo"),
        createProduct("鹌鹑蛋", 5.0, "丰富层次。", "quail egg ingredient dish, realistic side photo"),
        createProduct("魔芋丝", 4.0, "轻卡感更强。", "konjac noodles side dish, realistic ingredient photo"),
        createProduct("土豆片", 4.5, "久煮更香。", "potato slices ingredient plate, realistic food"),
        createProduct("午餐肉", 6.5, "咸香加菜。", "luncheon meat slices ingredient plate, realistic photo"),
        createProduct("毛肚", 8.0, "脆爽有嚼劲。", "tripe ingredient plate, realistic chinese hotpot photo"),
        createProduct("鸭血", 6.0, "顺滑入味。", "duck blood cubes ingredient plate, realistic food photo"),
        createProduct("豆皮", 4.0, "吸汁神器。", "tofu skin ingredient, realistic food photo"),
        createProduct("冰粉", 8.0, "辣后解腻。", "ice jelly dessert bowl, realistic dessert photo"),
        createProduct("酸梅汤", 7.0, "搭配麻辣汤底很合适。", "plum drink cup, realistic beverage photo"),
        createProduct("双人麻辣烫套餐", 56.0, "两份锅底加饮品。", "two bowls of malatang combo meal, realistic restaurant photo"),
        createProduct("夜宵加料包", 18.0, "精选热门配菜组合。", "night snack ingredient combo for malatang, realistic food shot"),
      ]
    ),
  },
  {
    slug: "sushi-yoko",
    merchantName: "横町寿司屋",
    name: "横町寿司屋",
    category: "日料寿司",
    description: "寿司、丼饭、拉面和炸物全覆盖，适合多样化点单。",
    deliveryFee: 6,
    minOrder: 28,
    rating: 4.7,
    reviewsCount: 1998,
    etaMinutes: 29,
    supportPhone: "400-800-1007",
    imagePrompt:
      "japanese sushi restaurant storefront, lanterns and clean wood facade, sushi platter hero image, realistic delivery app cover",
    products: buildMenu(
      [
        createProduct("三文鱼寿司 6 贯", 32.0, "鱼生鲜甜，米饭温润。", "salmon sushi set on black plate, realistic japanese food photo"),
        createProduct("炙烧三文鱼寿司 6 贯", 36.0, "炙烧香气更明显。", "aburi salmon sushi set, realistic sushi photography"),
        createProduct("加州卷 8 切", 29.0, "牛油果和蟹柳组合。", "california roll sushi, realistic japanese food"),
        createProduct("鳗鱼手卷", 18.0, "甜咸酱汁风味浓。", "eel hand roll close-up, realistic sushi photo"),
        createProduct("炸虾手卷", 16.0, "酥脆口感更强。", "tempura shrimp hand roll, realistic food photo"),
        createProduct("牛肉饭", 34.0, "日式酱汁配洋葱。", "gyudon beef rice bowl, realistic japanese rice bowl"),
        createProduct("照烧鸡排饭", 30.0, "甜口照烧酱，老少皆宜。", "teriyaki chicken rice bowl, realistic japanese meal photo"),
        createProduct("豚骨拉面", 36.0, "浓郁汤底，面条劲道。", "tonkotsu ramen bowl, realistic japanese ramen photography"),
        createProduct("味增拉面", 34.0, "汤底更温和。", "miso ramen bowl, realistic japanese food shot"),
        createProduct("章鱼小丸子", 18.0, "酱香十足。", "takoyaki on tray, realistic japanese snack photo"),
      ],
      [
        createProduct("日式炸鸡", 22.0, "外酥里嫩的小食。", "karaage fried chicken plate, realistic japanese appetizer"),
        createProduct("可乐饼", 14.0, "绵密土豆内馅。", "croquette appetizer, realistic food photography"),
        createProduct("玉子烧", 12.0, "甜口蛋卷。", "japanese tamagoyaki slices, realistic food shot"),
        createProduct("鳗鱼饭", 48.0, "高人气经典丼饭。", "unagi rice bowl, realistic japanese cuisine photo"),
        createProduct("寿喜烧牛肉锅", 58.0, "偏家庭式热食。", "sukiyaki beef pot, realistic japanese hotpot photo"),
        createProduct("海藻沙拉", 12.0, "清爽解腻。", "seaweed salad bowl, realistic side dish"),
        createProduct("抹茶布丁", 14.0, "抹茶香气淡雅。", "matcha pudding dessert, realistic dessert photo"),
        createProduct("蜜桃苏打", 12.0, "轻甜气泡饮。", "peach soda in glass, realistic beverage photo"),
        createProduct("可尔必思", 10.0, "日式经典饮品。", "calpis drink in glass, realistic beverage photo"),
        createProduct("双人寿司拼盘", 88.0, "热门寿司组合。", "two person sushi platter, realistic japanese restaurant photo"),
        createProduct("家庭盛合", 168.0, "适合多人分享。", "large family sushi platter feast, realistic food spread"),
        createProduct("儿童玉米寿司", 12.0, "适合孩子的温和口味。", "corn salad sushi for kids, realistic food photo"),
      ]
    ),
  },
  {
    slug: "korean-fried-chicken",
    merchantName: "首尔炸鸡社",
    name: "首尔炸鸡社",
    category: "韩式炸鸡",
    description: "韩式炸鸡、部队锅、石锅拌饭和韩式小吃应有尽有。",
    deliveryFee: 5,
    minOrder: 25,
    rating: 4.6,
    reviewsCount: 2406,
    etaMinutes: 27,
    supportPhone: "400-800-1008",
    imagePrompt:
      "korean fried chicken shop cover image, neon sign, crispy glazed chicken bucket, realistic modern delivery app hero",
    products: buildMenu(
      [
        createProduct("甜辣韩式炸鸡", 38.0, "经典韩式甜辣酱裹满鸡块。", "korean sweet spicy fried chicken plate, realistic food photo"),
        createProduct("蒜香酱油炸鸡", 38.0, "蒜香浓郁，偏咸甜。", "soy garlic korean fried chicken, realistic food photo"),
        createProduct("芝士雪花炸鸡", 42.0, "表层雪花芝士粉。", "cheese powder korean fried chicken, realistic snack photo"),
        createProduct("半半炸鸡", 44.0, "两种口味自由组合。", "half and half korean fried chicken platter, realistic photo"),
        createProduct("韩式无骨炸鸡", 36.0, "食用更方便。", "boneless korean fried chicken bowl, realistic food"),
        createProduct("石锅拌饭", 26.0, "配菜丰富，锅巴香十足。", "bibimbap in hot stone bowl, realistic korean food photo"),
        createProduct("辣白菜五花肉拌饭", 28.0, "开胃下饭。", "kimchi pork rice bowl, realistic korean dish"),
        createProduct("韩式部队锅", 58.0, "午餐肉、拉面和芝士一锅齐。", "budae jjigae army stew, realistic korean hotpot photo"),
        createProduct("泡菜豆腐汤", 24.0, "热辣暖胃。", "kimchi tofu soup bowl, realistic korean food photo"),
        createProduct("韩式炒年糕", 20.0, "甜辣 Q 弹。", "tteokbokki in sauce, realistic korean snack photo"),
      ],
      [
        createProduct("鱼饼串", 14.0, "街头风味小吃。", "korean fish cake skewers, realistic street food photo"),
        createProduct("炸酱面", 24.0, "韩式黑豆酱风味。", "jajangmyeon noodles, realistic korean food"),
        createProduct("炸鸡汉堡", 22.0, "韩式酱汁风味汉堡。", "korean fried chicken burger, realistic fast food photo"),
        createProduct("芝士热狗", 16.0, "拉丝感更强。", "korean cheese corn dog, realistic snack image"),
        createProduct("韩式紫菜包饭", 16.0, "便携又耐吃。", "kimbap roll slices, realistic korean food photo"),
        createProduct("海苔薯条", 14.0, "韩式小食搭配。", "seaweed fries snack, realistic food photo"),
        createProduct("柚子气泡水", 12.0, "韩式饮品搭配。", "yuzu sparkling drink, realistic beverage photo"),
        createProduct("米酒", 18.0, "聚餐氛围感搭配。", "makgeolli korean rice wine bottle, realistic beverage photo"),
        createProduct("双人炸鸡套餐", 76.0, "炸鸡、小食和饮品组合。", "two person korean fried chicken combo, realistic table photo"),
        createProduct("三人韩式夜宵套餐", 118.0, "炸鸡、炒年糕和部队锅搭配。", "korean late night delivery feast, realistic photo"),
        createProduct("蜂蜜黄油薯条", 16.0, "甜咸口零食。", "honey butter fries, realistic snack photo"),
        createProduct("韩式鸡肉沙拉", 22.0, "轻负担搭配菜。", "korean chicken salad bowl, realistic food photo"),
      ]
    ),
  },
  {
    slug: "burger-garage",
    merchantName: "公路汉堡车库",
    name: "公路汉堡车库",
    category: "美式汉堡",
    description: "厚牛堡、热狗、炸物和奶昔，偏美式高热量快乐餐。",
    deliveryFee: 5,
    minOrder: 22,
    rating: 4.6,
    reviewsCount: 1512,
    etaMinutes: 22,
    supportPhone: "400-800-1009",
    imagePrompt:
      "retro american burger diner storefront, chrome details, juicy burger hero, realistic delivery app cover image",
    products: buildMenu(
      [
        createProduct("经典牛肉堡", 24.0, "厚牛肉饼搭配酸黄瓜。", "classic american cheeseburger, realistic burger photo"),
        createProduct("双层培根芝士堡", 32.0, "双层牛肉加培根。", "double bacon cheeseburger, realistic fast food photo"),
        createProduct("BBQ 手撕猪肉堡", 28.0, "烟熏 BBQ 风味。", "bbq pulled pork burger, realistic food photo"),
        createProduct("香辣鸡腿堡", 23.0, "鸡腿排多汁。", "crispy spicy chicken burger, realistic burger shot"),
        createProduct("牛油果鸡肉堡", 27.0, "更清新的搭配。", "avocado chicken burger, realistic sandwich photo"),
        createProduct("芝士热狗", 18.0, "美式热狗加融化芝士。", "cheese hot dog, realistic diner food photo"),
        createProduct("洋葱圈", 14.0, "金黄酥脆。", "crispy onion rings in basket, realistic snack photo"),
        createProduct("粗薯条", 12.0, "更有土豆香。", "thick cut fries basket, realistic fast food photo"),
        createProduct("辣味鸡米花", 15.0, "一口一个。", "spicy popcorn chicken basket, realistic food photo"),
        createProduct("凯撒鸡肉卷", 19.0, "轻主食选择。", "caesar chicken wrap, realistic fast casual food"),
      ],
      [
        createProduct("墨西哥辣牛堡", 29.0, "辣椒圈和莎莎酱增香。", "mexican spicy beef burger, realistic photo"),
        createProduct("蘑菇瑞士芝士堡", 30.0, "蘑菇和芝士更醇厚。", "mushroom swiss burger, realistic burger photography"),
        createProduct("炸鸡华夫饼", 26.0, "偏美式 brunch 风格。", "fried chicken waffles plate, realistic brunch photo"),
        createProduct("鸡柳拼盘", 22.0, "适合分享。", "chicken tenders platter, realistic food photo"),
        createProduct("奶昔（香草）", 16.0, "绵密复古奶昔。", "vanilla milkshake in diner glass, realistic beverage photo"),
        createProduct("奶昔（巧克力）", 16.0, "巧克力风味更浓。", "chocolate milkshake diner style, realistic photo"),
        createProduct("冰可乐", 8.0, "标配饮品。", "cola with ice in cup, realistic drink photo"),
        createProduct("柠檬苏打", 10.0, "清爽汽水。", "lemon soda in cup, realistic drink shot"),
        createProduct("双人汉堡套餐", 58.0, "双堡配薯条和饮料。", "two burger combo meal, realistic table photo"),
        createProduct("家庭欢乐桶", 96.0, "汉堡、炸鸡和炸物组合。", "family american fast food feast, realistic spread"),
        createProduct("儿童迷你堡套餐", 22.0, "适合儿童的份量。", "mini burger kids meal, realistic fast food photo"),
        createProduct("花生酱芝士堡", 31.0, "更重口味的美式组合。", "peanut butter cheeseburger, realistic burger photo"),
      ]
    ),
  },
  {
    slug: "healthy-bowl-club",
    merchantName: "轻食能量碗俱乐部",
    name: "轻食能量碗俱乐部",
    category: "轻食沙拉",
    description: "沙拉、能量碗和低脂主食，适合健身和工作日午餐。",
    deliveryFee: 4,
    minOrder: 20,
    rating: 4.7,
    reviewsCount: 1860,
    etaMinutes: 21,
    supportPhone: "400-800-1010",
    imagePrompt:
      "healthy salad bowl cafe storefront, fresh ingredients display, bright natural light, realistic food delivery app cover",
    products: buildMenu(
      [
        createProduct("鸡胸肉能量碗", 29.0, "鸡胸肉、玉米、牛油果和糙米。", "healthy chicken power bowl, realistic food photo"),
        createProduct("牛排藜麦沙拉", 35.0, "牛排和藜麦带来更强饱腹感。", "steak quinoa salad bowl, realistic healthy meal photo"),
        createProduct("烟熏三文鱼沙拉", 34.0, "偏清爽高蛋白组合。", "smoked salmon salad bowl, realistic healthy food photography"),
        createProduct("金枪鱼玉米沙拉", 27.0, "办公室轻食热门。", "tuna corn salad bowl, realistic food photo"),
        createProduct("香草鸡腿卷", 26.0, "可手拿的轻食主食。", "herb chicken wrap with greens, realistic cafe food photo"),
        createProduct("鳄梨鸡蛋吐司", 22.0, "适合早午餐。", "avocado egg toast, realistic brunch photo"),
        createProduct("牛油果酸奶杯", 18.0, "低负担甜点杯。", "avocado yogurt cup, realistic healthy dessert"),
        createProduct("希腊酸奶水果碗", 20.0, "酸奶和水果粒组合。", "greek yogurt fruit bowl, realistic breakfast photo"),
        createProduct("生椰美式", 16.0, "轻食店高频饮品。", "coconut americano iced coffee, realistic drink photo"),
        createProduct("鲜榨橙苹果汁", 16.0, "无额外加糖。", "orange apple juice in bottle, realistic drink photo"),
      ],
      [
        createProduct("辣味虾仁能量碗", 32.0, "虾仁和混合谷物更丰富。", "spicy shrimp grain bowl, realistic healthy meal photo"),
        createProduct("羽衣甘蓝沙拉", 24.0, "纤维感更强。", "kale salad bowl, realistic food photo"),
        createProduct("豆腐藜麦碗", 25.0, "素食高蛋白选择。", "tofu quinoa bowl, realistic vegan meal photo"),
        createProduct("金枪鱼全麦三明治", 23.0, "方便快速午餐。", "whole wheat tuna sandwich, realistic cafe food"),
        createProduct("鸡肉凯撒卷", 24.0, "经典轻食口味。", "caesar chicken wrap, realistic healthy food photo"),
        createProduct("低脂牛肉卷", 27.0, "偏高蛋白路线。", "lean beef wrap, realistic food shot"),
        createProduct("莓果蛋白奶昔", 20.0, "健身后适合补充。", "berry protein shake, realistic drink photo"),
        createProduct("抹茶酸奶昔", 18.0, "细腻不腻口。", "matcha yogurt smoothie, realistic beverage photo"),
        createProduct("双人轻食午餐套餐", 58.0, "两份主食加两杯饮品。", "two healthy bowls and drinks combo, realistic food spread"),
        createProduct("办公室分享沙拉盒", 78.0, "适合多人分食。", "office catering salad box assortment, realistic photo"),
        createProduct("鸡蛋玉米杯", 12.0, "加餐小食。", "corn and egg snack cup, realistic healthy snack photo"),
        createProduct("谷物能量棒", 10.0, "随手补能量。", "granola energy bar on plate, realistic snack product"),
      ]
    ),
  },
];

const demoUsers = [
  {
    name: "Demo User",
    email: "demo@local.app",
    walletBalance: 300,
    avatarUrl: "/cartoon-chicken-avatar.svg",
  },
];

function hashSeedPassword(password) {
  return crypto.createHash("sha256").update(password).digest("hex");
}

const customerSeedAccounts = [
  {
    username: "user_demo",
    email: "demo@local.app",
    password: "demo123456",
    role: "customer",
    status: "ACTIVE",
  },
];

const merchantSeedAccounts = shopDefinitions.map((shop) => ({
  username: `merchant_${shop.slug.replace(/-/g, "_")}`,
  email: `${shop.slug}@merchant.local`,
  password: "merchant123456",
  role: "merchant",
  status: "ACTIVE",
  shopSlug: shop.slug,
}));

const seedAccounts = [
  ...customerSeedAccounts.map((account) => ({
    ...account,
    passwordHash: hashSeedPassword(account.password),
  })),
  ...merchantSeedAccounts.map((account) => ({
    ...account,
    passwordHash: hashSeedPassword(account.password),
  })),
];

module.exports = {
  SEED_VERSION,
  demoUsers,
  seedAccounts,
  shopDefinitions,
  slugify,
  normalizeProductTags,
};
