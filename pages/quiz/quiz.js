const app = getApp()

Page({
  data: {
    sessionId: '',
    questions: [],
    currentQuestionIndex: 0,
    currentQuestion: null,
    selectedAnswer: '',
    showResult: false,
    score: 0,
    totalQuestions: 0,
    progressPercent: 0,
    isLastQuestion: false,
    answers: [],
    feedbackType: ''
  },

  onLoad(options) {
    this.data.sessionId = options.sessionId
    this.loadQuizData()
  },

  loadQuizData() {
    const quizData = wx.getStorageSync('currentQuiz')
    if (!quizData || !quizData.questions) {
      app.showToast('题目数据加载失败')
      wx.navigateBack()
      return
    }

    const questions = quizData.questions
    this.setData({
      questions,
      totalQuestions: questions.length,
      currentQuestion: questions[0],
      progressPercent: Math.round((1 / questions.length) * 100)
    })
  },

  selectOption(e) {
    if (this.data.showResult) return
    const option = e.currentTarget.dataset.option
    const key = option.key
    this.setData({ selectedAnswer: key })

    const currentQuestion = this.data.currentQuestion
    if (!currentQuestion || !currentQuestion.correctAnswer) {
      app.showToast('题目数据不完整')
      return
    }

    const isCorrect = key === currentQuestion.correctAnswer
    const gain = isCorrect ? (currentQuestion.score || 10) : 0

    const newAnswer = {
      questionId: currentQuestion.questionId,
      userAnswer: key,
      isCorrect,
      score: gain,
      correctAnswer: currentQuestion.correctAnswer,
      questionText: currentQuestion.questionText
    }

    const answers = this.data.answers.slice()
    answers[this.data.currentQuestionIndex] = newAnswer

    this.setData({
      answers,
      showResult: true,
      score: this.data.score + gain,
      feedbackType: isCorrect ? 'correct' : 'incorrect'
    })
  },

  async submitAnswer() {
    if (!this.data.selectedAnswer) {
      app.showToast('请选择答案')
      return
    }

    const currentQuestion = this.data.currentQuestion
    const isCorrect = this.data.selectedAnswer === currentQuestion.correctAnswer
    const gain = isCorrect ? (currentQuestion.score || 10) : 0

    const newAnswer = {
      questionId: currentQuestion.questionId,
      userAnswer: this.data.selectedAnswer,
      isCorrect,
      score: gain,
      correctAnswer: currentQuestion.correctAnswer,
      questionText: currentQuestion.questionText
    }

    const answers = this.data.answers.slice()
    answers[this.data.currentQuestionIndex] = newAnswer

    this.setData({
      answers,
      showResult: true,
      score: this.data.score + gain,
      feedbackType: isCorrect ? 'correct' : 'incorrect'
    })
  },

  nextQuestion() {
    if (this.data.isLastQuestion) {
      this.finishQuiz()
    } else {
      const nextIndex = this.data.currentQuestionIndex + 1
      const nextQuestion = this.data.questions[nextIndex]
      
      this.setData({
        currentQuestionIndex: nextIndex,
        currentQuestion: nextQuestion,
        selectedAnswer: '',
        showResult: false,
        progressPercent: Math.round(((nextIndex + 1) / this.data.totalQuestions) * 100),
        isLastQuestion: nextIndex === this.data.questions.length - 1
      })
    }
  },

  async finishQuiz() {
    app.showLoading('正在提交答案...')
    
    try {
      const result = await app.request({
        url: '/quiz/submit',
        method: 'POST',
        data: {
          sessionId: this.data.sessionId,
          answers: this.data.answers
        }
      })

      wx.setStorageSync('lastReport', {
        sessionId: this.data.sessionId,
        answers: this.data.answers,
        totalQuestions: this.data.totalQuestions
      })
      wx.removeStorageSync('currentQuiz')
      
      wx.redirectTo({
        url: `/pages/result/result?sessionId=${this.data.sessionId}&score=${this.data.score}&totalQuestions=${this.data.totalQuestions}`
      })
    } catch (error) {
      app.showToast('提交答案失败')
      console.error('提交答案失败:', error)
    } finally {
      app.hideLoading()
    }
  }
})
