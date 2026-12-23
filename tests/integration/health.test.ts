import request from 'supertest';
import { app } from '../../src/app';

describe('GET /health', () => {
  it('returns 200 and service health status', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      expect.objectContaining({
        status: 'ok',
        service: 'movie-reviews-api',
        environment: 'test',
      }),
    );
    expect(typeof response.body.timestamp).toBe('string');
    expect(typeof response.body.uptime).toBe('number');
  });
});
