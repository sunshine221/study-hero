const app = getApp()

Page({
  data: {
    userInfo: null,
    topic: '',
    questionCount: 5,
    stats: {
      totalQuizzes: 0,
      accuracy: 0,
      streakDays: 0
    },
    quickTopics: [
      'JavaScript基础',
      'HTML/CSS',
      'React入门',
      'Vue.js',
      'Node.js',
      '数据结构',
      '算法基础',
      '计算机网络'
    ],
    lastTopic: ''
  },

  async onLoad() {
    this.loadUserInfo()
    this.loadStats()
    this.loadLastTopic()
  },

  async onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 0
      })
    }
  },

  loadUserInfo() {
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo) {
      this.setData({ userInfo })
    } else {
      this.login()
    }
  },

  async login() {
    try {
      const result = await app.login()
      this.setData({
        userInfo: result.user
      })
    } catch (error) {
      app.showToast('登录失败，请重试')
    }
  },

  async loadStats() {
    try {
      const stats = await app.request({
        url: '/user/stats',
        method: 'GET'
      })
      this.setData({ stats })
    } catch (error) {
      console.error('加载统计失败:', error)
    }
  },

  loadLastTopic() {
    const lastTopic = wx.getStorageSync('lastTopic')
    if (lastTopic) {
      this.setData({ lastTopic })
    }
  },

  onTopicInput(e) {
    this.setData({
      topic: e.detail.value
    })
  },

  onCountChange(e) {
    this.setData({
      questionCount: e.detail.value
    })
  },

  selectQuickTopic(e) {
    const topic = e.currentTarget.dataset.topic
    this.setData({ topic })
  },

  async startQuiz() {
    if (!this.data.topic.trim()) {
      app.showToast('请输入学习主题')
      return
    }

    if (!this.data.userInfo) {
      app.showToast('请先登录')
      return
    }

    app.showLoading('正在生成题目...')
    
    try {
      const result = await app.request({
        url: '/quiz/generate',
        method: 'POST',
        data: {
          topic: this.data.topic,
          count: this.data.questionCount
        }
      })

      wx.setStorageSync('lastTopic', this.data.topic)
      wx.setStorageSync('currentQuiz', result)
      
      wx.navigateTo({
        url: `/pages/quiz/quiz?sessionId=${result.sessionId}`
      })
    } catch (error) {
      app.showToast('生成题目失败，请重试')
      console.error('生成题目失败:', error)
    } finally {
      app.hideLoading()
    }
  },

  continueLastTopic() {
    if (this.data.lastTopic) {
      this.setData({ topic: this.data.lastTopic })
      this.startQuiz()
    }
  }
