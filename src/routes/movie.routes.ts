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

/**
 * @openapi
 * /api/movies:
 *   get:
 *     summary: List movies with search, filtering, sorting, and pagination
 *     tags:
 *       - Movies
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Case-insensitive search across title, description, director, and actors
 *       - in: query
 *         name: genre
 *         schema:
 *           type: string
 *         description: Filter by genre (case-insensitive exact match)
 *       - in: query
 *         name: year
 *         schema:
 *           type: integer
 *         description: Filter by release year
 *       - in: query
 *         name: actor
 *         schema:
 *           type: string
 *         description: Filter by actor name (case-insensitive partial match)
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *           minimum: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *           minimum: 1
 *           maximum: 100
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [createdAt, releaseYear, title]
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: Paginated list of movies
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaginatedMoviesResponse'
 *       400:
 *         description: Invalid query parameters
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
movieRouter.get('/', validate({ query: listMoviesQuerySchema }), movieController.list);

/**
 * @openapi
 * /api/movies/{id}:
 *   get:
 *     summary: Get a single movie by ID with computed reviewCount and averageRating
 *     tags:
 *       - Movies
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: MongoDB ObjectId of the movie
 *     responses:
 *       200:
 *         description: Movie details with aggregated review statistics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [movie]
 *               properties:
 *                 movie:
 *                   $ref: '#/components/schemas/MovieWithStats'
 *       400:
 *         description: Invalid movie ID format
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Movie not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
movieRouter.get('/:id', validate({ params: movieIdParamsSchema }), movieController.getById);

/**
 * @openapi
 * /api/movies:
 *   post:
 *     summary: Create a new movie
 *     tags:
 *       - Movies
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateMovieInput'
 *     responses:
 *       201:
 *         description: Movie created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [movie]
 *               properties:
 *                 movie:
 *                   $ref: '#/components/schemas/Movie'
 *       400:
 *         description: Validation error (including missing or empty actors)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
movieRouter.post('/', authenticate, validate({ body: createMovieSchema }), movieController.create);

/**
 * @openapi
 * /api/movies/{id}:
 *   patch:
 *     summary: Update an existing movie (owner or admin only)
 *     tags:
 *       - Movies
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateMovieInput'
 *     responses:
 *       200:
 *         description: Movie updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [movie]
 *               properties:
 *                 movie:
 *                   $ref: '#/components/schemas/Movie'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (not owner or admin)
 *       404:
 *         description: Movie not found
 */
movieRouter.patch(
  '/:id',
  authenticate,
  validate({ params: movieIdParamsSchema, body: updateMovieSchema }),
  movieController.update,
);

/**
 * @openapi
 * /api/movies/{id}:
 *   delete:
 *     summary: Delete a movie and cascade delete all of its reviews (owner or admin only)
 *     tags:
 *       - Movies
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Movie and associated reviews deleted
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (not owner or admin)
 *       404:
 *         description: Movie not found
 */
movieRouter.delete(
  '/:id',
  authenticate,
  validate({ params: movieIdParamsSchema }),
  movieController.remove,
);

/**
 * @openapi
 * /api/movies/{movieId}/reviews:
 *   get:
 *     summary: List paginated reviews for a specific movie
 *     tags:
 *       - Reviews
 *     parameters:
 *       - in: path
 *         name: movieId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *           minimum: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *           minimum: 1
 *           maximum: 100
 *     responses:
 *       200:
 *         description: Paginated list of reviews
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaginatedReviewsResponse'
 *       400:
 *         description: Invalid movieId or query parameters
 *       404:
 *         description: Movie not found
 */
movieRouter.get(
  '/:movieId/reviews',
  validate({ params: movieReviewsParamsSchema, query: listReviewsQuerySchema }),
  reviewController.listForMovie,
);

/**
 * @openapi
 * /api/movies/{movieId}/reviews:
 *   post:
 *     summary: Create a review for a movie (1 review per user per movie)
 *     tags:
 *       - Reviews
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: movieId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateReviewInput'
 *     responses:
 *       201:
 *         description: Review created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [review]
 *               properties:
 *                 review:
 *                   $ref: '#/components/schemas/Review'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Movie not found
 *       409:
 *         description: Conflict (user already reviewed this movie)
 */
movieRouter.post(
  '/:movieId/reviews',
  authenticate,
  validate({ params: movieReviewsParamsSchema, body: createReviewSchema }),
  reviewController.createForMovie,
);

export { movieRouter };
