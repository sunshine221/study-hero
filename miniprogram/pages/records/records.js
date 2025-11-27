const { get } = require('../../utils/request.js')

Page({
  data: {
    list: []
  },
  onShow() {
    get('/api/quiz/history').then(res => {
      const list = Array.isArray(res) ? res : (res.items || [])
      this.setData({ list })
    }).catch(() => {})
  }
})
