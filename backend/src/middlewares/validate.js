import { ValidationError } from '../utils/errors.js';

/**
 * Zod-powered validator. Pass an object of { body?, query?, params? } schemas.
 * On success, the parsed (typed + coerced) values replace the raw req fields.
 * On failure, a 400 is returned with a flattened error map.
 */
export const validate = (schemas) => (req, _res, next) => {
  try {
    for (const key of ['body', 'query', 'params']) {
      if (schemas[key]) {
        const parsed = schemas[key].safeParse(req[key]);
        if (!parsed.success) {
          return next(new ValidationError(parsed.error.flatten().fieldErrors));
        }
        req[key] = parsed.data;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
};
