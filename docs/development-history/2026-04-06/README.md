# 2026-04-06 Development Summary

## 今日结论

今天这轮开发把项目从“本地外卖演示原型”推进到了“有基本业务闭环的本地系统”。

已经落地的关键能力：

- 用户端和商家端分离
- React 前端完成主要组件化拆分
- Node.js + Express 提供用户端和商家端 API
- 数据库从 `sql.js` 切换到文件型 SQLite
- 商家可新增店铺、商品、规格组、规格选项
- 用户端按商品动态显示规格，而不是前端写死
- 无规格商品可直接加入订单
- 订单提交后会检查钱包余额并真实扣款
- 店铺图和菜品图支持生成、本地落盘、重复生成保护

## 压缩上下文

### 产品形态

这是一个本地运行的外卖系统，目标不是接真实支付和真实配送，而是先把业务核心链路打通：

- 商家维护店铺和商品
- 用户浏览店铺和下单
- 支持商品客制化
- 支持钱包余额和订单记录

### 后端理解

后端核心在 [apps/server/src/index.js](/C:/Code/Food_Delivery_AI_native/apps/server/src/index.js)。

主要职责：

- 提供用户端店铺 / 商品 / 用户资料接口
- 提供商家端店铺 / 商品 / 规格配置接口
- 在后端校验规格合法性并重新计算价格
- 创建订单、订单明细和规格快照
- 扣减钱包余额并记录钱包流水
- 对接 OpenAI 图片生成并落盘到前端静态目录

数据库入口在 [apps/server/src/db/index.js](/C:/Code/Food_Delivery_AI_native/apps/server/src/db/index.js)，当前直接读写：

- [apps/server/data/food_delivery.db](/C:/Code/Food_Delivery_AI_native/apps/server/data/food_delivery.db)

### 前端理解

用户端入口在 [apps/web/src/pages/UserHome.jsx](/C:/Code/Food_Delivery_AI_native/apps/web/src/pages/UserHome.jsx)。

当前用户端的核心流程是：

- 拉取店铺列表
- 选中店铺后拉取店铺详情
- 如果商品有规格，打开规格弹窗
- 如果商品无规格，直接加购
- 提交订单时把选中的规格 optionId 一起传给后端

商家端入口在 [apps/web/src/pages/MerchantDashboard.jsx](/C:/Code/Food_Delivery_AI_native/apps/web/src/pages/MerchantDashboard.jsx)。

当前商家端的核心流程是：

- 新建店铺
- 新建商品
- 为商品新增规格组
- 为规格组新增选项
- 生成店铺图
- 批量补商品图

### 规格系统理解

规格系统是这次迭代里最重要的一块，当前采用的是“数据驱动”模型：

- `product_modifier_groups`
- `product_modifier_options`
- `order_item_modifier_selections`

它的价值在于：

- 奶茶、煎饼、牛排、汉堡都能复用同一套结构
- 前端不需要写死“奶茶必须有甜度”
- 价格必须以后端规则为准
- 老订单通过快照表保留当时的规格信息

### 图片系统理解

图片能力分成两层：

- 远程生成：调用 OpenAI Images API
- 本地消费：图片落到 `apps/web/public/generated/`

当前已经有两层防重：

- 单图已存在就跳过
- 批量补图只补缺失项

## 当前架构判断

### 优点

- 结构清晰，适合本地原型和继续迭代
- 数据模型已经能支持真正的商品客制化
- 文件型 SQLite 比内存模式更符合这个项目阶段
- 图片落盘后重启服务不会重复消耗额度

### 当前边界

- 商家端还只能新增规格，不能编辑或删除
- 订单接口路径仍叫 `simulate`，但行为已经变成真实扣款
- 没有登录注册和权限系统
- 没有地址管理、库存、订单状态流转、支付状态流转

## 建议的下一阶段

优先级建议：

1. 商家端支持编辑 / 删除规格组与选项
2. 统一清理部分前端乱码文案
3. 把 `simulate` 接口重命名成更准确的 `place-order`
4. 增加订单列表与商家订单管理
5. 增加地址和配送信息

## 本目录文件

- [system-design.svg](/C:/Code/Food_Delivery_AI_native/docs/development-history/2026-04-06/system-design.svg)
- [architecture-diagram.svg](/C:/Code/Food_Delivery_AI_native/docs/development-history/2026-04-06/architecture-diagram.svg)
- [schema-er.svg](/C:/Code/Food_Delivery_AI_native/docs/development-history/2026-04-06/schema-er.svg)

