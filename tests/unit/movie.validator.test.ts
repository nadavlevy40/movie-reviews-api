import {
  createMovieSchema,
  listMoviesQuerySchema,
  updateMovieSchema,
} from '../../src/validators/movie.validator';

describe('movie validators', () => {
  const validMovie = {
    title: '  Inception  ',
    description: '  A thief who steals corporate secrets through dream-sharing technology.  ',
    releaseYear: 2010,
    genres: [' Sci-Fi ', ' Thriller '],
    director: '  Christopher Nolan  ',
    actors: ['  Leonardo DiCaprio  ', '  Joseph Gordon-Levitt '],
  };

  describe('createMovieSchema', () => {
    it('accepts valid movie payload and trims title, director, genres, and actors', () => {
      const parsed = createMovieSchema.parse(validMovie);

      expect(parsed).toEqual({
        title: 'Inception',
        description: 'A thief who steals corporate secrets through dream-sharing technology.',
        releaseYear: 2010,
        genres: ['Sci-Fi', 'Thriller'],
        director: 'Christopher Nolan',
        actors: ['Leonardo DiCaprio', 'Joseph Gordon-Levitt'],
      });
    });

    it('rejects when actors field is missing', () => {
      const { actors: _omitted, ...withoutActors } = validMovie;
      const result = createMovieSchema.safeParse(withoutActors);

      expect(result.success).toBe(false);
    });

    it('rejects an empty actors array', () => {
      const result = createMovieSchema.safeParse({
        ...validMovie,
        actors: [],
      });

      expect(result.success).toBe(false);
    });

    it('rejects actors array containing blank/whitespace-only entries', () => {
      const result = createMovieSchema.safeParse({
        ...validMovie,
        actors: ['Leonardo DiCaprio', '   '],
      });

      expect(result.success).toBe(false);
    });

    it('rejects invalid releaseYear outside valid range', () => {
      const result = createMovieSchema.safeParse({
        ...validMovie,
        releaseYear: 1800,
      });

      expect(result.success).toBe(false);
    });

    it('rejects empty genres array', () => {
      const result = createMovieSchema.safeParse({
        ...validMovie,
        genres: [],
      });

      expect(result.success).toBe(false);
    });
  });

  describe('updateMovieSchema', () => {
    it('accepts partial updates including trimmed actors', () => {
      const parsed = updateMovieSchema.parse({
        title: '  Inception (Director Cut) ',
        actors: [' Leonardo DiCaprio ', ' Elliot Page '],
      });

      expect(parsed).toEqual({
        title: 'Inception (Director Cut)',
        actors: ['Leonardo DiCaprio', 'Elliot Page'],
      });
    });

    it('rejects an empty update payload', () => {
      const result = updateMovieSchema.safeParse({});
      expect(result.success).toBe(false);
    });

    it('rejects empty actors array on partial update', () => {
      const result = updateMovieSchema.safeParse({ actors: [] });
      expect(result.success).toBe(false);
    });
  });

  describe('listMoviesQuerySchema', () => {
    it('applies pagination defaults and coerces query parameters', () => {
      const parsed = listMoviesQuerySchema.parse({
        search: '  Nolan  ',
        genre: ' Sci-Fi ',
        year: '2010',
        actor: ' DiCaprio ',
        page: '2',
        limit: '5',
      });

      expect(parsed).toEqual({
        search: 'Nolan',
        genre: 'Sci-Fi',
        year: 2010,
        actor: 'DiCaprio',
        page: 2,
        limit: 5,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });
    });

    it('rejects limit greater than 100', () => {
      const result = listMoviesQuerySchema.safeParse({ limit: '500' });
      expect(result.success).toBe(false);
    });
  });
});
