import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../../src/app';
import { connectDatabase, disconnectDatabase } from '../../src/config/database';
import { User } from '../../src/models/user.model';

jest.setTimeout(60000);

describe('Movies API (/api/movies)', () => {
  let mongoServer: MongoMemoryServer;
  let ownerToken: string;
  let otherUserToken: string;
  let adminToken: string;

  const inceptionPayload = {
    title: 'Inception',
    description: 'A skilled thief enters dreams to steal secrets.',
    releaseYear: 2010,
    genres: ['Sci-Fi', 'Thriller'],
    director: 'Christopher Nolan',
    actors: ['Leonardo DiCaprio', 'Joseph Gordon-Levitt', 'Elliot Page'],
  };

  const matrixPayload = {
    title: 'The Matrix',
    description: 'A hacker discovers reality is a simulation.',
    releaseYear: 1999,
    genres: ['Sci-Fi', 'Action'],
    director: 'The Wachowskis',
    actors: ['Keanu Reeves', 'Carrie-Anne Moss', 'Laurence Fishburne'],
  };

  const godfatherPayload = {
    title: 'The Godfather',
    description: 'The aging patriarch of an organized crime dynasty transfers control.',
    releaseYear: 1972,
    genres: ['Crime', 'Drama'],
    director: 'Francis Ford Coppola',
    actors: ['Marlon Brando', 'Al Pacino'],
  };

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
  });

  beforeEach(async () => {
    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Owner User',
      email: 'owner@example.com',
      password: 'Password123!',
    });
    ownerToken = ownerRes.body.token as string;

    const otherRes = await request(app).post('/api/auth/register').send({
      name: 'Other User',
      email: 'other@example.com',
      password: 'Password123!',
    });
    otherUserToken = otherRes.body.token as string;

    const adminRegister = await request(app).post('/api/auth/register').send({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'Password123!',
    });
    await User.findByIdAndUpdate(adminRegister.body.user.id, { role: 'admin' });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'Password123!',
    });
    adminToken = adminLogin.body.token as string;
  });

  afterEach(async () => {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  describe('POST /api/movies', () => {
    it('creates a movie when authenticated with valid payload including actors', async () => {
      const res = await request(app)
        .post('/api/movies')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send(inceptionPayload);

      expect(res.status).toBe(201);
      expect(res.body.movie).toEqual(
        expect.objectContaining({
          title: 'Inception',
          releaseYear: 2010,
          director: 'Christopher Nolan',
          genres: ['Sci-Fi', 'Thriller'],
          actors: ['Leonardo DiCaprio', 'Joseph Gordon-Levitt', 'Elliot Page'],
        }),
      );
      expect(res.body.movie.id).toBeDefined();
      expect(res.body.movie.createdBy).toBeDefined();
    });

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).post('/api/movies').send(inceptionPayload);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 400 when actors is missing or empty', async () => {
      const missingActors = await request(app)
        .post('/api/movies')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ ...inceptionPayload, actors: undefined });

      expect(missingActors.status).toBe(400);
      expect(missingActors.body.error.code).toBe('VALIDATION_ERROR');

      const emptyActors = await request(app)
        .post('/api/movies')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ ...inceptionPayload, actors: [] });

      expect(emptyActors.status).toBe(400);
      expect(emptyActors.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/movies (search, filter, pagination)', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/movies')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send(inceptionPayload);
      await request(app)
        .post('/api/movies')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send(matrixPayload);
      await request(app)
        .post('/api/movies')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send(godfatherPayload);
    });

    it('returns paginated list of movies', async () => {
      const res = await request(app).get('/api/movies?page=1&limit=2');

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.pagination).toEqual({
        total: 3,
        page: 1,
        limit: 2,
        totalPages: 2,
      });
    });

    it('filters movies by search across title, director, and actors', async () => {
      const byActorSearch = await request(app).get('/api/movies?search=DiCaprio');
      expect(byActorSearch.status).toBe(200);
      expect(byActorSearch.body.data).toHaveLength(1);
      expect(byActorSearch.body.data[0].title).toBe('Inception');

      const byDirectorSearch = await request(app).get('/api/movies?search=Coppola');
      expect(byDirectorSearch.status).toBe(200);
      expect(byDirectorSearch.body.data).toHaveLength(1);
      expect(byDirectorSearch.body.data[0].title).toBe('The Godfather');
    });

    it('filters movies by genre, year, and actor parameters', async () => {
      const byGenre = await request(app).get('/api/movies?genre=sci-fi');
      expect(byGenre.status).toBe(200);
      expect(byGenre.body.data).toHaveLength(2);

      const byYear = await request(app).get('/api/movies?year=1999');
      expect(byYear.status).toBe(200);
      expect(byYear.body.data).toHaveLength(1);
      expect(byYear.body.data[0].title).toBe('The Matrix');

      const byActor = await request(app).get('/api/movies?actor=Keanu%20Reeves');
      expect(byActor.status).toBe(200);
      expect(byActor.body.data).toHaveLength(1);
      expect(byActor.body.data[0].title).toBe('The Matrix');
    });
  });

  describe('GET /api/movies/:id', () => {
    it('returns a single movie by ID', async () => {
      const created = await request(app)
        .post('/api/movies')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send(inceptionPayload);

      const res = await request(app).get(`/api/movies/${created.body.movie.id}`);

      expect(res.status).toBe(200);
      expect(res.body.movie.title).toBe('Inception');
      expect(res.body.movie.actors).toEqual(inceptionPayload.actors);
    });

    it('returns 404 for a non-existent movie ID', async () => {
      const missingId = new mongoose.Types.ObjectId().toString();
      const res = await request(app).get(`/api/movies/${missingId}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 400 for an invalid movie ID format', async () => {
      const res = await request(app).get('/api/movies/not-a-valid-id');

      expect(res.status).toBe(400);
    });
  });

  describe('PATCH /api/movies/:id', () => {
    let movieId: string;

    beforeEach(async () => {
      const created = await request(app)
        .post('/api/movies')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send(inceptionPayload);
      movieId = created.body.movie.id as string;
    });

    it('allows the owner to update their movie', async () => {
      const res = await request(app)
        .patch(`/api/movies/${movieId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ title: 'Inception (Updated)', actors: ['Leonardo DiCaprio', 'Tom Hardy'] });

      expect(res.status).toBe(200);
      expect(res.body.movie.title).toBe('Inception (Updated)');
      expect(res.body.movie.actors).toEqual(['Leonardo DiCaprio', 'Tom Hardy']);
    });

    it('allows an admin to update any movie', async () => {
      const res = await request(app)
        .patch(`/api/movies/${movieId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ releaseYear: 2011 });

      expect(res.status).toBe(200);
      expect(res.body.movie.releaseYear).toBe(2011);
    });

    it('returns 403 when a non-owner regular user tries to update', async () => {
      const res = await request(app)
        .patch(`/api/movies/${movieId}`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ title: 'Unauthorized Edit' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).patch(`/api/movies/${movieId}`).send({ title: 'No Auth' });
      expect(res.status).toBe(401);
    });

    it('returns 404 when movie does not exist', async () => {
      const missingId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)
        .patch(`/api/movies/${missingId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ title: 'Ghost Movie' });

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/movies/:id', () => {
    let movieId: string;

    beforeEach(async () => {
      const created = await request(app)
        .post('/api/movies')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send(inceptionPayload);
      movieId = created.body.movie.id as string;
    });

    it('allows the owner to delete their movie', async () => {
      const res = await request(app)
        .delete(`/api/movies/${movieId}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(204);

      const getRes = await request(app).get(`/api/movies/${movieId}`);
      expect(getRes.status).toBe(404);
    });

    it('allows an admin to delete any movie', async () => {
      const res = await request(app)
        .delete(`/api/movies/${movieId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(204);
    });

    it('returns 403 when a non-owner regular user tries to delete', async () => {
      const res = await request(app)
        .delete(`/api/movies/${movieId}`)
        .set('Authorization', `Bearer ${otherUserToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).delete(`/api/movies/${movieId}`);
      expect(res.status).toBe(401);
    });

    it('returns 404 when movie does not exist', async () => {
      const missingId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)
        .delete(`/api/movies/${missingId}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(404);
    });
  });
});
