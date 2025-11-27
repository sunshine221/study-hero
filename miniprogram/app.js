const { post } = require('./utils/request.js')

App({
  globalData: {
    token: '',
    user: null,
    apiBaseUrl: ''
  },
  onLaunch() {
    try {
      const override = wx.getStorageSync('API_BASE_URL') || ''
      if (override) {
        this.globalData.apiBaseUrl = override
      } else {
        const info = wx.getAccountInfoSync && wx.getAccountInfoSync()
        const env = info && info.miniProgram && info.miniProgram.envVersion || 'develop'
        this.globalData.apiBaseUrl = env === 'develop' ? 'http://localhost:3001' : ''
      }
    } catch (_) {}
    const run = (attempt) => {
      wx.login({
        success: (res) => {
          const code = res.code
          if (!code) {
            if (attempt < 2) {
              const d = Math.min(2000, 500 * (attempt + 1))
              setTimeout(() => run(attempt + 1), d)
            }
            return
          }
          post('/api/auth/login', { code }).then(data => {
            const token = data.token || ''
            this.globalData.token = token
            this.globalData.user = data.user || null
            wx.setStorageSync('token', token)
          }).catch(() => {
            if (attempt < 2) {
              const d = Math.min(2000, 500 * (attempt + 1))
              setTimeout(() => run(attempt + 1), d)
            }
          })
        },
        fail: () => {
          if (attempt < 2) {
            const d = Math.min(2000, 500 * (attempt + 1))
            setTimeout(() => run(attempt + 1), d)
          }
        }
      })
    }
    run(0)
  }
  ,onError(err) {
    try {
      const sys = wx.getSystemInfoSync && wx.getSystemInfoSync()
      const acc = wx.getAccountInfoSync && wx.getAccountInfoSync()
      const log = {
        time: Date.now(),
        message: typeof err === 'string' ? err : (err && err.message) || '',
        stack: err && err.stack || '',
        system: sys || {},
        account: acc || {}
      }
      const prev = wx.getStorageSync('errorLogs') || []
      prev.push(log)
      wx.setStorageSync('errorLogs', prev)
      console.error('AppError', log)
    } catch (_) {}
  }
})
