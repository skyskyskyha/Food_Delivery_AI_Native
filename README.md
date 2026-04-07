# Food Delivery AI Native

本项目是一个本地运行的外卖系统原型，当前已经拆成用户端和商家端两套视图：

- 用户端只看商家、菜单、收藏、钱包和模拟下单
- 商家端单独管理店铺、商品和图片提示词
- 前端使用 `React`
- 后端使用 `Node.js + Express`
- 数据库使用 `SQLite` 语法，由 `sql.js` 持久化到本地文件

## 项目结构

```text
apps/
  server/
    src/
      db/
        schema.sql
        seed-data.js
        seed.js
      index.js
  web/
    src/
      components/
      pages/
      services/
```

## 当前演示数据

- 约 10 家商家
- 每家约 20 到 30 个菜品
- 分类接近真实外卖平台常见类型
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

1. 安装依赖

```bash
npm install
```

2. 配置 OpenAI 图片服务

在项目根目录新建 `.env`，内容参考：

```bash
OPENAI_API_KEY=your_openai_api_key_here
```

项目里已经直接放好一个可填写的 [.env](C:\Code\Food_Delivery_AI_native\.env)，你只需要把这一行的值补上即可。

3. 启动后端

```bash
npm run start:server
```

4. 启动前端

```bash
npm run dev:web
```

5. 打开页面

- 用户端: `http://localhost:5173`
- 商家端: `http://localhost:5173/#merchant`
- 后端接口: `http://localhost:4000`

## 数据库与种子数据

- 表结构: `apps/server/src/db/schema.sql`
- 种子数据定义: `apps/server/src/db/seed-data.js`
- 数据插入逻辑: `apps/server/src/db/seed.js`
- 本地数据库文件: `apps/server/data/food_delivery.db`

当种子版本变更时，系统会自动重建本地演示数据库，避免旧数据重复叠加。

## 图片说明

当前演示版给店铺和商品都预留了独立图片字段，并为每条数据生成了单独的 AI 图片提示词。
现在商家端已经接入真实 AI 出图流程：

- 后端通过 OpenAI 官方图像接口生成图片
- 生成结果保存到 `apps/web/public/generated/`
- 数据库会回写新的本地图片地址
- 商家端可一键生成店铺封面，或为某家店批量补 6 张菜品图
- 如果本地已经有图片，对应接口会自动跳过，不会重复生成
- 批量生成接口只补缺失图片，不会对已有图片重复扣费

如果没有配置 `OPENAI_API_KEY`，商家端会显示“AI 出图服务未配置”，前端仍会继续使用占位图兜底。
