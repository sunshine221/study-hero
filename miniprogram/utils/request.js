function resolveBaseUrl() {
  try {
    const override = wx.getStorageSync('API_BASE_URL') || ''
    if (override) return override
    const app = getApp && getApp()
    const fromApp = app && app.globalData && app.globalData.apiBaseUrl
    if (fromApp) return fromApp
  } catch (_) {}
  return 'http://localhost:3001'
}

function joinUrl(base, url) {
  if (/^https?:\/\//i.test(url)) return url
  return base.replace(/\/$/, '') + '/' + url.replace(/^\//, '')
}

let tokenPromise = null

function doLogin() {
  return new Promise((resolve, reject) => {
    const base = resolveBaseUrl()
    wx.login({
      success: (res) => {
        const code = res && res.code || ''
        if (!code) {
          reject(new Error('NO_CODE'))
          return
        }
        wx.request({
          url: joinUrl(base, '/api/auth/login'),
          method: 'POST',
          data: { code },
          header: { 'Content-Type': 'application/json' },
          timeout: 10000,
          success: (resp) => {
            if (resp.statusCode >= 200 && resp.statusCode < 300 && resp.data && resp.data.token) {
              const t = resp.data.token
              try { wx.setStorageSync('token', t) } catch (_) {}
              resolve(t)
            } else {
              reject(new Error('LOGIN_FAILED'))
            }
          },
          fail: (e) => {
            reject(new Error(e && e.errMsg || 'LOGIN_NETWORK_ERROR'))
          }
        })
      },
      fail: (e) => {
        reject(new Error(e && e.errMsg || 'LOGIN_ERROR'))
      }
    })
  })
}

function ensureToken() {
  const existing = wx.getStorageSync('token') || ''
  if (existing) return Promise.resolve(existing)
  if (!tokenPromise) tokenPromise = doLogin().finally(() => { tokenPromise = null })
  return tokenPromise
}

function request(method, url, data = {}) {
  return new Promise((resolve, reject) => {
    const base = resolveBaseUrl()
    const fullUrl = joinUrl(base, url)
    const maxRetries = Number(wx.getStorageSync('API_MAX_RETRIES') || 2)
    const isAuthUrl = /\/api\/auth\/login$/.test(url)

    const runWithHeaders = () => {
      const token = wx.getStorageSync('token') || ''
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
      const tryOnce = (attempt) => {
        const isLong = /\/api\/quiz\/(generate|submit)$/.test(url)
        const reqTimeout = isLong ? Number(wx.getStorageSync('API_TIMEOUT_LONG') || 30000) : Number(wx.getStorageSync('API_TIMEOUT') || 10000)
        wx.request({
          url: fullUrl,
          method,
          data,
          header: headers,
          timeout: reqTimeout,
          success: (res) => {
            const status = res.statusCode
            if (status >= 200 && status < 300) {
              resolve(res.data)
            } else if ((status === 401 || status === 403) && !isAuthUrl) {
              try { wx.removeStorageSync('token') } catch (_) {}
              ensureToken().then(() => {
                runWithHeaders()
              }).catch(() => {
                const err = { statusCode: status, data: res.data, headers: res.header || {}, url: fullUrl, method }
                console.warn('API错误', err)
                reject(err)
              })
            } else if (status >= 500 && attempt < maxRetries) {
              const delay = Math.min(2000, 500 * (attempt + 1))
              setTimeout(() => tryOnce(attempt + 1), delay)
            } else {
              const err = { statusCode: status, data: res.data, headers: res.header || {}, url: fullUrl, method }
              console.warn('API错误', err)
              reject(err)
            }
          },
          fail: (err) => {
            const e = { network: true, errMsg: err.errMsg, url: fullUrl, method }
            console.error('网络错误', e)
            if (attempt < maxRetries) {
              const delay = Math.min(2000, 500 * (attempt + 1))
              setTimeout(() => tryOnce(attempt + 1), delay)
            } else {
              reject(e)
            }
          }
        })
      }
      tryOnce(0)
    }

    if (isAuthUrl) {
      runWithHeaders()
    } else {
      const current = wx.getStorageSync('token') || ''
      if (current) {
        runWithHeaders()
      } else {
        ensureToken().then(() => runWithHeaders()).catch(() => runWithHeaders())
      }
    }
  })
}

function get(url, params = {}) {
  return request('GET', url, params)
}

function post(url, data = {}) {
  return request('POST', url, data)
}

module.exports = { get, post }
