const axios = require('axios');

const baseUrl = process.env.AI_BASE_URL || 'https://api.siliconflow.cn/v1';
const apiKey = process.env.AI_API_KEY;
const model = process.env.AI_MODEL || 'Qwen/Qwen2.5-7B-Instruct';

// 不再提供占位题目回退

const generateQuizQuestions = async (topic, count) => {
  const buildPrompt = (c) => `请为"${topic}"主题生成${c}道选择题，每题4个选项，只有1个正确答案。请严格按照以下JSON格式返回：

[
  {
    "questionText": "题目内容",
    "options": ["选项A", "选项B", "选项C", "选项D"],
    "correctAnswer": "A",
    "explanation": "正确答案解析"
  }
]

要求：
1. 题目难度适中，适合普通学习者
2. 选项要有区分度，不能有明显错误选项
3. 解析要详细且准确
4. 只返回JSON数组，不要其他文字说明`;

  const delay = (ms) => new Promise(r => setTimeout(r, ms));
  const parseContentToArray = (text) => {
    const block = (() => {
      const m = text.match(/```json([\s\S]*?)```/i) || text.match(/```([\s\S]*?)```/i);
      return m ? m[1] : text;
    })();
    const start = block.indexOf('[');
    const end = block.lastIndexOf(']');
    const part = start !== -1 && end !== -1 ? block.slice(start, end + 1) : block;
    const cleaned = part.replace(/\uFEFF/g, '').replace(/,\s*(?=[}\]])/g, '');
    let obj;
    try {
      obj = JSON.parse(cleaned);
    } catch (e) {
      const err = new Error('AI返回JSON格式错误');
      err.code = 'AI_JSON_INVALID';
      err.details = e.message;
      throw err;
    }
    const arr = Array.isArray(obj) ? obj : (Array.isArray(obj?.questions) ? obj.questions : Array.isArray(obj?.data) ? obj.data : []);
    if (!Array.isArray(arr) || arr.length === 0) {
      const err = new Error('AI返回JSON不含题目');
      err.code = 'AI_JSON_EMPTY';
      throw err;
    }
    const letter = ['A','B','C','D','E','F'];
    const normalized = arr.map(it => ({
      questionText: it.questionText || it.question || it.title || '',
      options: it.options || it.choices || [],
      correctAnswer: (it.correctAnswer || it.answer || '').toString().trim().toUpperCase(),
      explanation: it.explanation || it.explain || it.analysis || ''
    }));
    for (let i = 0; i < normalized.length; i++) {
      const q = normalized[i];
      if (!q.questionText || !Array.isArray(q.options) || q.options.length < 2 || !q.correctAnswer) {
        const err = new Error('题目数据校验失败');
        err.code = 'AI_JSON_SCHEMA_INVALID';
        err.index = i;
        throw err;
      }
      if (!letter.includes(q.correctAnswer)) {
        const err = new Error('正确答案格式错误');
        err.code = 'AI_JSON_ANSWER_INVALID';
        err.index = i;
        throw err;
      }
    }
    return normalized;
  };
  const callAI = async (c) => {
    const prompt = buildPrompt(c);
    const maxTokens = Math.min(1200, Math.max(300, c * 160));
    const response = await axios.post(`${baseUrl}/chat/completions`, {
      model,
      messages: [
        { role: 'system', content: '你是一个专业的教育内容生成助手，专门生成高质量的学习问答内容。' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.4,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' }
    }, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 20000
    });
    const content = response.data.choices?.[0]?.message?.content || '';
    return parseContentToArray(content);
  };

  try {
    if (!apiKey || process.env.NODE_ENV === 'test') {
      throw new Error('AI_API_KEY未设置或处于测试模式')
    }
    const batchSize = count > 10 ? Math.ceil(count / 2) : count;
    const tasks = [];
    let remaining = count;
    while (remaining > 0) {
      const c = Math.min(batchSize, remaining);
      const runner = (async () => {
        let attempt = 0;
        while (true) {
          try {
            return await callAI(c);
          } catch (err) {
            attempt++;
            if (attempt >= 3) throw err;
            await delay(300 * attempt);
          }
        }
      })();
      tasks.push(runner);
      remaining -= c;
    }
    const results = (await Promise.all(tasks)).flat();
    const trimmed = results.slice(0, count);
    return trimmed;
  } catch (error) {
    console.error('AI生成题目失败:', error && (error.stack || error));
    if (error && /AI_JSON/i.test(String(error.code))) {
      const e = new Error('题目生成失败：AI返回数据格式异常');
      e.code = 'AI_JSON_ERROR';
      throw e;
    }
    throw new Error('生成题目失败，请稍后重试')
  }
};

const generateSummary = async (topic, questions, userAnswers) => {
  const correctCount = userAnswers.filter(answer => (answer.isCorrect || answer.iscorrect)).length;
  const totalCount = questions.length;
  const accuracy = Math.round((correctCount / totalCount) * 100);

  const prompt = `基于用户在"${topic}"主题的学习情况，生成一份详细的知识点总结和学习建议。

学习结果：
- 总题数：${totalCount}
- 正确数：${correctCount}
- 正确率：${accuracy}%

题目和答题情况：
${questions.map((q, i) => {
  const userAnswer = userAnswers[i];
  return `${i + 1}. ${q.questionText}
   用户答案：${userAnswer.userAnswer} (${userAnswer.isCorrect ? '正确' : '错误'})
   正确答案：${q.correctAnswer}
   解析：${q.explanation}`;
}).join('\n\n')}

请生成：
1. 主要知识点总结（3-5点）
2. 学习建议和改进方向
3. 鼓励性评价

请用中文回答，语气友好且专业。`;

  try {
    if (!apiKey || process.env.NODE_ENV === 'test') {
      return `主题：${topic} 学习总结占位。正确率 ${accuracy}%。`
    }
    const response = await axios.post(`${baseUrl}/chat/completions`, {
      model,
      messages: [
        {
          role: 'system',
          content: '你是一个专业的教育顾问，擅长分析学习情况并提供个性化建议。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.5,
      max_tokens: 1000
    }, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    return response.data.choices[0].message.content;
  } catch (error) {
    console.error('AI生成总结失败:', error && (error.response?.data || error.message || error));
    return '继续加油！通过练习可以更好地掌握知识点。';
  }
};

module.exports = {
  generateQuizQuestions,
  generateSummary
};
