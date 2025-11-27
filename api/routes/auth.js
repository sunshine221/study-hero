const express = require('express');
const jwt = require('jsonwebtoken');
const { logger } = require('../utils/logger');
const axios = require('axios');
const { supabaseAdmin } = require('../config/supabase');
const { loginSchema, validateRequest } = require('../utils/validators');

const router = express.Router();

const getWechatOpenId = async (code) => {
  const appId = process.env.WECHAT_APP_ID;
  const appSecret = process.env.WECHAT_APP_SECRET;
  
  if (!appId || !appSecret) {
    throw new Error('微信配置缺失');
  }

  const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${appId}&secret=${appSecret}&js_code=${code}&grant_type=authorization_code`;
  
  try {
    const response = await axios.get(url);
    const { openid, session_key, errcode, errmsg } = response.data;
    
    if (errcode) {
      throw new Error(`微信登录失败: ${errmsg}`);
    }
    
    return { openid, sessionKey: session_key };
  } catch (error) {
    logger.error({ event: 'wechat_api_failed', message: error && error.message, stack: error && error.stack });
    throw new Error('微信登录验证失败');
  }
};

router.post('/login', validateRequest(loginSchema), async (req, res) => {
  try {
    const { code } = req.body;
    
    let openid;
    if (process.env.NODE_ENV === 'development') {
      openid = `dev_${code.slice(0,8)}`
    } else {
      const result = await getWechatOpenId(code);
      openid = result.openid
    }
    const { error: upsertError } = await supabaseAdmin
      .from('users')
      .upsert({
        openid,
        nickname: `用户${openid.slice(-6)}`,
        avatarurl: ''
      }, { onConflict: 'openid' });

    if (upsertError) {
      console.error('用户写入失败:', upsertError);
      return res.status(500).json({ error: '登录失败', message: '用户创建或更新失败', details: upsertError.message || upsertError });
    }

    const { data: updatedUser, error: updateError } = await supabaseAdmin
      .from('users')
      .update({ lastloginat: new Date().toISOString() })
      .eq('openid', openid)
      .select()
      .single();

    if (updateError) {
      console.error('用户更新时间失败:', updateError);
      return res.status(500).json({ error: '登录失败', message: '用户更新失败', details: updateError.message || updateError });
    }
    const user = updatedUser;
    
    const token = jwt.sign(
      { 
        openid: user.openid,
        userId: user.openid
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({
      token,
      user: {
        openid: user.openid,
        nickname: user.nickname,
        avatarUrl: user.avatarurl,
        createdAt: user.createdat,
        lastLoginAt: user.lastloginat
      }
    });
    
  } catch (error) {
    res.locals.errorCode = 'AUTH_LOGIN_FAILED';
    if (req && req.app && req.app.locals && req.app.locals.logger) {
      req.app.locals.logger.error({ event: 'auth_login_failed', requestId: req.requestId || '', message: error && error.message, stack: error && error.stack });
    } else {
      logger.error({ event: 'auth_login_failed', message: error && error.message, stack: error && error.stack });
    }
    res.status(500).json({
      error: '登录失败',
      message: error.message || '请稍后重试'
    });
  }
});

module.exports = router;
