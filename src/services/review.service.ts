import { Movie } from '../models/movie.model';
import { IReview, Review } from '../models/review.model';
import { AuthenticatedUser } from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { ensureOwnerOrAdmin } from '../utils/permissions';
import {
  CreateReviewInput,
  ListReviewsQuery,
  UpdateReviewInput,
} from '../validators/review.validator';

export interface PublicReview {
  id: string;
  movie: string;
  user: string;
  rating: number;
  text: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginatedReviewsResult {
  data: PublicReview[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

type SerializableReview = Pick<
  IReview,
  '_id' | 'movie' | 'user' | 'rating' | 'text' | 'createdAt' | 'updatedAt'
>;

export function toPublicReview(review: SerializableReview): PublicReview {
  return {
    id: review._id.toString(),
    movie: review.movie.toString(),
    user: review.user.toString(),
    rating: review.rating,
    text: review.text,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

export const reviewService = {
  async createReview(
    movieId: string,
    input: CreateReviewInput,
    userId: string,
  ): Promise<PublicReview> {
    const movieExists = await Movie.exists({ _id: movieId });
    if (!movieExists) {
      throw AppError.notFound('Movie not found');
    }

    const existingReview = await Review.findOne({ movie: movieId, user: userId });
    if (existingReview) {
      throw AppError.conflict('You have already reviewed this movie');
    }

    const review = await Review.create({
      movie: movieId,
      user: userId,
      rating: input.rating,
      text: input.text,
    });

    return toPublicReview(review);
  },

  async listMovieReviews(
    movieId: string,
    query: ListReviewsQuery,
  ): Promise<PaginatedReviewsResult> {
    const movieExists = await Movie.exists({ _id: movieId });
    if (!movieExists) {
      throw AppError.notFound('Movie not found');
    }

    const skip = (query.page - 1) * query.limit;
    const [reviews, total] = await Promise.all([
      Review.find({ movie: movieId }).sort({ createdAt: -1 }).skip(skip).limit(query.limit),
      Review.countDocuments({ movie: movieId }),
    ]);

    return {
      data: reviews.map(toPublicReview),
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  },

  async getReviewById(id: string): Promise<PublicReview> {
    const review = await Review.findById(id);
    if (!review) {
      throw AppError.notFound('Review not found');
    }

    return toPublicReview(review);
  },

  async updateReview(
    id: string,
    input: UpdateReviewInput,
    user: AuthenticatedUser,
  ): Promise<PublicReview> {
    const review = await Review.findById(id);
    if (!review) {
      throw AppError.notFound('Review not found');
    }

    ensureOwnerOrAdmin(review.user.toString(), user, 'review');

    Object.assign(review, input);
    await review.save();

    return toPublicReview(review);
  },

  async deleteReview(id: string, user: AuthenticatedUser): Promise<void> {
    const review = await Review.findById(id);
    if (!review) {
      throw AppError.notFound('Review not found');
    }

    ensureOwnerOrAdmin(review.user.toString(), user, 'review');
    await review.deleteOne();
  },
};
