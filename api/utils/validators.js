const Joi = require('joi');

const loginSchema = Joi.object({
  code: Joi.string().required()
});

const quizGenerateSchema = Joi.object({
  topic: Joi.string().min(1).max(200).required(),
  count: Joi.number().integer().min(5).max(20).required()
});

const quizSubmitSchema = Joi.object({
  sessionId: Joi.string().uuid().required(),
  answers: Joi.array().items(Joi.object({
    questionId: Joi.string().uuid().required(),
    userAnswer: Joi.string().required()
  })).min(1).required()
});

const validateRequest = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: '参数验证失败',
        details: error.details.map(d => d.message)
      });
    }
    next();
  };
};

module.exports = {
  loginSchema,
  quizGenerateSchema,
  quizSubmitSchema,
  validateRequest
};