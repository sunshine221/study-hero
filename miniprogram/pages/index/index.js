Page({
  data: {
    topic: '',
    count: 5
  },
  onTopicInput(e) {
    this.setData({ topic: e.detail.value })
  },
  onCountChange(e) {
    this.setData({ count: e.detail.value })
  },
  onStart() {
    const topic = this.data.topic.trim()
    const count = this.data.count
    if (!topic) {
      wx.showToast({ title: '请先输入主题', icon: 'none' })
      return
    }
    const { post } = require('../../utils/request.js')
    wx.showLoading({ title: '生成中' })
    try { wx.removeStorageSync('pendingSubmit') } catch (_) {}
    post('/api/quiz/generate', { topic, count })
      .then(res => {
        const session = { sessionId: res.sessionId, topic, questions: res.questions }
        wx.setStorageSync('currentSession', session)
        wx.hideLoading()
        wx.navigateTo({ url: '/pages/quiz/quiz' })
      })
      .catch(() => {
        wx.hideLoading()
        wx.showToast({ title: '生成失败', icon: 'none' })
      })
  }
})
