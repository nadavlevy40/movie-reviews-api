import { Router } from 'express';
import { reviewController } from '../controllers/review.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate';
import { reviewIdParamsSchema, updateReviewSchema } from '../validators/review.validator';

const reviewRouter = Router();

reviewRouter.get('/:id', validate({ params: reviewIdParamsSchema }), reviewController.getById);
reviewRouter.patch(
  '/:id',
  authenticate,
  validate({ params: reviewIdParamsSchema, body: updateReviewSchema }),
  reviewController.update,
);
reviewRouter.delete(
  '/:id',
  authenticate,
  validate({ params: reviewIdParamsSchema }),
  reviewController.remove,
);

export { reviewRouter };
