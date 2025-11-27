const request = require('supertest');
const app = require('../server');

describe('POST /api/quiz/generate', () => {
  it('应该返回错误当缺少认证令牌', async () => {
    const response = await request(app)
      .post('/api/quiz/generate')
      .send({
        topic: '数学',
        count: 5
      });
    
    expect(response.status).toBe(401);
    expect(response.body.error).toBe('未提供访问令牌');
  });

  it('应该返回错误当参数验证失败', async () => {
    const response = await request(app)
      .post('/api/quiz/generate')
      .set('Authorization', 'Bearer fake_token')
      .send({});
    
    expect(response.status).toBe(403);
    expect(response.body.error).toBe('访问令牌无效或已过期');
  });
});

describe('POST /api/quiz/submit', () => {
  it('应该返回错误当缺少认证令牌', async () => {
    const response = await request(app)
      .post('/api/quiz/submit')
      .send({
        sessionId: 'test-session-id',
        answers: []
      });
    
    expect(response.status).toBe(401);
    expect(response.body.error).toBe('未提供访问令牌');
  });
});

describe('GET /api/quiz/history', () => {
  it('应该返回错误当缺少认证令牌', async () => {
    const response = await request(app)
      .get('/api/quiz/history');
    
    expect(response.status).toBe(401);
    expect(response.body.error).toBe('未提供访问令牌');
  });
});