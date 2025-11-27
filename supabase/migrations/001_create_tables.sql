-- 用户表
CREATE TABLE IF NOT EXISTS users (
    openid VARCHAR(100) PRIMARY KEY,
    nickname VARCHAR(100) DEFAULT '',
    avatarUrl TEXT DEFAULT '',
    createdAt TIMESTAMP DEFAULT NOW(),
    lastLoginAt TIMESTAMP DEFAULT NOW()
);

-- 答题会话表
CREATE TABLE IF NOT EXISTS quiz_sessions (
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

-- 题目表
CREATE TABLE IF NOT EXISTS questions (
    questionId UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sessionId UUID REFERENCES quiz_sessions(sessionId),
    questionText TEXT NOT NULL,
    options JSONB NOT NULL,
    correctAnswer VARCHAR(10) NOT NULL,
    explanation TEXT,
    orderIndex INTEGER NOT NULL
);

-- 答案记录表
CREATE TABLE IF NOT EXISTS answers (
    answerId UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sessionId UUID REFERENCES quiz_sessions(sessionId),
    questionId UUID REFERENCES questions(questionId),
    userAnswer VARCHAR(10) NOT NULL,
    isCorrect BOOLEAN NOT NULL,
    answerTime TIMESTAMP DEFAULT NOW()
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_quiz_sessions_openid ON quiz_sessions(openid);
CREATE INDEX IF NOT EXISTS idx_quiz_sessions_status ON quiz_sessions(status);
CREATE INDEX IF NOT EXISTS idx_questions_sessionId ON questions(sessionId);
CREATE INDEX IF NOT EXISTS idx_answers_sessionId ON answers(sessionId);
CREATE INDEX IF NOT EXISTS idx_answers_questionId ON answers(questionId);

-- 启用行级安全
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE answers ENABLE ROW LEVEL SECURITY;

-- 创建策略
CREATE POLICY "用户只能查看自己的信息" ON users FOR SELECT USING (auth.uid()::text = openid);
CREATE POLICY "用户只能查看自己的答题会话" ON quiz_sessions FOR SELECT USING (auth.uid()::text = openid);
CREATE POLICY "用户只能查看自己的题目" ON questions FOR SELECT USING (EXISTS (
  SELECT 1 FROM quiz_sessions WHERE quiz_sessions.sessionId = questions.sessionId AND quiz_sessions.openid = auth.uid()::text
));
CREATE POLICY "用户只能查看自己的答案" ON answers FOR SELECT USING (EXISTS (
  SELECT 1 FROM quiz_sessions WHERE quiz_sessions.sessionId = answers.sessionId AND quiz_sessions.openid = auth.uid()::text
));

-- 插入权限（后端使用service role，不受RLS限制）
CREATE POLICY "允许插入用户" ON users FOR INSERT WITH CHECK (true);
CREATE POLICY "允许插入答题会话" ON quiz_sessions FOR INSERT WITH CHECK (true);
CREATE POLICY "允许插入题目" ON questions FOR INSERT WITH CHECK (true);
CREATE POLICY "允许插入答案" ON answers FOR INSERT WITH CHECK (true);

-- 更新权限
CREATE POLICY "用户只能更新自己的信息" ON users FOR UPDATE USING (auth.uid()::text = openid);
CREATE POLICY "用户只能更新自己的答题会话" ON quiz_sessions FOR UPDATE USING (auth.uid()::text = openid);