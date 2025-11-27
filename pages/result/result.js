const app = getApp()

Page({
  data: {
    sessionId: '',
    score: 0,
    totalScore: 0,
    totalQuestions: 0,
    correctCount: 0,
    accuracy: 0,
    summary: '',
    wrongQuestions: [],
    report: [],
    stars: 0,
    ratingText: ''
  },

  onLoad(options) {
    this.data.sessionId = options.sessionId
    this.data.score = parseInt(options.score) || 0
    this.data.totalQuestions = parseInt(options.totalQuestions) || 0
    this.data.totalScore = this.data.totalQuestions * 10
    this.loadResult()
  },

  async loadResult() {
    app.showLoading('加载结果中...')
    
    try {
      const result = await app.request({
        url: `/quiz/result/${this.data.sessionId}`,
        method: 'GET'
      })

      const answers = Array.isArray(result.answers) ? result.answers : []
      const correctCount = answers.filter(item => item.isCorrect).length
      const accuracy = Math.round((correctCount / this.data.totalQuestions) * 100)
      const wrongQuestions = answers.filter(item => !item.isCorrect)
      const report = answers.map((a, index) => ({
        orderIndex: index + 1,
        questionText: a.questionText || '',
        userAnswer: a.userAnswer,
        correctAnswer: a.correctAnswer,
        isCorrect: !!a.isCorrect
      }))

      const stars = this.computeStars(accuracy)
      const ratingText = this.buildRatingText(accuracy)

      this.setData({
        correctCount,
        accuracy,
        summary: result.summary || '',
        wrongQuestions,
        report,
        stars,
        ratingText
      })
      
    } catch (error) {
      console.error('加载结果失败:', error)
      this.loadLocalReport()
    } finally {
      app.hideLoading()
    }
  },

  loadLocalReport() {
    const local = wx.getStorageSync('lastReport') || null
    if (!local || !Array.isArray(local.answers)) {
      const correctCount = Math.round((this.data.score / this.data.totalScore) * this.data.totalQuestions)
      const accuracy = Math.round((correctCount / this.data.totalQuestions) * 100)
      const stars = this.computeStars(accuracy)
      const ratingText = this.buildRatingText(accuracy)
      this.setData({ correctCount, accuracy, stars, ratingText })
      return
    }
    const answers = local.answers
    const correctCount = answers.filter(it => it.isCorrect).length
    const accuracy = Math.round((correctCount / local.totalQuestions) * 100)
    const report = answers.map((a, idx) => ({
      orderIndex: idx + 1,
      questionText: a.questionText || '',
      userAnswer: a.userAnswer,
      correctAnswer: a.correctAnswer,
      isCorrect: !!a.isCorrect
    }))
    const wrongQuestions = report.filter(r => !r.isCorrect)
    const stars = this.computeStars(accuracy)
    const ratingText = this.buildRatingText(accuracy)
    this.setData({ correctCount, accuracy, report, wrongQuestions, stars, ratingText })
  },

  computeStars(accuracy) {
    if (accuracy >= 90) return 5
    if (accuracy >= 75) return 4
    if (accuracy >= 60) return 3
    if (accuracy >= 40) return 2
    return 1
  },

  buildRatingText(accuracy) {
    if (accuracy >= 90) return '表现优秀，继续保持！'
    if (accuracy >= 75) return '不错，巩固提升更进一步'
    if (accuracy >= 60) return '达标，建议针对薄弱点练习'
    if (accuracy >= 40) return '需加强基础，多做练习'
    return '从基础开始稳步提升'
  },

  

  backToHome() {
    wx.switchTab({
      url: '/pages/index/index'
    })
  },

  viewRecords() {
    wx.switchTab({
      url: '/pages/records/records'
    })
  },

  shareResult() {
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    })
  },

  onShareAppMessage() {
    return {
      title: `我在学习英雄获得了${this.data.score}分，正确率${this.data.accuracy}%！`,
      path: '/pages/index/index',
      imageUrl: ''
    }
  },

  onShareTimeline() {
    return {
      title: `我在学习英雄获得了${this.data.score}分，正确率${this.data.accuracy}%！`,
      query: ''
    }
  }
})
