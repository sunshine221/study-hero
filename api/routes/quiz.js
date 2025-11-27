const express = require('express');
const crypto = require('crypto');
const { supabaseAdmin } = require('../config/supabase');
const { logger } = require('../utils/logger');
const { generateQuizQuestions, generateSummary } = require('../utils/ai');
const { quizGenerateSchema, quizSubmitSchema, validateRequest } = require('../utils/validators');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const generateUUID = () => {
  return crypto.randomUUID();
};

router.post('/generate', authenticateToken, validateRequest(quizGenerateSchema), async (req, res) => {
  try {
    const { topic, count } = req.body;
    const userId = req.user.openid;

    if (!process.env.AI_API_KEY) {
      return res.status(503).json({ error: 'AI服务未配置', message: '请设置AI_API_KEY环境变量' });
    }
    if (!supabaseAdmin) {
      return res.status(503).json({ error: '数据库未配置', message: '请设置SUPABASE_URL与服务密钥' });
    }

    const raw = await generateQuizQuestions(topic, count);

    const letter = ['A','B','C','D','E','F'];
    const questions = raw.map((q) => {
      const opts = Array.isArray(q.options) ? q.options : [];
      const mapped = opts.map((t, i) => ({ key: letter[i] || String.fromCharCode(65 + i), text: t }));
      return {
        questionText: q.questionText,
        options: mapped,
        correctAnswer: (q.correctAnswer || '').toString().trim().toUpperCase(),
        explanation: q.explanation || ''
      };
    });

    const sessionId = generateUUID();

    const { data: session, error: sessionError } = await supabaseAdmin
      .from('quiz_sessions')
      .insert({
        sessionid: sessionId,
        openid: userId,
        topic,
        totalquestions: count,
        correctanswers: 0,
        score: 0,
        starttime: new Date().toISOString(),
        status: 'in_progress'
      })
      .select()
      .single();
    
    if (sessionError) {
      throw new Error('创建答题会话失败');
    }
    
    const questionRecords = questions.map((q, index) => ({
      questionid: generateUUID(),
      sessionid: sessionId,
      questiontext: q.questionText,
      options: q.options,
      correctanswer: q.correctAnswer,
      explanation: q.explanation,
      orderindex: index + 1
    }));
    
    const { error: questionsError } = await supabaseAdmin
      .from('questions')
      .insert(questionRecords);
    
    if (questionsError) {
      throw new Error('保存题目失败');
    }
    
    const formattedQuestions = questionRecords.map(q => ({
      questionId: q.questionid,
      questionText: q.questiontext,
      options: q.options,
      correctAnswer: q.correctanswer,
      explanation: q.explanation,
      orderIndex: q.orderindex
    }));
    
    res.json({
      sessionId,
      questions: formattedQuestions
    });
    
  } catch (error) {
    const isJSONErr = /AI_JSON/i.test(String(error && (error.code || error.message)));
    res.locals.errorCode = isJSONErr ? 'AI_JSON_ERROR' : 'QUIZ_GENERATE_FAILED';
    const payload = { event: 'quiz_generate_failed', requestId: req.requestId || '', message: error && error.message, stack: error && error.stack };
    if (req && req.app && req.app.locals && req.app.locals.logger) {
      req.app.locals.logger.error(payload);
    } else {
      logger.error(payload);
    }
    const isAI = /AI|axios|chat\/completions/i.test(String(error && error.message)) || isJSONErr;
    const status = isAI ? 503 : 500;
    res.status(status).json({
      error: '生成题目失败',
      message: isJSONErr ? 'AI返回数据格式异常，请稍后重试或减少题目数' : (error.message || '请稍后重试')
    });
  }
});

router.post('/submit', authenticateToken, validateRequest(quizSubmitSchema), async (req, res) => {
  try {
    const { sessionId, answers } = req.body;
    const userId = req.user.openid;
    
    const { data: session, error: sessionError } = await supabaseAdmin
      .from('quiz_sessions')
      .select('*')
      .eq('sessionid', sessionId)
      .eq('openid', userId)
      .single();
    
    if (sessionError || !session) {
      return res.status(404).json({ error: '答题会话不存在' });
    }
    
    if (session.status !== 'in_progress') {
      return res.status(400).json({ error: '答题会话已结束' });
    }
    
    const { data: questions, error: questionsError } = await supabaseAdmin
      .from('questions')
      .select('*')
      .eq('sessionid', sessionId)
      .order('orderindex', { ascending: true });
    
    if (questionsError || !questions) {
      throw new Error('获取题目失败');
    }
    
    const answerRecords = answers.map((answer, index) => {
      const question = questions.find(q => q.questionid === answer.questionId);
      if (!question) {
        throw new Error(`题目${answer.questionId}不存在`);
      }
      
      return {
        answerid: generateUUID(),
        sessionid: sessionId,
        questionid: answer.questionId,
        useranswer: answer.userAnswer,
        iscorrect: answer.userAnswer === question.correctanswer,
        answertime: new Date().toISOString()
      };
    });
    
    const { error: answersError } = await supabaseAdmin
      .from('answers')
      .insert(answerRecords);
    
    if (answersError) {
      throw new Error('保存答案失败');
    }
    
    const correctCount = answerRecords.filter(a => a.iscorrect).length;
    const score = Math.round((correctCount / questions.length) * 100);
    
    const { error: updateError } = await supabaseAdmin
      .from('quiz_sessions')
      .update({
        correctanswers: correctCount,
        score,
        endtime: new Date().toISOString(),
        status: 'completed'
      })
      .eq('sessionid', sessionId);
    
    if (updateError) {
      throw new Error('更新答题结果失败');
    }
    
    const summary = await generateSummary(session.topic, questions, answerRecords);
    
    res.json({
      score,
      correctCount,
      totalCount: questions.length,
      summary
    });
    
  } catch (error) {
    res.locals.errorCode = 'QUIZ_SUBMIT_FAILED';
    if (req && req.app && req.app.locals && req.app.locals.logger) {
      req.app.locals.logger.error({ event: 'quiz_submit_failed', requestId: req.requestId || '', message: error && error.message, stack: error && error.stack });
    } else {
      logger.error({ event: 'quiz_submit_failed', message: error && error.message, stack: error && error.stack });
    }
    res.status(500).json({
      error: '提交答案失败',
      message: error.message || '请稍后重试'
    });
  }
});

