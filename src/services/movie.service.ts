import { FilterQuery, Types } from 'mongoose';
import { IMovie, Movie } from '../models/movie.model';
import { Review } from '../models/review.model';
import { AuthenticatedUser } from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { ensureOwnerOrAdmin } from '../utils/permissions';
import { escapeRegex } from '../utils/regex';
import {
  CreateMovieInput,
  ListMoviesQuery,
  UpdateMovieInput,
} from '../validators/movie.validator';

export interface PublicMovie {
  id: string;
  title: string;
  description: string;
  releaseYear: number;
  genres: string[];
  director: string;
  actors: string[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MovieReviewStats {
  reviewCount: number;
  averageRating: number;
}

export interface MovieWithStats extends PublicMovie, MovieReviewStats {}

export interface PaginatedMoviesResult {
  data: PublicMovie[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

type SerializableMovie = Pick<
  IMovie,
  | '_id'
  | 'title'
  | 'description'
  | 'releaseYear'
  | 'genres'
  | 'director'
  | 'actors'
  | 'createdBy'
  | 'createdAt'
  | 'updatedAt'
>;

export function toPublicMovie(movie: SerializableMovie): PublicMovie {
  return {
    id: movie._id.toString(),
    title: movie.title,
    description: movie.description,
    releaseYear: movie.releaseYear,
    genres: movie.genres,
    director: movie.director,
    actors: movie.actors,
    createdBy: movie.createdBy.toString(),
    createdAt: movie.createdAt,
    updatedAt: movie.updatedAt,
  };
}

function buildMovieFilter(query: ListMoviesQuery): FilterQuery<IMovie> {
  const filter: FilterQuery<IMovie> = {};

  if (query.search) {
    const searchRegex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { title: searchRegex },
      { description: searchRegex },
      { director: searchRegex },
      { actors: searchRegex },
    ];
  }

  if (query.genre) {
    filter.genres = new RegExp(`^${escapeRegex(query.genre)}$`, 'i');
  }

  if (query.year !== undefined) {
    filter.releaseYear = query.year;
  }

  if (query.actor) {
    filter.actors = new RegExp(escapeRegex(query.actor), 'i');
  }

  return filter;
}

async function computeMovieReviewStats(movieId: Types.ObjectId): Promise<MovieReviewStats> {
  const [stats] = await Review.aggregate<{ reviewCount: number; averageRating: number }>([
    { $match: { movie: movieId } },
    {
      $group: {
        _id: '$movie',
        reviewCount: { $sum: 1 },
        averageRating: { $avg: '$rating' },
      },
    },
  ]);

  if (!stats) {
    return { reviewCount: 0, averageRating: 0 };
  }

  return {
    reviewCount: stats.reviewCount,
    averageRating: Math.round(stats.averageRating * 100) / 100,
  };
}

export const movieService = {
  async createMovie(input: CreateMovieInput, userId: string): Promise<PublicMovie> {
    const movie = await Movie.create({
      ...input,
      createdBy: userId,
    });

    return toPublicMovie(movie);
  },

  async listMovies(query: ListMoviesQuery): Promise<PaginatedMoviesResult> {
    const filter = buildMovieFilter(query);
    const skip = (query.page - 1) * query.limit;
    const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

    const [movies, total] = await Promise.all([
      Movie.find(filter)
        .sort({ [query.sortBy]: sortDirection })
        .skip(skip)
        .limit(query.limit),
      Movie.countDocuments(filter),
    ]);

    return {
      data: movies.map(toPublicMovie),
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  },

  async getMovieById(id: string): Promise<MovieWithStats> {
    const movie = await Movie.findById(id);
    if (!movie) {
      throw AppError.notFound('Movie not found');
    }

    const stats = await computeMovieReviewStats(movie._id as Types.ObjectId);
    return {
      ...toPublicMovie(movie),
      ...stats,
    };
  },

  async updateMovie(
    id: string,
    input: UpdateMovieInput,
    user: AuthenticatedUser,
  ): Promise<PublicMovie> {
    const movie = await Movie.findById(id);
    if (!movie) {
      throw AppError.notFound('Movie not found');
    }

    ensureOwnerOrAdmin(movie.createdBy.toString(), user, 'movie');

    Object.assign(movie, input);
    await movie.save();

    return toPublicMovie(movie);
  },

  async deleteMovie(id: string, user: AuthenticatedUser): Promise<void> {
    const movie = await Movie.findById(id);
    if (!movie) {
      throw AppError.notFound('Movie not found');
    }

    ensureOwnerOrAdmin(movie.createdBy.toString(), user, 'movie');
    await Review.deleteMany({ movie: movie._id });
    await movie.deleteOne();
  },
};
