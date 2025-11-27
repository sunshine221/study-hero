const { post, get } = require('../../utils/request.js')

Page({
  data: {
    score: 0,
    correctCount: 0,
    summary: '',
    duration: '',
    wrongList: []
  },
  onLoad() {
    const pending = wx.getStorageSync('pendingSubmit') || null
    if (!pending) return
    // 提交答案，并在成功后清理提交缓存，避免重复提交导致会话结束错误
    post('/api/quiz/submit', { sessionId: pending.sessionId, answers: pending.answers })
      .then(res => {
        const wrong = []
        const questions = pending.questions || []
        const map = {}
        pending.answers.forEach(a => { map[a.questionId] = a.userAnswer })
        questions.forEach(q => {
          const ua = map[q.questionId]
          if (ua && ua !== q.correctAnswer) {
            wrong.push({ id: q.questionId, questionText: q.questionText, userAnswer: ua, correctAnswer: q.correctAnswer })
          }
        })
        this.setData({
          score: res.score || 0,
          correctCount: res.correctCount || 0,
          summary: res.summary || '',
          duration: res.duration || '',
          wrongList: wrong
        })
        
        try { wx.removeStorageSync('pendingSubmit') } catch (_) {}
      })
      .catch(async (err) => {
        // 接口返回400且错误为“答题会话已结束”，尝试拉取已有结果并给出友好提示
        const code = err && err.statusCode
        const message = err && err.data && (err.data.error || err.data.message)
        if (code === 400 && /会话已结束/.test(String(message))) {
          wx.showToast({ title: '会话已结束，显示已保存结果', icon: 'none' })
          try {
            const res = await get(`/api/quiz/result/${pending.sessionId}`)
            const wrong = []
            const questions = pending.questions || []
            const map = {}
            pending.answers.forEach(a => { map[a.questionId] = a.userAnswer })
            questions.forEach(q => {
              const ua = map[q.questionId]
              if (ua && ua !== q.correctAnswer) {
                wrong.push({ id: q.questionId, questionText: q.questionText, userAnswer: ua, correctAnswer: q.correctAnswer })
              }
            })
            this.setData({
              score: res.score || 0,
              correctCount: res.correctCount || 0,
              summary: res.summary || '',
              duration: res.duration || '',
              wrongList: wrong
            })
            
          } catch (e) {
            wx.showToast({ title: '加载结果失败', icon: 'none' })
          }
        } else {
          wx.showToast({ title: '提交失败，请稍后重试', icon: 'none' })
        }
      })
  },
  
  onBackHome() {
    wx.reLaunch({ url: '/pages/index/index' })
  }
})
