# 大盘星图 (Market Star Map)

A股热力图可视化工具，复刻东方财富热力图功能。

## 功能

- **热力图主界面**：实时/历史数据切换，按行业板块展示涨跌分布
- **板块涨跌统计**：统计各板块上涨/下跌/平盘数量与占比
- **三级行业支持**：一级/二级/三级行业分类切换
- **近15日做多统计**：统计各板块近15个交易日做多天数（上涨占比>=50%的天数）
- **板块详情展开**：点击板块行展开查看个股代码、名称、现价、涨跌幅等
- **日期时段选择**：支持选择历史日期和时段查看数据

## 技术栈

- 纯前端：HTML + CSS + JavaScript (ES Modules)
- 数据可视化：D3.js v5 (treemap 布局)
- 数据加密：CryptoJS AES
- 数据源：东方财富热力图 API
- 服务端：Node.js 代理服务器

## 快速开始

```bash
npm install
npm start
```

浏览器打开 http://localhost:3000

## 项目结构

```
├── index.html          # 热力图主页面
├── sectors.html        # 板块涨跌统计页面
├── style.css           # 全局样式
├── server.js           # Node.js 代理服务器
├── js/
│   ├── app.js          # 主应用入口
│   ├── dataLoader.js   # 数据加载与解析
│   ├── treemapLayout.js # Treemap 布局算法
│   ├── renderer.js     # Canvas 渲染器
│   ├── viewport.js     # 视口控制
│   ├── interaction.js  # 交互处理
│   ├── tooltip.js      # 提示框
│   ├── controls.js     # 控制面板
│   ├── colorScale.js   # 颜色映射
│   └── sectors.js      # 板块统计页面逻辑
└── libs/
    ├── d3.v5.min.js    # D3.js
    └── crypto-js.min.js # CryptoJS
```

## 数据来源

所有数据来自东方财富 API，通过本地代理服务器转发：
- 热力图数据：`quote.eastmoney.com/stockhotmap/api/getquotedata`
- 行业分类：`quote.eastmoney.com/stockhotmap/api/getquotebasedata`
- 历史数据：`quote.eastmoney.com/stockhotmap/api/getquotedata_history/{date}/{time}`

## 开发进度

- [x] 热力图主界面与 Treemap 布局
- [x] 实时/历史数据加载与 AES 解密
- [x] 视口缩放与拖拽交互
- [x] 板块涨跌统计页面
- [x] 三级行业分类支持
- [x] 近15日做多天数统计（带缓存优化）
- [x] 板块点击展开个股详情
- [ ] 更多功能开发中...
