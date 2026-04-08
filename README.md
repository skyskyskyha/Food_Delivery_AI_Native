# 天天外卖

用户端与商家端分离的本地外卖系统。

这是一个本地运行的外卖系统原型，包含：

- React + Vite 用户端与商家端前端
- Node.js + Express API
- 文件型 SQLite 数据库
- 商家商品规格配置
- 用户购物车、收藏、历史订单、钱包与下单流程
- 基于 OpenAI 的可选图片生成与本地静态资源落盘
- 账号体系、角色隔离与 30 天本地登录态恢复

## 当前版本重点

当前版本已经覆盖以下核心能力：

- 用户账号与商家账号分离
- 登录 / 注册 / 图片验证码
- 30 天 session 恢复与退出登录
- 用户端只可访问用户能力
- 商家端只可访问商家能力
- 商家只可看到并操作自己名下的数据
- 商家可管理商品标签、规格组、规格选项和图片
- 用户可浏览商家、收藏、加入购物车、充值、下单、查看历史订单
- 购物车持久化写入数据库，刷新后仍可恢复
- 店铺图和菜品图优先使用本地生成图，不再依赖 `pollinations.ai`

## 技术栈

- 前端：React + Vite
- 后端：Node.js + Express
- 数据库：SQLite（文件型）
- 图片生成：OpenAI Images API（可选）
- 认证：Token + `auth_sessions` 表 + `localStorage`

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
      lib/
        dataHelpers.js
      middleware/
        auth.js
      routes/
        auth.js
        merchant.js
        user.js
      services/
        authService.js
        imageService.js
      scripts/
        generate-all-images.js
      index.js
  web/
    public/
      generated/
        products/
        shops/
      cartoon-chicken-avatar.svg
      tt-delivery-logo.svg
    src/
      components/
      pages/
      services/
docs/
  development-history/
package.json
README.md
```

## 账号与角色

系统当前有两类账号：

- `customer`：用户账号，只进入用户端
- `merchant`：商家账号，只进入商家端

### 默认测试账号

重建种子数据库后，默认会有：

- 1 个用户测试账号
- 10 个商家测试账号

示例：

- 用户：`demo@local.app` / `demo123456`
- 商家：`kfc-crispy-hub@merchant.local` / `merchant123456`

### 登录行为

- 未登录时：只显示登录 / 注册页
- 登录成功后：根据角色自动进入用户端或商家端
- 刷新页面后：如果 30 天 session 仍有效，会自动恢复登录态
- 退出登录后：本地 token 与服务端 session 同时失效

## 用户端功能

### 浏览与点单

- 浏览商家列表
- 查看店铺详情与商品列表
- 店内分类筛选
- 商品客制化弹窗
- 当前店铺订单预览
- 下单确认弹窗

### 账户能力

- 收藏店铺
- 历史订单
- 钱包充值
- 购物车持久化恢复

### 购物车与订单

- 购物车按 `用户 + 店铺 + 商品 + 规格组合` 持久化
- 支持数量增减
- 数量减到 0 时自动移除
- 当前店铺订单预览独立计算配送费与总价
- 下单前校验起送价
- 下单前校验钱包余额
- 下单后扣减余额并写钱包流水

## 商家端功能

### 当前结构

商家端已经改成“当前商家工作台”模式：

- 一个商家账号可以拥有多个店铺
- 顶部统一选择当前店铺
- 其余模块都只围绕当前商家的当前店铺展开

### 店铺与商品

- 新建店铺
- 当前店铺上架商品
- 编辑商品单标签
- 标签支持“已有标签下拉 + 新建标签”

### 规格系统

规格不是前端写死，而是后端数据驱动。

支持：

- 单选规格
- 多选规格
- 必选 / 可选
- 最少 / 最多可选数量
- 默认选项
- 选项加价
- 新增 / 删除规格组
- 新增 / 删除规格选项

### 图片与资源

- 生成店铺封面
- 生成菜品图片
- 批量补缺失菜品图
- 有本地图片时自动跳过，避免重复生成
- 不再返回或依赖 `pollinations.ai` 远程图

## 数据库说明

数据库文件：

- `apps/server/data/food_delivery.db`

核心表包括：

- `accounts`
- `auth_sessions`
- `users`
- `merchants`
- `shops`
- `products`
- `product_modifier_groups`
- `product_modifier_options`
- `favorites`
- `cart_items`
- `orders`
- `order_items`
- `order_item_modifier_selections`
- `wallet_transactions`

核心数据库文件：

- 表结构：`apps/server/src/db/schema.sql`
- 种子数据：`apps/server/src/db/seed-data.js`
- 初始化逻辑：`apps/server/src/db/seed.js`
- 数据库入口：`apps/server/src/db/index.js`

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

如果你暂时不打算生成 AI 图片，可以先不填；系统仍然可以正常运行。

### 3. 一键启动前后端

```bash
npm run dev:all
```

脚本会：

- 检查 `4000` 和 `5173` 端口
- 如被占用则先结束旧进程
- 自动拉起后端和前端开发服务

### 4. 手动启动

后端：

```bash
npm run start:server
```

前端：

```bash
npm run dev:web
```

默认地址：

- 前端：`http://localhost:5173`
- API：`http://localhost:4000`
- 健康检查：`http://localhost:4000/api/health`

## 主要 API

### 认证

- `GET /api/auth/captcha`
- `GET /api/auth/test-accounts`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`

### 用户端

- `GET /api/user/shops`
- `GET /api/user/shops/:shopId`
- `GET /api/user/products/:productId`
- `GET /api/user/me/profile`
- `GET /api/user/me/cart`
- `PUT /api/user/me/cart`
- `GET /api/user/me/orders`
- `POST /api/user/me/favorites`
- `POST /api/user/me/recharge`
- `POST /api/user/orders/simulate`

### 商家端

- `GET /api/merchant/shops`
- `GET /api/merchant/shops/:shopId`
- `POST /api/merchant/shops`
- `POST /api/merchant/products`
- `PATCH /api/merchant/products/:productId`
- `GET /api/merchant/products/:productId/modifiers`
- `POST /api/merchant/products/:productId/modifier-groups`
- `POST /api/merchant/modifier-groups/:groupId/options`
- `DELETE /api/merchant/modifier-groups/:groupId`
- `DELETE /api/merchant/modifier-options/:optionId`
- `GET /api/merchant/prompts`
- `GET /api/merchant/image-service/status`
- `POST /api/merchant/shops/:shopId/generate-image`
- `POST /api/merchant/products/:productId/generate-image`
- `POST /api/merchant/shops/:shopId/generate-sample-menu-images`

## 图片策略

当前图片链路规则是：

- 优先返回本地静态图片 `/generated/...`
- 如果没有本地图，则返回空值，让前端立即 fallback
- 新种子数据不再写入远程 `pollinations.ai` 地址
- 商家新建店铺 / 商品时也不再默认写远程图片

本地图片目录：

- `apps/web/public/generated/shops`
- `apps/web/public/generated/products`

## 当前注意点

- 一个商家账号当前允许拥有多个店铺
- 商家注册后默认先只有商家资料，不会自动生成店铺
- 订单接口路径仍保留 `/simulate` 命名，但当前行为已经是实际校验 + 扣款流程
- AI 图片生成仍依赖你的 OpenAI Key 与额度

## 后续可扩展方向

- 一商家一店铺模式收紧
- 商家订单管理 / 接单流转
- 地址管理与配送地址选择
- 优惠券与满减
- 商品库存与售罄状态
- 更完整的支付与订单状态流转
- 前后端共享类型定义与 TypeScript 迁移
