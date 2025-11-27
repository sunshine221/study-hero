const express = require('express');
const { supabaseAdmin } = require('../config/supabase');
const { logger } = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.openid;
    
    const { data: sessions, error: sessionsError } = await supabaseAdmin
      .from('quiz_sessions')
      .select('*')
      .eq('openid', userId)
      .eq('status', 'completed');
    
    if (sessionsError) {
      throw new Error('获取学习记录失败');
    }
    
    const totalQuizzes = sessions.length;
    const totalQuestions = sessions.reduce((sum, session) => sum + session.totalQuestions, 0);
    const totalCorrect = sessions.reduce((sum, session) => sum + session.correctAnswers, 0);
    const averageScore = totalQuizzes > 0 ? 
      Math.round(sessions.reduce((sum, session) => sum + session.score, 0) / totalQuizzes) : 0;
    
    const { data: recentSessions, error: recentError } = await supabaseAdmin
      .from('quiz_sessions')
      .select('starttime')
      .eq('openid', userId)
      .eq('status', 'completed')
      .order('starttime', { ascending: false })
      .limit(30);
    
    if (recentError) {
      throw new Error('获取最近学习记录失败');
    }
    
    const studyDays = new Set(
      recentSessions.map(session => 
        new Date(session.starttime).toISOString().split('T')[0]
      )
    ).size;
    
    const currentDate = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    const hasStudiedToday = recentSessions.some(session => 
      session.starttime.startsWith(currentDate)
    );
    const hasStudiedYesterday = recentSessions.some(session => 
      session.starttime.startsWith(yesterday)
    );
    
    let consecutiveDays = 0;
    if (hasStudiedToday) {
      consecutiveDays = 1;
      let checkDate = new Date(yesterday);
      while (true) {
        const checkDateStr = checkDate.toISOString().split('T')[0];
        const hasStudied = recentSessions.some(session => 
          session.startTime.startsWith(checkDateStr)
        );
        if (hasStudied) {
          consecutiveDays++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      }
    }
    
    const { data: topicStats, error: topicError } = await supabaseAdmin
      .from('quiz_sessions')
      .select('topic, score, totalquestions, correctanswers')
      .eq('openid', userId)
      .eq('status', 'completed');
    
    if (topicError) {
      throw new Error('获取主题统计失败');
    }
    
    const topicProgress = {};
    topicStats.forEach(stat => {
      if (!topicProgress[stat.topic]) {
        topicProgress[stat.topic] = {
          count: 0,
          totalScore: 0,
          totalQuestions: 0,
          totalCorrect: 0
        };
      }
      topicProgress[stat.topic].count++;
      topicProgress[stat.topic].totalScore += stat.score;
      topicProgress[stat.topic].totalQuestions += stat.totalQuestions;
      topicProgress[stat.topic].totalCorrect += stat.correctAnswers;
    });
    
    const formattedTopicProgress = Object.entries(topicProgress).map(([topic, stats]) => ({
      topic,
      averageScore: Math.round(stats.totalScore / stats.count),
      totalQuestions: stats.totalQuestions,
      totalCorrect: stats.totalCorrect,
      accuracy: Math.round((stats.totalCorrect / stats.totalQuestions) * 100)
    }));
    
    res.json({
      totalQuizzes,
      totalQuestions,
      totalCorrect,
      averageScore,
      accuracy: totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
      studyDays,
      consecutiveDays,
      topicProgress: formattedTopicProgress
    });
    
  } catch (error) {
    res.locals.errorCode = 'USER_STATS_FAILED';
    if (req && req.app && req.app.locals && req.app.locals.logger) {
      req.app.locals.logger.error({ event: 'user_stats_failed', requestId: req.requestId || '', message: error && error.message, stack: error && error.stack });
    } else {
      logger.error({ event: 'user_stats_failed', message: error && error.message, stack: error && error.stack });
    }
    res.status(500).json({
      error: '获取用户统计失败',
      message: error.message || '请稍后重试'
    });
  }
});

module.exports = router;
