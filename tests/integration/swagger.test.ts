import request from 'supertest';
import { app } from '../../src/app';

describe('Swagger / OpenAPI documentation (/api-docs)', () => {
  it('serves Swagger UI HTML at GET /api-docs/', async () => {
    const res = await request(app).get('/api-docs/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('Swagger UI');
  });

  it('serves a complete OpenAPI 3.0 spec at GET /api-docs.json covering all Auth, Movie, and Review endpoints', async () => {
    const res = await request(app).get('/api-docs.json');

    expect(res.status).toBe(200);
    expect(res.body.openapi).toMatch(/^3\.0\./);
    expect(res.body.components.securitySchemes.bearerAuth).toEqual(
      expect.objectContaining({
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      }),
    );

    const paths = res.body.paths as Record<string, Record<string, unknown>>;
    expect(paths['/health']).toHaveProperty('get');

    // Auth endpoints
    expect(paths['/api/auth/register']).toHaveProperty('post');
    expect(paths['/api/auth/login']).toHaveProperty('post');
    expect(paths['/api/auth/me']).toHaveProperty('get');

    // Movie endpoints
    expect(paths['/api/movies']).toHaveProperty('get');
    expect(paths['/api/movies']).toHaveProperty('post');
    expect(paths['/api/movies/{id}']).toHaveProperty('get');
    expect(paths['/api/movies/{id}']).toHaveProperty('patch');
    expect(paths['/api/movies/{id}']).toHaveProperty('delete');

    // Review endpoints
    expect(paths['/api/movies/{movieId}/reviews']).toHaveProperty('get');
    expect(paths['/api/movies/{movieId}/reviews']).toHaveProperty('post');
    expect(paths['/api/reviews/{id}']).toHaveProperty('get');
    expect(paths['/api/reviews/{id}']).toHaveProperty('patch');
    expect(paths['/api/reviews/{id}']).toHaveProperty('delete');

    // Key schemas including actors: string[] and movie review stats
    const schemas = res.body.components.schemas;
    expect(schemas.CreateMovieInput.required).toContain('actors');
    expect(schemas.CreateMovieInput.properties.actors).toEqual(
      expect.objectContaining({
        type: 'array',
        minItems: 1,
      }),
    );
    expect(schemas.MovieWithStats.properties).toHaveProperty('reviewCount');
    expect(schemas.MovieWithStats.properties).toHaveProperty('averageRating');
    expect(schemas.CreateReviewInput.properties).toHaveProperty('rating');
    expect(schemas.CreateReviewInput.properties).toHaveProperty('text');
  });
});
