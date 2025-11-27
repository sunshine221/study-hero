const { generateQuizQuestions, generateSummary } = require('../utils/ai')

describe('AI Utils', () => {
  test('generate throws when OpenAI unavailable', async () => {
    const topic = '测试主题'
    const count = 5
    await expect(generateQuizQuestions(topic, count)).rejects.toThrow('生成题目失败')
  })

  test('summary handles lowercase fields', async () => {
    const topic = '测试主题'
    const questions = [
      { questionText: 'Q1', correctAnswer: 'A', explanation: 'E1' },
      { questiontext: 'Q2', correctanswer: 'B', explanation: 'E2' }
    ]
    const answers = [
      { userAnswer: 'A', isCorrect: true },
      { useranswer: 'C', iscorrect: false }
    ]
    const summary = await generateSummary(topic, questions, answers)
    expect(typeof summary).toBe('string')
    expect(summary.length).toBeGreaterThan(0)
  })
})