router.get('/result/:sessionId', authenticateToken, async (req, res) => {
  try {
    const sessionId = req.params.sessionId;
    const userId = req.user.openid;

    if (!supabaseAdmin) {
      return res.status(503).json({ error: '数据库未配置', message: '请设置SUPABASE环境变量' });
    }

    const { data: session, error: sessionError } = await supabaseAdmin
      .from('quiz_sessions')
      .select('*')
      .eq('sessionid', sessionId)
      .eq('openid', userId)
      .single();

    if (sessionError || !session) {
      return res.status(404).json({ error: '答题会话不存在' });
    }

    const { data: questions, error: qErr } = await supabaseAdmin
      .from('questions')
      .select('*')
      .eq('sessionid', sessionId)
      .order('orderindex', { ascending: true });
    if (qErr) {
      throw new Error('获取题目失败');
    }

    const { data: answers, error: aErr } = await supabaseAdmin
      .from('answers')
      .select('*')
      .eq('sessionid', sessionId)
      .order('answertime', { ascending: true });
    if (aErr) {
      throw new Error('获取答案失败');
    }

    const merged = questions.map((q, i) => {
      const a = answers.find(x => x.questionid === q.questionid) || {};
      return {
        orderIndex: q.orderindex,
        questionText: q.questiontext,
        correctAnswer: q.correctanswer,
        userAnswer: a.useranswer || null,
        isCorrect: typeof a.iscorrect === 'boolean' ? a.iscorrect : (a.useranswer ? a.useranswer === q.correctanswer : null),
        explanation: q.explanation
      };
    });

    const correctCount = merged.filter(m => m.isCorrect).length;
    res.json({
      answers: merged,
      correctCount,
      totalCount: questions.length,
      summary: session.summary || ''
    });
  } catch (error) {
    res.locals.errorCode = 'QUIZ_RESULT_FAILED';
    if (req && req.app && req.app.locals && req.app.locals.logger) {
      req.app.locals.logger.error({ event: 'quiz_result_failed', requestId: req.requestId || '', message: error && error.message, stack: error && error.stack });
    } else {
      logger.error({ event: 'quiz_result_failed', message: error && error.message, stack: error && error.stack });
    }
    res.status(500).json({ error: '获取结果失败', message: error.message || '请稍后重试' });
  }
});

router.get('/history', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.openid;
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;
    
    const { data: sessions, error } = await supabaseAdmin
      .from('quiz_sessions')
      .select(`
        sessionid,
        topic,
        totalquestions,
        correctanswers,
        score,
        starttime,
        endtime,
        status
      `)
      .eq('openid', userId)
      .eq('status', 'completed')
      .order('starttime', { ascending: false })
      .range(offset, offset + limit - 1);
    
    if (error) {
      throw new Error('获取学习记录失败');
    }
    
    const { count, error: countError } = await supabaseAdmin
      .from('quiz_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('openid', userId)
      .eq('status', 'completed');
    
    if (countError) {
      throw new Error('获取记录总数失败');
    }
    
    const formattedSessions = sessions.map(session => ({
      sessionId: session.sessionid,
      topic: session.topic,
      totalQuestions: session.totalquestions,
      correctAnswers: session.correctanswers,
      score: session.score,
      startTime: session.starttime,
      endTime: session.endtime,
      duration: session.endtime ? 
        Math.floor((new Date(session.endtime) - new Date(session.starttime)) / 1000) : null
    }));
    
    res.json({
      sessions: formattedSessions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit)
      }
    });
    
  } catch (error) {
    res.locals.errorCode = 'QUIZ_HISTORY_FAILED';
    if (req && req.app && req.app.locals && req.app.locals.logger) {
      req.app.locals.logger.error({ event: 'quiz_history_failed', requestId: req.requestId || '', message: error && error.message, stack: error && error.stack });
    } else {
      logger.error({ event: 'quiz_history_failed', message: error && error.message, stack: error && error.stack });
    }
    res.status(500).json({
      error: '获取学习记录失败',
      message: error.message || '请稍后重试'
    });
  }
});

module.exports = router;
