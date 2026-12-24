import { Router } from 'express';
import { movieController } from '../controllers/movie.controller';
import { reviewController } from '../controllers/review.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate';
import {
  createMovieSchema,
  listMoviesQuerySchema,
  movieIdParamsSchema,
  updateMovieSchema,
} from '../validators/movie.validator';
import {
  createReviewSchema,
  listReviewsQuerySchema,
  movieReviewsParamsSchema,
} from '../validators/review.validator';

const movieRouter = Router();

movieRouter.get('/', validate({ query: listMoviesQuerySchema }), movieController.list);
movieRouter.get('/:id', validate({ params: movieIdParamsSchema }), movieController.getById);
movieRouter.post('/', authenticate, validate({ body: createMovieSchema }), movieController.create);
movieRouter.patch(
  '/:id',
  authenticate,
  validate({ params: movieIdParamsSchema, body: updateMovieSchema }),
  movieController.update,
);
movieRouter.delete(
  '/:id',
  authenticate,
  validate({ params: movieIdParamsSchema }),
  movieController.remove,
);

movieRouter.get(
  '/:movieId/reviews',
  validate({ params: movieReviewsParamsSchema, query: listReviewsQuerySchema }),
  reviewController.listForMovie,
);
movieRouter.post(
  '/:movieId/reviews',
  authenticate,
  validate({ params: movieReviewsParamsSchema, body: createReviewSchema }),
  reviewController.createForMovie,
);

export { movieRouter };
