import { Movie } from '../../src/models/movie.model';
import { Review } from '../../src/models/review.model';
import { reviewService } from '../../src/services/review.service';
import { AuthenticatedUser } from '../../src/types/auth.types';

jest.mock('../../src/models/movie.model', () => ({
  Movie: {
    exists: jest.fn(),
  },
}));

jest.mock('../../src/models/review.model', () => ({
  Review: {
    findOne: jest.fn(),
    create: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
    findById: jest.fn(),
  },
}));

describe('reviewService', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
  const movieId = '507f1f77bcf86cd799439100';
  const reviewId = '507f1f77bcf86cd799439200';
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
  const adminUser: AuthenticatedUser = {
    id: '507f1f77bcf86cd799439099',
    email: 'admin@example.com',
    role: 'admin',
  };

  const makeReviewDoc = (overrides: Record<string, unknown> = {}) => ({
    _id: { toString: () => reviewId },
    movie: { toString: () => movieId },
    user: { toString: () => owner.id },
    rating: 5,
    text: 'Brilliant movie!',
    createdAt: now,
    updatedAt: now,
    save: jest.fn().mockResolvedValue(undefined),
    deleteOne: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createReview', () => {
    it('creates a review when movie exists and user has not reviewed it yet', async () => {
      (Movie.exists as jest.Mock).mockResolvedValue({ _id: movieId });
      (Review.findOne as jest.Mock).mockResolvedValue(null);
      (Review.create as jest.Mock).mockResolvedValue(makeReviewDoc());

      const review = await reviewService.createReview(
        movieId,
        { rating: 5, text: 'Brilliant movie!' },
        owner.id,
      );

      expect(Review.create).toHaveBeenCalledWith({
        movie: movieId,
        user: owner.id,
        rating: 5,
        text: 'Brilliant movie!',
      });
      expect(review.id).toBe(reviewId);
      expect(review.rating).toBe(5);
      expect(review.text).toBe('Brilliant movie!');
    });

    it('throws 404 NOT_FOUND when movie does not exist', async () => {
      (Movie.exists as jest.Mock).mockResolvedValue(null);

      await expect(
        reviewService.createReview(movieId, { rating: 5, text: 'Great' }, owner.id),
      ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
    });

    it('throws 409 CONFLICT when user has already reviewed the movie', async () => {
      (Movie.exists as jest.Mock).mockResolvedValue({ _id: movieId });
      (Review.findOne as jest.Mock).mockResolvedValue({ _id: reviewId });

      await expect(
        reviewService.createReview(movieId, { rating: 4, text: 'Again' }, owner.id),
      ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });
      expect(Review.create).not.toHaveBeenCalled();
    });
  });

  describe('listMovieReviews', () => {
    it('returns paginated reviews for an existing movie', async () => {
      (Movie.exists as jest.Mock).mockResolvedValue({ _id: movieId });
      const doc = makeReviewDoc();
      const limitMock = jest.fn().mockResolvedValue([doc]);
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      (Review.find as jest.Mock).mockReturnValue({ sort: sortMock });
      (Review.countDocuments as jest.Mock).mockResolvedValue(1);

      const result = await reviewService.listMovieReviews(movieId, { page: 1, limit: 10 });

      expect(result.data).toHaveLength(1);
      expect(result.pagination).toEqual({ total: 1, page: 1, limit: 10, totalPages: 1 });
    });

    it('throws 404 NOT_FOUND when movie does not exist', async () => {
      (Movie.exists as jest.Mock).mockResolvedValue(null);

      await expect(
        reviewService.listMovieReviews(movieId, { page: 1, limit: 10 }),
      ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
    });
  });

  describe('updateReview', () => {
    it('allows owner to update their review', async () => {
      const doc = makeReviewDoc();
      (Review.findById as jest.Mock).mockResolvedValue(doc);

      const updated = await reviewService.updateReview(
        reviewId,
        { rating: 4, text: 'Rewatched, still great' },
        owner,
      );

      expect(doc.save).toHaveBeenCalledTimes(1);
      expect(updated.rating).toBe(4);
      expect(updated.text).toBe('Rewatched, still great');
    });

    it('allows admin to update any review', async () => {
      const doc = makeReviewDoc();
      (Review.findById as jest.Mock).mockResolvedValue(doc);

      const updated = await reviewService.updateReview(reviewId, { text: 'Moderated' }, adminUser);

      expect(doc.save).toHaveBeenCalledTimes(1);
      expect(updated.text).toBe('Moderated');
    });

    it('throws 403 FORBIDDEN when non-owner tries to update', async () => {
      const doc = makeReviewDoc();
      (Review.findById as jest.Mock).mockResolvedValue(doc);

      await expect(
        reviewService.updateReview(reviewId, { rating: 1 }, otherUser),
      ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
      expect(doc.save).not.toHaveBeenCalled();
    });
  });

  describe('deleteReview', () => {
    it('allows owner to delete their review', async () => {
      const doc = makeReviewDoc();
      (Review.findById as jest.Mock).mockResolvedValue(doc);

      await reviewService.deleteReview(reviewId, owner);
      expect(doc.deleteOne).toHaveBeenCalledTimes(1);
    });

    it('allows admin to delete any review', async () => {
      const doc = makeReviewDoc();
      (Review.findById as jest.Mock).mockResolvedValue(doc);

      await reviewService.deleteReview(reviewId, adminUser);
      expect(doc.deleteOne).toHaveBeenCalledTimes(1);
    });

    it('throws 403 FORBIDDEN when non-owner tries to delete', async () => {
      const doc = makeReviewDoc();
      (Review.findById as jest.Mock).mockResolvedValue(doc);

      await expect(reviewService.deleteReview(reviewId, otherUser)).rejects.toMatchObject({
        statusCode: 403,
        code: 'FORBIDDEN',
      });
      expect(doc.deleteOne).not.toHaveBeenCalled();
    });

    it('throws 404 NOT_FOUND when review does not exist', async () => {
      (Review.findById as jest.Mock).mockResolvedValue(null);

      await expect(reviewService.deleteReview(reviewId, owner)).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      });
    });
  });
});
