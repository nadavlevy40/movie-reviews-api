import { Router } from 'express';
import { movieController } from '../controllers/movie.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate';
import {
  createMovieSchema,
  listMoviesQuerySchema,
  movieIdParamsSchema,
  updateMovieSchema,
} from '../validators/movie.validator';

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

export { movieRouter };
