const request = require('supertest');
const app = require('../server');

describe('POST /api/auth/login', () => {
  it('应该返回错误当缺少code参数', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({});
    
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('参数验证失败');
  });

  it('应该返回错误当微信配置缺失', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ code: 'test_code' });
    
    expect(response.status).toBe(500);
    expect(response.body.error).toBe('登录失败');
  });
});

describe('GET /health', () => {
  it('应该返回健康状态', async () => {
    const response = await request(app)
      .get('/health');
    
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body).toHaveProperty('timestamp');
  });
});