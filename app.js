App({
  globalData: {
    userInfo: null,
    token: null,
    baseUrl: 'http://localhost:3001/api'
  },
  _loginPromise: null,

  onLaunch() {
    console.log('学习英雄小程序启动')
    this.checkLogin()
  },

  checkLogin() {
    const token = wx.getStorageSync('token')
    if (token) {
      this.globalData.token = token
    }
  },

  async login() {
    return new Promise((resolve, reject) => {
      wx.login({
        success: async (res) => {
          if (res.code) {
            try {
              const result = await this.request({
                url: '/auth/login',
                method: 'POST',
                data: { code: res.code }
              })
              
              this.globalData.token = result.token
              this.globalData.userInfo = result.user
              wx.setStorageSync('token', result.token)
              wx.setStorageSync('userInfo', result.user)
              
              resolve(result)
            } catch (error) {
              reject(error)
            }
          } else {
            reject(new Error('登录失败'))
          }
        },
        fail: reject
      })
    })
  },

  request(options) {
    const isAuth = /\/auth\/login$/.test(options.url || '')
    const once = (retry) => new Promise((resolve, reject) => {
      wx.request({
        url: this.globalData.baseUrl + options.url,
        method: options.method || 'GET',
        data: options.data || {},
        header: {
          'Content-Type': 'application/json',
          'Authorization': this.globalData.token ? `Bearer ${this.globalData.token}` : ''
        },
        success: (res) => {
          const code = res.statusCode
          if (code >= 200 && code < 300) {
            resolve(res.data)
          } else if ((code === 401 || code === 403) && !isAuth && !retry) {
            try { wx.removeStorageSync('token') } catch (_) {}
            this.globalData.token = null
            const ensure = this._loginPromise || (this._loginPromise = this.login().finally(() => { this._loginPromise = null }))
            ensure.then(() => {
              once(true).then(resolve).catch(reject)
            }).catch(() => {
              reject(new Error(res.data && res.data.message || '未授权'))
            })
          } else {
            reject(new Error(res.data && res.data.message || '请求失败'))
          }
        },
        fail: reject
      })
    })
    if (!this.globalData.token && !isAuth) {
      const ensure = this._loginPromise || (this._loginPromise = this.login().finally(() => { this._loginPromise = null }))
      return ensure.then(() => once(false))
    }
    return once(false)
  },

  showToast(title, icon = 'none') {
    wx.showToast({
      title,
      icon,
      duration: 2000
    })
  },

  showLoading(title = '加载中...') {
    wx.showLoading({
      title,
      mask: true
    })
  },

  hideLoading() {
    wx.hideLoading()
  }
})
