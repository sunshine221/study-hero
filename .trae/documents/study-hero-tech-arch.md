## 1. 架构设计

```mermaid
graph TD
  A[微信小程序前端] --> B[后端API服务]
  B --> C[Supabase数据库]
  B --> D[AI问答API]

  subgraph "前端层"
    A
  end

  subgraph "后端服务层"
    B
  end

  subgraph "数据层"
    C
  end

  subgraph "外部服务层"
    D
  end
```

## 2. 技术描述

- **前端**：微信小程序原生开发
- **后端**：Node.js + Express.js
- **数据库**：Supabase（PostgreSQL）
- **AI服务**：硅基流动 API（用于生成问答内容）
- **部署**：微信小程序云托管（后端）

## 3. 路由定义

### 前端页面路由
| 页面路径 | 用途 |
|----------|------|
| /pages/index/index | 首页，主题设置和学习统计 |
| /pages/quiz/quiz | 答题页面，显示问答卡片 |
| /pages/result/result | 结果页面，显示答题结果和总结 |
| /pages/records/records | 学习记录页面，历史答题记录 |

### 后端API路由
| API路径 | 方法 | 用途 |
|----------|------|------|
| /api/auth/login | POST | 微信登录验证 |
| /api/quiz/generate | POST | 生成问答内容 |
| /api/quiz/submit | POST | 提交答题结果 |
| /api/quiz/history | GET | 获取学习记录 |
| /api/user/stats | GET | 获取用户统计 |

## 4. API定义

### 4.1 用户认证相关
```
POST /api/auth/login
```

请求参数：
| 参数名 | 参数类型 | 是否必需 | 描述 |
|--------|----------|----------|------|
| code | string | 是 | 微信登录code |

响应：
| 参数名 | 参数类型 | 描述 |
|--------|----------|------|
| token | string | JWT令牌 |
| user | object | 用户信息 |

### 4.2 问答生成相关
```
POST /api/quiz/generate
```

请求参数：
| 参数名 | 参数类型 | 是否必需 | 描述 |
|--------|----------|----------|------|
| topic | string | 是 | 学习主题 |
| count | number | 是 | 题目数量 |

响应：
| 参数名 | 参数类型 | 描述 |
|--------|----------|------|
| sessionId | string | 答题会话ID |
| questions | array | 题目数组 |

### 4.3 答题提交相关
```
POST /api/quiz/submit
```

请求参数：
| 参数名 | 参数类型 | 是否必需 | 描述 |
|--------|----------|----------|------|
| sessionId | string | 是 | 答题会话ID |
| answers | array | 是 | 答案数组 |

响应：
| 参数名 | 参数类型 | 描述 |
|--------|----------|------|
| score | number | 得分 |
| correctCount | number | 正确题数 |
| summary | string | 知识点总结 |

## 5. 数据模型

### 5.1 数据模型定义
```mermaid
erDiagram
  USERS ||--o{ QUIZ_SESSIONS : creates
  QUIZ_SESSIONS ||--o{ QUESTIONS : contains
  QUIZ_SESSIONS ||--o{ ANSWERS : records

  USERS {
    string openid PK
    string nickname
    string avatarUrl
    timestamp createdAt
    timestamp lastLoginAt
  }
  
  QUIZ_SESSIONS {
    string sessionId PK
    string openid FK
    string topic
    string difficulty
    number totalQuestions
    number correctAnswers
    number score
    timestamp startTime
    timestamp endTime
    string status
  }
  
  QUESTIONS {
    string questionId PK
    string sessionId FK
    string questionText
    array options
    string correctAnswer
    string explanation
    number orderIndex
  }
  
  ANSWERS {
    string answerId PK
    string sessionId FK
    string questionId FK
    string userAnswer
    boolean isCorrect
    timestamp answerTime
  }
```

### 5.2 数据定义语言

用户表（users）
```sql
CREATE TABLE users (
    openid VARCHAR(100) PRIMARY KEY,
    nickname VARCHAR(100),
    avatarUrl TEXT,
    createdAt TIMESTAMP DEFAULT NOW(),
    lastLoginAt TIMESTAMP DEFAULT NOW()
);
```

答题会话表（quiz_sessions）
```sql
CREATE TABLE quiz_sessions (
    sessionId UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    openid VARCHAR(100) REFERENCES users(openid),
    topic VARCHAR(200) NOT NULL,
    totalQuestions INTEGER NOT NULL,
    correctAnswers INTEGER DEFAULT 0,
    score INTEGER DEFAULT 0,
    startTime TIMESTAMP DEFAULT NOW(),
    endTime TIMESTAMP,
    status VARCHAR(20) DEFAULT 'in_progress'
);
```

题目表（questions）
```sql
CREATE TABLE questions (
    questionId UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sessionId UUID REFERENCES quiz_sessions(sessionId),
    questionText TEXT NOT NULL,
    options JSONB NOT NULL,
    correctAnswer VARCHAR(10) NOT NULL,
    explanation TEXT,
    orderIndex INTEGER NOT NULL
);
```

答案记录表（answers）
```sql
CREATE TABLE answers (
    answerId UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sessionId UUID REFERENCES quiz_sessions(sessionId),
    questionId UUID REFERENCES questions(questionId),
    userAnswer VARCHAR(10) NOT NULL,
    isCorrect BOOLEAN NOT NULL,
    answerTime TIMESTAMP DEFAULT NOW()
);
```

## 6. 安全策略

- **认证**：使用微信登录code换取JWT令牌
- **授权**：基于用户openid的数据隔离
- **数据验证**：后端严格验证所有输入数据
- **API安全**：HTTPS传输，敏感信息加密存储
