import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../../src/app';
import { connectDatabase, disconnectDatabase } from '../../src/config/database';
import { Review } from '../../src/models/review.model';

jest.setTimeout(60000);

describe('Movie review stats aggregation & cascade delete', () => {
  let mongoServer: MongoMemoryServer;
  let user1Token: string;
  let user2Token: string;
  let user3Token: string;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
  });

  beforeEach(async () => {
    const r1 = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    user1Token = r1.body.token as string;

    const r2 = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123!',
    });
    user2Token = r2.body.token as string;

    const r3 = await request(app).post('/api/auth/register').send({
      name: 'Carol',
      email: 'carol@example.com',
      password: 'Password123!',
    });
    user3Token = r3.body.token as string;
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

  it('returns reviewCount: 0 and averageRating: 0 on GET /api/movies/:id when movie has no reviews', async () => {
    const movieRes = await request(app)
      .post('/api/movies')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Dune',
        description: 'A noble family becomes embroiled in a war for Arrakis.',
        releaseYear: 2021,
        genres: ['Sci-Fi', 'Adventure'],
        director: 'Denis Villeneuve',
        actors: ['Timothee Chalamet', 'Rebecca Ferguson', 'Zendaya'],
      });

    const getRes = await request(app).get(`/api/movies/${movieRes.body.movie.id}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.movie.reviewCount).toBe(0);
    expect(getRes.body.movie.averageRating).toBe(0);
  });

  it('computes reviewCount and averageRating via MongoDB aggregation and updates after review changes', async () => {
    const movieRes = await request(app)
      .post('/api/movies')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Arrival',
        description: 'A linguist works with the military to communicate with alien lifeforms.',
        releaseYear: 2016,
        genres: ['Sci-Fi', 'Drama'],
        director: 'Denis Villeneuve',
        actors: ['Amy Adams', 'Jeremy Renner'],
      });
    const movieId = movieRes.body.movie.id as string;

    await request(app)
      .post(`/api/movies/${movieId}/reviews`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ rating: 5, text: 'Masterful storytelling' });

    const review2 = await request(app)
      .post(`/api/movies/${movieId}/reviews`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ rating: 4, text: 'Thought-provoking' });

    await request(app)
      .post(`/api/movies/${movieId}/reviews`)
      .set('Authorization', `Bearer ${user3Token}`)
      .send({ rating: 4, text: 'Hauntingly beautiful' });

    const statsAfterCreate = await request(app).get(`/api/movies/${movieId}`);
    expect(statsAfterCreate.status).toBe(200);
    expect(statsAfterCreate.body.movie.reviewCount).toBe(3);
    expect(statsAfterCreate.body.movie.averageRating).toBe(4.33);

    // Update Bob's rating from 4 to 2 -> (5 + 2 + 4) / 3 = 3.67
    await request(app)
      .patch(`/api/reviews/${review2.body.review.id}`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ rating: 2 });

    const statsAfterUpdate = await request(app).get(`/api/movies/${movieId}`);
    expect(statsAfterUpdate.body.movie.reviewCount).toBe(3);
    expect(statsAfterUpdate.body.movie.averageRating).toBe(3.67);

    // Delete Bob's review -> (5 + 4) / 2 = 4.5
    await request(app)
      .delete(`/api/reviews/${review2.body.review.id}`)
      .set('Authorization', `Bearer ${user2Token}`);

    const statsAfterDelete = await request(app).get(`/api/movies/${movieId}`);
    expect(statsAfterDelete.body.movie.reviewCount).toBe(2);
    expect(statsAfterDelete.body.movie.averageRating).toBe(4.5);
  });

  it('cascade deletes all reviews belonging to a deleted movie without affecting other movies', async () => {
    const movie1Res = await request(app)
      .post('/api/movies')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Movie To Delete',
        description: 'Will be removed along with its reviews.',
        releaseYear: 2020,
        genres: ['Drama'],
        director: 'Director One',
        actors: ['Actor A'],
      });
    const movie1Id = movie1Res.body.movie.id as string;

    const movie2Res = await request(app)
      .post('/api/movies')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Movie To Keep',
        description: 'Should keep all of its reviews intact.',
        releaseYear: 2022,
        genres: ['Comedy'],
        director: 'Director Two',
        actors: ['Actor B'],
      });
    const movie2Id = movie2Res.body.movie.id as string;

    await request(app)
      .post(`/api/movies/${movie1Id}/reviews`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ rating: 5, text: 'Review 1 on deleted movie' });
    await request(app)
      .post(`/api/movies/${movie1Id}/reviews`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ rating: 3, text: 'Review 2 on deleted movie' });
    await request(app)
      .post(`/api/movies/${movie2Id}/reviews`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ rating: 4, text: 'Review on kept movie' });

    const deleteRes = await request(app)
      .delete(`/api/movies/${movie1Id}`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(deleteRes.status).toBe(204);

    const remainingForMovie1 = await Review.countDocuments({ movie: movie1Id });
    const remainingForMovie2 = await Review.countDocuments({ movie: movie2Id });

    expect(remainingForMovie1).toBe(0);
    expect(remainingForMovie2).toBe(1);
  });
});
