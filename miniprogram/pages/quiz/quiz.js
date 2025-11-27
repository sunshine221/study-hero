Page({
  data: {
    sessionId: '',
    topic: '',
    questions: [],
    currentIndex: 0,
    total: 0,
    currentQuestion: {},
    answers: [],
    progress: 0,
    selectedKey: '',
    isAnswered: false,
    feedbackType: ''
  },
  // 初始化题目与会话数据，并规范化选项结构
  onLoad() {
    const session = wx.getStorageSync('currentSession') || null
    if (session) {
      const normalize = (q) => {
        const letters = ['A','B','C','D','E','F']
        const opts = Array.isArray(q.options) ? q.options : []
        const mapped = opts.map((t, i) => (typeof t === 'string' ? { key: letters[i] || String.fromCharCode(65 + i), text: t } : t))
        return { ...q, options: mapped }
      }
      const questions = (session.questions || []).map(normalize)
      const first = questions[0] || {}
      this.setData({
        sessionId: session.sessionId,
        topic: session.topic || '',
        questions,
        total: questions.length,
        currentIndex: 0,
        currentQuestion: first,
        progress: 0,
        selectedKey: '',
        isAnswered: false,
        feedbackType: ''
      })
    }
    this._chooseLock = false
    this._nextLock = false
  },
  // 选项点击：前端校验正确/错误，提供视觉反馈与防抖
  onChoose(e) {
    if (this._chooseLock) return
    this._chooseLock = true
    setTimeout(() => { this._chooseLock = false }, 300)

    if (this.data.isAnswered) return
    const value = e.currentTarget.dataset.value
    const q = this.data.currentQuestion || {}
    if (!q || !q.questionId) {
      wx.showToast({ title: '题目数据缺失', icon: 'none' })
      return
    }
    const correct = q.correctAnswer
    const isCorrect = correct ? value === correct : false
    const answer = { questionId: q.questionId, userAnswer: value }
    const answers = this.data.answers.slice()
    answers[this.data.currentIndex] = answer
    this.setData({
      answers,
      selectedKey: value,
      isAnswered: true,
      feedbackType: isCorrect ? 'correct' : 'incorrect'
    })
  },
  // 下一题：校验是否选择、更新进度并防抖；末题写入提交缓存并跳转结果页
  onNext() {
    if (this._nextLock) return
    this._nextLock = true
    setTimeout(() => { this._nextLock = false }, 300)

    if (!this.data.isAnswered) {
      wx.showToast({ title: '请先选择答案', icon: 'none' })
      return
    }
    const nextIndex = this.data.currentIndex + 1
    const total = this.data.total
    if (nextIndex >= total) {
      // 将本次会话的答案写入提交缓存，结果页统一处理提交
      wx.setStorageSync('pendingSubmit', {
        sessionId: this.data.sessionId,
        answers: this.data.answers,
        questions: this.data.questions
      })
      wx.navigateTo({ url: '/pages/result/result' })
      return
    }
    const nextQuestion = this.data.questions[nextIndex]
    const progress = Math.round(((nextIndex) / total) * 100)
    this.setData({
      currentIndex: nextIndex,
      currentQuestion: nextQuestion,
      progress,
      selectedKey: '',
      isAnswered: false,
      feedbackType: ''
    })
  }
})
