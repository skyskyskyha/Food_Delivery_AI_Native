# 2026-04-07 Development Summary

## 今日完成

今天这一轮，项目从“已经能跑的双端点餐原型”继续推进到了“有真实账号边界和角色隔离的本地系统”。重点不再只是补功能，而是把账号、权限、图片链路和文档都整理成更接近正式产品的状态。

本次已经落地的重点：

- 新增统一账号表 `accounts` 与会话表 `auth_sessions`
- 引入用户账号 / 商家账号两类角色，并提供默认测试账号
- 登录 / 注册 / 图片验证码已经接通
- 前端改成未登录只显示认证页，登录后自动进入对应端
- 本地 token + 服务端 session 共同实现 30 天登录态恢复
- 用户端全面切到真实登录用户，不再依赖固定 `DEMO_USER_ID`
- 商家端全面切到真实登录商家，只能看到自己名下的店铺与商品
- 后端用户接口统一要求 `customer` 角色
- 后端商家接口统一要求 `merchant` 角色
- 商家端现在围绕“当前商家工作台”运行，支持一商家多店铺
- 图片链路彻底去掉 `pollinations.ai` 依赖，接口只返回本地路径或空值 fallback
- 登录页、品牌头图、错误提示与部分乱码文案一起清理

## 产品理解更新

### 1. 账号体系已经成为系统主入口

现在这个项目不再适合继续理解为“本地 demo 页面 + 固定演示用户”。

更准确的理解是：

- 未登录：只有认证页
- 登录为用户：进入用户消费端
- 登录为商家：进入商家工作台

这使得整套系统第一次真正具备了“按角色进入不同产品面”的结构基础。

### 2. 商家端已经从“全局后台”转成“我的后台”

之前商家端虽然叫商家端，但本质上更像一个全局管理面板，因为它能看到所有店铺。

今天之后，商家端更像真实 SaaS 工作台：

- 只看当前登录商家名下的店铺
- 只操作当前商家的商品、标签、规格、图片
- AI 提示词也只看自己店铺的数据

### 3. 图片链路进入“本地优先”阶段

之前图片问题反复出现，本质上是远程地址和本地资源混用导致的。

现在图片策略明确为：

- 后端只认本地静态图路径
- 如果数据库里还是旧的远程地址，接口会直接清洗掉
- 前端拿不到图时立即 fallback，而不是继续走失效远程图

这让图片稳定性回到了可控状态。

## 今日架构变化

### 1. 后端正式按角色分层

现在后端路由已经形成更清晰的职责：

- `routes/auth.js`
  - 登录、注册、验证码、当前账号、退出登录
- `routes/user.js`
  - 用户自己的店铺浏览、购物车、订单、钱包、收藏
- `routes/merchant.js`
  - 商家自己的店铺、商品、规格、图片、提示词

并通过 `middleware/auth.js` 统一提供：

- `requireAuth`
- `requireRole("customer")`
- `requireRole("merchant")`

### 2. 数据归属从“前端传 ID”变成“后端按 session 识别”

这一点非常关键。

之前典型模式是：

- 前端带 `userId`
- 后端按 `userId` 查数据

现在已经改成：

- 前端带 Bearer token
- 后端从 `auth_sessions` 找到当前 `account`
- 再映射到 `users.account_id` 或 `merchants.account_id`
- 所有业务数据都从当前账号身份继续往下查

这让“谁能看什么、改什么”第一次真正变成后端决定，而不是前端约定。

### 3. 商家端支持一商家多店铺

当前数据库关系保持为：

- `accounts` 1 对 1 `merchants`
- `merchants` 1 对多 `shops`

所以现在一个商家账号可以拥有多个店铺。前端顶部的店铺选择器正是为这个关系服务。

如果未来要收紧成“一商家一店铺”，改动点已经很清楚：

- 禁止商家创建第二家店
- 去掉商家端顶部店铺切换器
- 商家注册时直接绑定唯一店铺

### 4. API 结构进入“认证化”阶段

本次之后最明显的 API 变化是：

- 用户接口改成 `/api/user/me/...`
- 商家接口不再返回全量数据，而是自动按当前商家过滤
- 认证接口单独成为 `/api/auth/...`

这意味着 API 不再只是功能集合，而是开始体现“当前登录身份”的边界。

## 今日 API 变化摘要

### 新增 / 完善的认证接口

- `GET /api/auth/captcha`
- `GET /api/auth/test-accounts`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`

### 用户端改为真实登录态

- `GET /api/user/me/profile`
- `GET /api/user/me/cart`
- `PUT /api/user/me/cart`
- `GET /api/user/me/orders`
- `POST /api/user/me/favorites`
- `POST /api/user/me/recharge`

### 商家端改为当前登录商家范围

- `GET /api/merchant/shops`
- `GET /api/merchant/shops/:shopId`
- `POST /api/merchant/shops`
- `POST /api/merchant/products`
- `PATCH /api/merchant/products/:productId`
- `GET /api/merchant/prompts`

这些接口现在都已经带了“归属过滤”，不会再返回别的商家的数据。

## 风险与边界

今天仍然没有动这些部分：

- 一商家一店铺的业务约束
- 商家订单管理与接单流转
- 地址管理与配送地址选择
- 优惠券、满减、配送时段
- 更复杂的会话安全策略（如多端登录管理）
- 前后端共享类型定义与 TypeScript 迁移

其中最值得下一步继续讨论的是：

- 商家到底是“一账号多店铺”还是“一账号单店铺”

现在代码已经支持多店铺，只是产品规则还可以再收紧。

## 今日文档文件

- [README.md](/C:/Code/Food_Delivery_AI_native/docs/development-history/2026-04-07/README.md)
- [system-design.svg](/C:/Code/Food_Delivery_AI_native/docs/development-history/2026-04-07/system-design.svg)
- [architecture-diagram.svg](/C:/Code/Food_Delivery_AI_native/docs/development-history/2026-04-07/architecture-diagram.svg)
- [user-experience-map.svg](/C:/Code/Food_Delivery_AI_native/docs/development-history/2026-04-07/user-experience-map.svg)
- [auth-and-api-map.svg](/C:/Code/Food_Delivery_AI_native/docs/development-history/2026-04-07/auth-and-api-map.svg)
