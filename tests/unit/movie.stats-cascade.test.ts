import { Movie } from '../../src/models/movie.model';
import { Review } from '../../src/models/review.model';
import { movieService } from '../../src/services/movie.service';
import { AuthenticatedUser } from '../../src/types/auth.types';

jest.mock('../../src/models/movie.model', () => ({
  Movie: {
    findById: jest.fn(),
  },
}));

jest.mock('../../src/models/review.model', () => ({
  Review: {
    aggregate: jest.fn(),
    deleteMany: jest.fn(),
  },
}));

describe('movieService stats aggregation & cascade delete', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
  const movieId = '507f1f77bcf86cd799439100';
  const owner: AuthenticatedUser = {
    id: '507f1f77bcf86cd799439011',
    email: 'owner@example.com',
    role: 'user',
  };
  const otherUser: AuthenticatedUser = {
    id: '507f1f77bcf86cd799439022',
    email: 'other@example.com',
    role: 'user',
  };

  const makeMovieDoc = () => ({
    _id: { toString: () => movieId },
    title: 'Inception',
    description: 'Dream heist.',
    releaseYear: 2010,
    genres: ['Sci-Fi'],
    director: 'Christopher Nolan',
    actors: ['Leonardo DiCaprio'],
    createdBy: { toString: () => owner.id },
    createdAt: now,
    updatedAt: now,
    deleteOne: jest.fn().mockResolvedValue(undefined),
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getMovieById review stats', () => {
    it('returns reviewCount 0 and averageRating 0 when there are no reviews', async () => {
      (Movie.findById as jest.Mock).mockResolvedValue(makeMovieDoc());
      (Review.aggregate as jest.Mock).mockResolvedValue([]);

      const movie = await movieService.getMovieById(movieId);

      expect(Review.aggregate).toHaveBeenCalledTimes(1);
      expect(movie.reviewCount).toBe(0);
      expect(movie.averageRating).toBe(0);
    });

    it('returns aggregated reviewCount and rounded averageRating', async () => {
      (Movie.findById as jest.Mock).mockResolvedValue(makeMovieDoc());
      (Review.aggregate as jest.Mock).mockResolvedValue([
        { _id: movieId, reviewCount: 3, averageRating: 4.3333333333 },
      ]);

      const movie = await movieService.getMovieById(movieId);

      expect(movie.reviewCount).toBe(3);
      expect(movie.averageRating).toBe(4.33);
    });
  });

  describe('deleteMovie cascade deletion', () => {
    it('deletes all reviews for the movie before/alongside deleting the movie', async () => {
      const doc = makeMovieDoc();
      (Movie.findById as jest.Mock).mockResolvedValue(doc);
      (Review.deleteMany as jest.Mock).mockResolvedValue({ deletedCount: 2 });

      await movieService.deleteMovie(movieId, owner);

      expect(Review.deleteMany).toHaveBeenCalledWith({ movie: doc._id });
      expect(doc.deleteOne).toHaveBeenCalledTimes(1);
    });

    it('does not delete reviews when requester is forbidden', async () => {
      const doc = makeMovieDoc();
      (Movie.findById as jest.Mock).mockResolvedValue(doc);

      await expect(movieService.deleteMovie(movieId, otherUser)).rejects.toMatchObject({
        statusCode: 403,
        code: 'FORBIDDEN',
      });

      expect(Review.deleteMany).not.toHaveBeenCalled();
      expect(doc.deleteOne).not.toHaveBeenCalled();
    });
  });
});
