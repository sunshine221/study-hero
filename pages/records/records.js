const app = getApp()

Page({
  data: {
    totalQuizzes: 0,
    avgAccuracy: 0,
    totalTopics: 0,
    topicStats: [],
    records: [],
    selectedMonth: '',
    currentPage: 1,
    pageSize: 20,
    hasMore: true
  },

  async onLoad() {
    const currentDate = new Date()
    const currentMonth = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`
    
    this.setData({
      selectedMonth: currentMonth
    })
    
    await this.loadStats()
    await this.loadRecords()
  },

  async onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 1
      })
    }
  },

  async loadStats() {
    try {
      const stats = await app.request({
        url: '/user/stats',
        method: 'GET'
      })
      
      this.setData({
        totalQuizzes: stats.totalQuizzes || 0,
        avgAccuracy: stats.accuracy || 0,
        totalTopics: stats.totalTopics || 0,
        topicStats: stats.topicStats || []
      })
    } catch (error) {
      console.error('加载统计数据失败:', error)
    }
  },

  async loadRecords() {
    if (!this.data.hasMore && this.data.currentPage > 1) return
    
    app.showLoading('加载中...')
    
    try {
      const records = await app.request({
        url: '/quiz/history',
        method: 'GET',
        data: {
          month: this.data.selectedMonth,
          page: this.data.currentPage,
          pageSize: this.data.pageSize
        }
      })
      
      const formattedRecords = records.map(item => ({
        ...item,
        formattedTime: this.formatTime(item.endTime),
        accuracy: Math.round((item.correctAnswers / item.totalQuestions) * 100)
      }))
      
      if (this.data.currentPage === 1) {
        this.setData({
          records: formattedRecords,
          hasMore: records.length === this.data.pageSize
        })
      } else {
        this.setData({
          records: [...this.data.records, ...formattedRecords],
          hasMore: records.length === this.data.pageSize
        })
      }
    } catch (error) {
      console.error('加载学习记录失败:', error)
      app.showToast('加载失败')
    } finally {
      app.hideLoading()
    }
  },

  async onMonthChange(e) {
    const selectedMonth = e.detail.value
    this.setData({
      selectedMonth,
      currentPage: 1,
      hasMore: true
    })
    
    await this.loadRecords()
  },

  formatTime(timestamp) {
    const date = new Date(timestamp)
    const now = new Date()
    const diff = now - date
    
    if (diff < 60000) {
      return '刚刚'
    } else if (diff < 3600000) {
      return `${Math.floor(diff / 60000)}分钟前`
    } else if (diff < 86400000) {
      return `${Math.floor(diff / 3600000)}小时前`
    } else if (diff < 604800000) {
      return `${Math.floor(diff / 86400000)}天前`
    } else {
      return `${date.getMonth() + 1}月${date.getDate()}日`
    }
  },

  onReachBottom() {
    if (this.data.hasMore) {
      this.setData({
        currentPage: this.data.currentPage + 1
      })
      this.loadRecords()
    }
  },

  backToHome() {
    wx.switchTab({
      url: '/pages/index/index'
    })
  }
})