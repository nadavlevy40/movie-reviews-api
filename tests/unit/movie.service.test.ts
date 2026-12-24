import { Movie } from '../../src/models/movie.model';
import { movieService } from '../../src/services/movie.service';
import { AuthenticatedUser } from '../../src/types/auth.types';

jest.mock('../../src/models/movie.model', () => ({
  Movie: {
    create: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
    findById: jest.fn(),
  },
}));

jest.mock('../../src/models/review.model', () => ({
  Review: {
    aggregate: jest.fn().mockResolvedValue([]),
    deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
  },
}));

describe('movieService', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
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

  const makeMovieDoc = (overrides: Record<string, unknown> = {}) => ({
    _id: { toString: () => '507f1f77bcf86cd799439100' },
    title: 'Inception',
    description: 'Dreams within dreams.',
    releaseYear: 2010,
    genres: ['Sci-Fi', 'Thriller'],
    director: 'Christopher Nolan',
    actors: ['Leonardo DiCaprio', 'Joseph Gordon-Levitt'],
    createdBy: { toString: () => owner.id },
    createdAt: now,
    updatedAt: now,
    save: jest.fn().mockResolvedValue(undefined),
    deleteOne: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createMovie', () => {
    it('creates a movie with createdBy set to the authenticated user', async () => {
      const doc = makeMovieDoc();
      (Movie.create as jest.Mock).mockResolvedValue(doc);

      const movie = await movieService.createMovie(
        {
          title: 'Inception',
          description: 'Dreams within dreams.',
          releaseYear: 2010,
          genres: ['Sci-Fi', 'Thriller'],
          director: 'Christopher Nolan',
          actors: ['Leonardo DiCaprio', 'Joseph Gordon-Levitt'],
        },
        owner.id,
      );

      expect(Movie.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Inception',
          actors: ['Leonardo DiCaprio', 'Joseph Gordon-Levitt'],
          createdBy: owner.id,
        }),
      );
      expect(movie.id).toBe('507f1f77bcf86cd799439100');
      expect(movie.actors).toEqual(['Leonardo DiCaprio', 'Joseph Gordon-Levitt']);
    });
  });

  describe('listMovies', () => {
    it('applies search, genre, year, actor filters and returns pagination metadata', async () => {
      const doc = makeMovieDoc();
      const limitMock = jest.fn().mockResolvedValue([doc]);
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      (Movie.find as jest.Mock).mockReturnValue({ sort: sortMock });
      (Movie.countDocuments as jest.Mock).mockResolvedValue(1);

      const result = await movieService.listMovies({
        search: 'Inception',
        genre: 'Sci-Fi',
        year: 2010,
        actor: 'DiCaprio',
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      const filterArg = (Movie.find as jest.Mock).mock.calls[0][0];
      expect(filterArg.releaseYear).toBe(2010);
      expect(filterArg.genres).toBeInstanceOf(RegExp);
      expect(filterArg.actors).toBeInstanceOf(RegExp);
      expect(Array.isArray(filterArg.$or)).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.pagination).toEqual({
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      });
    });
  });

  describe('getMovieById', () => {
    it('throws 404 NOT_FOUND when movie does not exist', async () => {
      (Movie.findById as jest.Mock).mockResolvedValue(null);

      await expect(movieService.getMovieById('507f1f77bcf86cd799439100')).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      });
    });
  });

  describe('updateMovie', () => {
    it('allows the owner to update the movie', async () => {
      const doc = makeMovieDoc();
      (Movie.findById as jest.Mock).mockResolvedValue(doc);

      const updated = await movieService.updateMovie(
        '507f1f77bcf86cd799439100',
        { title: 'Inception Reloaded' },
        owner,
      );

      expect(doc.save).toHaveBeenCalledTimes(1);
      expect(updated.title).toBe('Inception Reloaded');
    });

    it('allows an admin to update another user movie', async () => {
      const doc = makeMovieDoc();
      (Movie.findById as jest.Mock).mockResolvedValue(doc);

      const updated = await movieService.updateMovie(
        '507f1f77bcf86cd799439100',
        { actors: ['Leonardo DiCaprio', 'Tom Hardy'] },
        adminUser,
      );

      expect(doc.save).toHaveBeenCalledTimes(1);
      expect(updated.actors).toEqual(['Leonardo DiCaprio', 'Tom Hardy']);
    });

    it('throws 403 FORBIDDEN when a non-owner regular user tries to update', async () => {
      const doc = makeMovieDoc();
      (Movie.findById as jest.Mock).mockResolvedValue(doc);

      await expect(
        movieService.updateMovie('507f1f77bcf86cd799439100', { title: 'Hacked' }, otherUser),
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'FORBIDDEN',
      });
      expect(doc.save).not.toHaveBeenCalled();
    });
  });

  describe('deleteMovie', () => {
    it('allows the owner to delete the movie', async () => {
      const doc = makeMovieDoc();
      (Movie.findById as jest.Mock).mockResolvedValue(doc);

      await movieService.deleteMovie('507f1f77bcf86cd799439100', owner);

      expect(doc.deleteOne).toHaveBeenCalledTimes(1);
    });

    it('allows an admin to delete another user movie', async () => {
      const doc = makeMovieDoc();
      (Movie.findById as jest.Mock).mockResolvedValue(doc);

      await movieService.deleteMovie('507f1f77bcf86cd799439100', adminUser);

      expect(doc.deleteOne).toHaveBeenCalledTimes(1);
    });

    it('throws 403 FORBIDDEN when a non-owner regular user tries to delete', async () => {
      const doc = makeMovieDoc();
      (Movie.findById as jest.Mock).mockResolvedValue(doc);

      await expect(
        movieService.deleteMovie('507f1f77bcf86cd799439100', otherUser),
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'FORBIDDEN',
      });
      expect(doc.deleteOne).not.toHaveBeenCalled();
    });

    it('throws 404 NOT_FOUND when movie does not exist', async () => {
      (Movie.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        movieService.deleteMovie('507f1f77bcf86cd799439100', owner),
      ).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      });
    });
  });
});
