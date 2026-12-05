const { z } = require('zod');

const formatErrors = (error) =>
  error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));

const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: formatErrors(result.error),
    });
  }
  req[source] = result.data;
  next();
};

module.exports = { validate, z };