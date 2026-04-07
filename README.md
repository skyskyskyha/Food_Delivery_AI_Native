# Food Delivery AI Native

一个本地运行的外卖系统原型，包含用户端、商家端、Node.js API、文件型 SQLite 数据库，以及可选的 AI 图片生成流程。

当前版本重点解决了这些事情：

- 用户端和商家端分离
- React 前端组件化
- Node.js + Express 后端 API
- 文件型 SQLite 数据库
- 商家可创建店铺和商品
- 商家可配置商品规格
- 用户可浏览店铺、收藏、充值、下单
- 订单提交后会扣减钱包余额
- 店铺图和菜品图支持生成并落盘到本地

## 技术栈

- 前端：React + Vite
- 后端：Node.js + Express
- 数据库：SQLite（文件型）
- 图片生成：OpenAI Images API（可选）

## 项目结构

```text
apps/
  server/
    data/
      food_delivery.db
    src/
      db/
        index.js
        schema.sql
        seed-data.js
        seed.js
      scripts/
        generate-all-images.js
      services/
        imageService.js
      index.js
  web/
    public/
      generated/
        products/
        shops/
    src/
      components/
      pages/
      services/
package.json
README.md
```

## 已实现功能

### 用户端

- 浏览商家列表
- 查看店铺详情和商品列表
- 收藏商家
- 钱包充值
- 加入购物车
- 提交订单
- 下单后自动扣减钱包余额

### 商品规格

商品规格不是前端写死的，而是由后端数据驱动。

支持：

- 单选规格
- 多选规格
- 必选 / 可选
- 最少 / 最多可选数量
- 默认选项
- 选项加价

示例：

- 奶茶：温度、甜度、加料
- 汉堡：套餐选择、加料
- 煎饼：辣度、加料
- 牛排：熟度、酱汁、配菜
- 可乐、鸡翅这类标准单品可以没有规格

### 商家端

- 创建店铺
- 创建商品
- 为某个商品新增规格组
- 为规格组新增选项
- 设置选项加价
- 设置默认值
- 批量补图
- 生成店铺封面图

## 演示数据

当前内置了约 10 家店铺，每家约 20 到 30 个商品，风格参考常见外卖平台。

示例类型包括：

- 炸鸡汉堡
- 肉蟹煲
- 杂粮煎饼
- 奶茶甜品
- 牛排西餐
- 麻辣烫
- 日料寿司
- 韩式炸鸡
- 美式汉堡
- 轻食沙拉

## 启动方式

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

在项目根目录创建 `.env`：

```env
OPENAI_API_KEY=your_openai_api_key_here
```

如果你暂时不打算生成 AI 图片，可以先不填这个值；系统仍然可以正常运行。

### 3. 启动后端

```bash
npm run start:server
```

默认地址：

- API: `http://localhost:4000`
- 健康检查：`http://localhost:4000/api/health`

### 4. 启动前端

```bash
npm run dev:web
```

默认地址：

- 用户端：`http://localhost:5173`
- 商家端：`http://localhost:5173/#merchant`

## 数据库说明

数据库文件位置：

- `apps/server/data/food_delivery.db`

核心文件：

- 表结构：`apps/server/src/db/schema.sql`
- 种子数据：`apps/server/src/db/seed-data.js`
- 初始化逻辑：`apps/server/src/db/seed.js`
- 数据库入口：`apps/server/src/db/index.js`

当前使用文件型 SQLite，不再使用 `sql.js` 内存副本模式。  
这意味着脚本、接口、批量处理都直接读写同一个 `.db` 文件。

## AI 图片说明

### 图片生成行为

- 生成店铺图和菜品图时，会调用 OpenAI Images API
- 图片会保存到本地目录：
  - `apps/web/public/generated/shops`
  - `apps/web/public/generated/products`
- 数据库会回写本地图片路径

### 防重复生成

已经加了两层保护：

- 单张生成时，如果本地文件已存在，会直接跳过
- 批量补图时，只会补缺失图片，不会重复生成已有图片

### 批量生成

可以通过商家端按钮触发，也可以运行脚本：

```bash
npm --workspace apps/server run generate:images
```

## 订单与钱包逻辑

当前订单提交流程已经不是纯展示型“模拟”，而是本地真实扣款流程：

- 下单前校验最小起送价
- 下单前校验钱包余额
- 创建订单和订单明细
- 保存规格选择快照
- 扣减用户钱包余额
- 记录钱包流水

订单接口：

- `POST /api/user/orders/simulate`

虽然接口路径仍叫 `simulate`，但当前行为已经按“下单并扣款”执行。

## 主要接口

### 用户端

- `GET /api/user/shops`
- `GET /api/user/shops/:shopId`
- `GET /api/user/products/:productId`
- `GET /api/user/profile/:userId`
- `POST /api/user/profile/:userId/favorites`
- `POST /api/user/profile/:userId/recharge`
- `POST /api/user/orders/simulate`

### 商家端

- `GET /api/merchant/shops`
- `POST /api/merchant/shops`
- `POST /api/merchant/products`
- `GET /api/merchant/products/:productId/modifiers`
- `POST /api/merchant/products/:productId/modifier-groups`
- `POST /api/merchant/modifier-groups/:groupId/options`
- `GET /api/merchant/image-service/status`
- `POST /api/merchant/shops/:shopId/generate-image`
- `POST /api/merchant/products/:productId/generate-image`
- `POST /api/merchant/shops/:shopId/generate-sample-menu-images`

## 当前注意点

- 商家端现在支持新增规格组和选项，但还不支持编辑和删除
- 如果创建了空规格组，前端会自动忽略没有选项的组
- AI 图片生成依赖你的 OpenAI 额度和 Key 配置

## 后续可继续扩展

- 商家端编辑 / 删除规格组和选项
- 地址管理
- 登录注册
- 订单历史
- 商家订单管理
- 库存和售罄
- 优惠券和满减
- 更完整的支付状态流转
