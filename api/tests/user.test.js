const request = require('supertest');
const app = require('../server');

describe('GET /api/user/stats', () => {
  it('应该返回错误当缺少认证令牌', async () => {
    const response = await request(app)
      .get('/api/user/stats');
    
    expect(response.status).toBe(401);
    expect(response.body.error).toBe('未提供访问令牌');
  });
});