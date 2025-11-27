# 学习英雄 - AI问答小程序后端

基于Express.js + Supabase + OpenAI的后端服务，为微信小程序提供AI问答学习功能。

## 技术栈

- **后端框架**: Node.js + Express.js
- **数据库**: Supabase (PostgreSQL)
- **AI服务**: OpenAI API
- **认证**: JWT + 微信小程序登录
- **测试**: Jest + Supertest

## 项目结构

```
api/
├── config/          # 配置文件
│   └── supabase.js  # Supabase客户端配置
├── middleware/      # 中间件
│   └── auth.js      # JWT认证中间件
├── routes/          # API路由
│   ├── auth.js      # 用户认证相关接口
│   ├── quiz.js      # 问答相关接口
│   └── user.js      # 用户统计相关接口
├── utils/           # 工具函数
│   ├── ai.js        # AI服务工具
│   └── validators.js # 参数验证
├── tests/           # 测试文件
│   ├── auth.test.js # 认证测试
│   ├── quiz.test.js # 问答测试
│   └── user.test.js # 用户测试
└── server.js        # 主服务器文件

supabase/
└── migrations/
    └── 001_create_tables.sql # 数据库迁移文件
```

## API接口

### 认证相关
- `POST /api/auth/login` - 微信小程序登录

### 问答相关
- `POST /api/quiz/generate` - 生成问答题目
- `POST /api/quiz/submit` - 提交答案
- `GET /api/quiz/history` - 获取学习记录

### 用户相关
- `GET /api/user/stats` - 获取用户统计信息

### 系统相关
- `GET /health` - 健康检查

## 错误与排查

- 登录接口 `POST /api/auth/login`
  - 400 参数错误：缺少 `code`
  - 500 登录失败：微信验证失败或用户写库失败（开发环境可自动使用本地 `dev` openid）
- 生成题目接口 `POST /api/quiz/generate`
  - 401 未认证：请求头缺少 `Authorization: Bearer <token>`
  - 403 令牌无效或过期：重新登录获取新令牌
  - 500 生成失败：AI服务不可用或数据库写入异常（服务自动降级为本地占位题目并继续流程）
- 提交答案接口 `POST /api/quiz/submit`
  - 404 会话不存在：确认 `sessionId` 有效且归属当前用户
  - 500 保存答案或更新会话失败：检查数据库连接与表结构

排查建议：
- 检查 `.env` 中 Supabase 与 OpenAI 配置是否正确
- 查看后端日志定位具体错误信息
- 开发环境可启用微信登录旁路以简化联调流程

## 环境变量配置

```bash
# 基础配置
NODE_ENV=development
PORT=3000
JWT_SECRET=your_jwt_secret

# Supabase配置
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# 微信小程序配置
WECHAT_APP_ID=your_wechat_app_id
WECHAT_APP_SECRET=your_wechat_app_secret

# OpenAI配置
OPENAI_API_KEY=your_openai_api_key
```

## 快速开始

1. 安装依赖
```bash
npm install
```

2. 配置环境变量
复制 `.env.example` 为 `.env` 并填写相关配置

3. 运行开发服务器
```bash
npm run dev
```

4. 运行测试
```bash
npm test
```

5. 生产环境启动
```bash
npm start
```

## 数据库设置

项目使用Supabase作为数据库，需要执行迁移文件创建表结构：

```sql
-- 用户表、答题会话表、题目表、答案记录表
-- 详见 supabase/migrations/001_create_tables.sql
```

## 安全特性

- JWT令牌认证
- 参数验证和清理
- 行级安全(RLS)策略
- HTTPS传输
- 错误处理和日志记录

## 测试覆盖

- 单元测试覆盖核心功能
- 集成测试验证API接口
- 错误处理测试
- 认证和授权测试

## 部署

支持多种部署方式：
- Vercel
- 微信小程序云托管
- Docker容器化部署
- 传统服务器部署

## 许可证

MIT License
