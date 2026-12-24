import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../../src/app';
import { connectDatabase, disconnectDatabase } from '../../src/config/database';
import { User } from '../../src/models/user.model';

jest.setTimeout(60000);

describe('Reviews API', () => {
  let mongoServer: MongoMemoryServer;
  let userToken: string;
  let otherUserToken: string;
  let adminToken: string;
  let movieId: string;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
  });

  beforeEach(async () => {
    const userRes = await request(app).post('/api/auth/register').send({
      name: 'Reviewer One',
      email: 'reviewer1@example.com',
      password: 'Password123!',
    });
    userToken = userRes.body.token as string;

    const otherRes = await request(app).post('/api/auth/register').send({
      name: 'Reviewer Two',
      email: 'reviewer2@example.com',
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

    const movieRes = await request(app)
      .post('/api/movies')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Interstellar',
        description: 'Explorers travel through a wormhole in space.',
        releaseYear: 2014,
        genres: ['Sci-Fi', 'Drama'],
        director: 'Christopher Nolan',
        actors: ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain'],
      });
    movieId = movieRes.body.movie.id as string;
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

  describe('POST /api/movies/:movieId/reviews', () => {
    it('creates a review with rating (1-5) and text when authenticated', async () => {
      const res = await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ rating: 5, text: 'Visually breathtaking and deeply moving.' });

      expect(res.status).toBe(201);
      expect(res.body.review).toEqual(
        expect.objectContaining({
          movie: movieId,
          rating: 5,
          text: 'Visually breathtaking and deeply moving.',
        }),
      );
      expect(res.body.review.id).toBeDefined();
      expect(res.body.review.user).toBeDefined();
    });

    it('returns 409 CONFLICT when the same user reviews the same movie twice', async () => {
      await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ rating: 5, text: 'First review' });

      const duplicate = await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ rating: 3, text: 'Second review attempt' });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error.code).toBe('CONFLICT');
    });

    it('allows a different user to review the same movie', async () => {
      await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ rating: 5, text: 'Loved it' });

      const second = await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ rating: 4, text: 'Really enjoyed it' });

      expect(second.status).toBe(201);
    });

    it('returns 400 when rating is out of range or text is empty', async () => {
      const badRating = await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ rating: 6, text: 'Invalid rating' });

      expect(badRating.status).toBe(400);
      expect(badRating.body.error.code).toBe('VALIDATION_ERROR');

      const emptyText = await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ rating: 4, text: '   ' });

      expect(emptyText.status).toBe(400);
      expect(emptyText.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .send({ rating: 5, text: 'No auth' });

      expect(res.status).toBe(401);
    });

    it('returns 404 when target movie does not exist', async () => {
      const missingMovieId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)
        .post(`/api/movies/${missingMovieId}/reviews`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ rating: 5, text: 'Ghost movie' });

      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/movies/:movieId/reviews & GET /api/reviews/:id', () => {
    it('lists reviews for a movie and fetches a single review by ID', async () => {
      const created = await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ rating: 5, text: 'Unforgettable soundtrack' });

      await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ rating: 4, text: 'Great visuals' });

      const listRes = await request(app).get(`/api/movies/${movieId}/reviews`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data).toHaveLength(2);
      expect(listRes.body.pagination.total).toBe(2);

      const getRes = await request(app).get(`/api/reviews/${created.body.review.id}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.review.text).toBe('Unforgettable soundtrack');
    });

    it('returns 404 when listing reviews for a non-existent movie', async () => {
      const missingMovieId = new mongoose.Types.ObjectId().toString();
      const res = await request(app).get(`/api/movies/${missingMovieId}/reviews`);
      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/reviews/:id', () => {
    let reviewId: string;

    beforeEach(async () => {
      const created = await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ rating: 4, text: 'Initial review' });
      reviewId = created.body.review.id as string;
    });

    it('allows the review owner to update their review', async () => {
      const res = await request(app)
        .patch(`/api/reviews/${reviewId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ rating: 5, text: 'Even better on second watch' });

      expect(res.status).toBe(200);
      expect(res.body.review.rating).toBe(5);
      expect(res.body.review.text).toBe('Even better on second watch');
    });

    it('allows an admin to update any review', async () => {
      const res = await request(app)
        .patch(`/api/reviews/${reviewId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ text: 'Edited by admin' });

      expect(res.status).toBe(200);
      expect(res.body.review.text).toBe('Edited by admin');
    });

    it('returns 403 when a non-owner regular user tries to update', async () => {
      const res = await request(app)
        .patch(`/api/reviews/${reviewId}`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ rating: 1 });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).patch(`/api/reviews/${reviewId}`).send({ rating: 2 });
      expect(res.status).toBe(401);
    });
  });

  describe('DELETE /api/reviews/:id', () => {
    let reviewId: string;

    beforeEach(async () => {
      const created = await request(app)
        .post(`/api/movies/${movieId}/reviews`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ rating: 4, text: 'To be deleted' });
      reviewId = created.body.review.id as string;
    });

    it('allows the review owner to delete their review', async () => {
      const res = await request(app)
        .delete(`/api/reviews/${reviewId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(204);

      const getRes = await request(app).get(`/api/reviews/${reviewId}`);
      expect(getRes.status).toBe(404);
    });

    it('allows an admin to delete any review', async () => {
      const res = await request(app)
        .delete(`/api/reviews/${reviewId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(204);
    });

    it('returns 403 when a non-owner regular user tries to delete', async () => {
      const res = await request(app)
        .delete(`/api/reviews/${reviewId}`)
        .set('Authorization', `Bearer ${otherUserToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).delete(`/api/reviews/${reviewId}`);
      expect(res.status).toBe(401);
    });
  });
});
