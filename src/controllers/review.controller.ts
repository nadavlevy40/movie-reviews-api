import { Request, Response } from 'express';
import { reviewService } from '../services/review.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import {
  CreateReviewInput,
  ListReviewsQuery,
  UpdateReviewInput,
} from '../validators/review.validator';

export const reviewController = {
  createForMovie: asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw AppError.unauthorized('Authentication required');
    }

    const review = await reviewService.createReview(
      req.params.movieId,
      req.body as CreateReviewInput,
      req.user.id,
    );
    res.status(201).json({ review });
  }),

  listForMovie: asyncHandler(async (req: Request, res: Response) => {
    const result = await reviewService.listMovieReviews(
      req.params.movieId,
      req.query as unknown as ListReviewsQuery,
    );
    res.status(200).json(result);
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const review = await reviewService.getReviewById(req.params.id);
    res.status(200).json({ review });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw AppError.unauthorized('Authentication required');
    }

    const review = await reviewService.updateReview(
      req.params.id,
      req.body as UpdateReviewInput,
      req.user,
    );
    res.status(200).json({ review });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw AppError.unauthorized('Authentication required');
    }

    await reviewService.deleteReview(req.params.id, req.user);
    res.status(204).send();
  }),
};
