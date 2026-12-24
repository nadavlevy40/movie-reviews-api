import { Express } from 'express';
import path from 'path';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { env } from './env';

const swaggerOptions: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Movie Reviews API',
      version: '1.0.0',
      description:
        'RESTful API for movies, JWT authentication, and movie reviews built with Express, TypeScript, MongoDB (Mongoose), and Zod. Click **Authorize** and enter your JWT token (from `/api/auth/login` or `/api/auth/register`) to test protected endpoints.',
    },
    servers: [
      {
        url: `http://localhost:${env.PORT}`,
        description: 'Local development server',
      },
    ],
    tags: [
      { name: 'Health', description: 'Service liveness check' },
      { name: 'Auth', description: 'User registration, login, and profile endpoints' },
      { name: 'Movies', description: 'Movie catalog CRUD, search/filtering, and review stats' },
      { name: 'Reviews', description: 'Movie reviews CRUD with 1-review-per-user uniqueness' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Provide the JWT access token obtained from /api/auth/login or /api/auth/register',
        },
      },
      schemas: {
        HealthResponse: {
          type: 'object',
          required: ['status', 'service', 'environment', 'timestamp', 'uptime'],
          properties: {
            status: { type: 'string', example: 'ok' },
            service: { type: 'string', example: 'movie-reviews-api' },
            environment: { type: 'string', example: 'development' },
            timestamp: { type: 'string', format: 'date-time' },
            uptime: { type: 'number', example: 12.34 },
          },
        },
        ErrorResponse: {
          type: 'object',
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message'],
              properties: {
                code: { type: 'string', example: 'VALIDATION_ERROR' },
                message: { type: 'string', example: 'Request validation failed' },
                details: { type: 'object', nullable: true },
              },
            },
          },
        },
        PaginationMeta: {
          type: 'object',
          required: ['total', 'page', 'limit', 'totalPages'],
          properties: {
            total: { type: 'integer', example: 25 },
            page: { type: 'integer', example: 1 },
            limit: { type: 'integer', example: 10 },
            totalPages: { type: 'integer', example: 3 },
          },
        },
        User: {
          type: 'object',
          required: ['id', 'name', 'email', 'role', 'createdAt', 'updatedAt'],
          properties: {
            id: { type: 'string', example: '507f1f77bcf86cd799439011' },
            name: { type: 'string', example: 'Alice Johnson' },
            email: { type: 'string', format: 'email', example: 'alice@example.com' },
            role: { type: 'string', enum: ['user', 'admin'], example: 'user' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        RegisterInput: {
          type: 'object',
          required: ['name', 'email', 'password'],
          properties: {
            name: { type: 'string', minLength: 2, maxLength: 100, example: 'Alice Johnson' },
            email: { type: 'string', format: 'email', example: 'alice@example.com' },
            password: { type: 'string', minLength: 8, maxLength: 128, example: 'Password123!' },
          },
        },
        LoginInput: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email', example: 'demo@example.com' },
            password: { type: 'string', example: 'Password123!' },
          },
        },
        AuthResponse: {
          type: 'object',
          required: ['user', 'token'],
          properties: {
            user: { $ref: '#/components/schemas/User' },
            token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
          },
        },
        Movie: {
          type: 'object',
          required: [
            'id',
            'title',
            'description',
            'releaseYear',
            'genres',
            'director',
            'actors',
            'createdBy',
            'createdAt',
            'updatedAt',
          ],
          properties: {
            id: { type: 'string', example: '507f1f77bcf86cd799439100' },
            title: { type: 'string', example: 'Inception' },
            description: {
              type: 'string',
              example: 'A thief who steals corporate secrets through dream-sharing technology.',
            },
            releaseYear: { type: 'integer', minimum: 1888, example: 2010 },
            genres: {
              type: 'array',
              minItems: 1,
              items: { type: 'string', minLength: 1 },
              example: ['Sci-Fi', 'Thriller'],
            },
            director: { type: 'string', example: 'Christopher Nolan' },
            actors: {
              type: 'array',
              minItems: 1,
              items: { type: 'string', minLength: 1 },
              example: ['Leonardo DiCaprio', 'Joseph Gordon-Levitt', 'Elliot Page'],
            },
            createdBy: { type: 'string', example: '507f1f77bcf86cd799439011' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        MovieWithStats: {
          allOf: [
            { $ref: '#/components/schemas/Movie' },
            {
              type: 'object',
              required: ['reviewCount', 'averageRating'],
              properties: {
                reviewCount: { type: 'integer', minimum: 0, example: 3 },
                averageRating: { type: 'number', minimum: 0, maximum: 5, example: 4.67 },
              },
            },
          ],
          properties: {
            reviewCount: { type: 'integer', minimum: 0, example: 3 },
            averageRating: { type: 'number', minimum: 0, maximum: 5, example: 4.67 },
          },
        },
        CreateMovieInput: {
          type: 'object',
          required: ['title', 'description', 'releaseYear', 'genres', 'director', 'actors'],
          properties: {
            title: { type: 'string', minLength: 1, maxLength: 200, example: 'Dune: Part Two' },
            description: {
              type: 'string',
              minLength: 1,
              maxLength: 2000,
              example: 'Paul Atreides unites with the Fremen on Arrakis.',
            },
            releaseYear: { type: 'integer', minimum: 1888, example: 2024 },
            genres: {
              type: 'array',
              minItems: 1,
              items: { type: 'string', minLength: 1 },
              example: ['Sci-Fi', 'Adventure'],
            },
            director: { type: 'string', minLength: 1, maxLength: 120, example: 'Denis Villeneuve' },
            actors: {
              type: 'array',
              minItems: 1,
              items: { type: 'string', minLength: 1 },
              example: ['Timothee Chalamet', 'Zendaya', 'Rebecca Ferguson'],
            },
          },
        },
        UpdateMovieInput: {
          type: 'object',
          minProperties: 1,
          properties: {
            title: { type: 'string', minLength: 1, maxLength: 200 },
            description: { type: 'string', minLength: 1, maxLength: 2000 },
            releaseYear: { type: 'integer', minimum: 1888 },
            genres: {
              type: 'array',
              minItems: 1,
              items: { type: 'string', minLength: 1 },
            },
            director: { type: 'string', minLength: 1, maxLength: 120 },
            actors: {
              type: 'array',
              minItems: 1,
              items: { type: 'string', minLength: 1 },
            },
          },
        },
        PaginatedMoviesResponse: {
          type: 'object',
          required: ['data', 'pagination'],
          properties: {
            data: {
              type: 'array',
              items: { $ref: '#/components/schemas/Movie' },
            },
            pagination: { $ref: '#/components/schemas/PaginationMeta' },
          },
        },
        Review: {
          type: 'object',
          required: ['id', 'movie', 'user', 'rating', 'text', 'createdAt', 'updatedAt'],
          properties: {
            id: { type: 'string', example: '507f1f77bcf86cd799439200' },
            movie: { type: 'string', example: '507f1f77bcf86cd799439100' },
            user: { type: 'string', example: '507f1f77bcf86cd799439011' },
            rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
            text: { type: 'string', example: 'Visually breathtaking and deeply moving.' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        CreateReviewInput: {
          type: 'object',
          required: ['rating', 'text'],
          properties: {
            rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
            text: {
              type: 'string',
              minLength: 1,
              maxLength: 2000,
              example: 'An unforgettable cinematic experience.',
            },
          },
        },
        UpdateReviewInput: {
          type: 'object',
          minProperties: 1,
          properties: {
            rating: { type: 'integer', minimum: 1, maximum: 5, example: 4 },
            text: { type: 'string', minLength: 1, maxLength: 2000, example: 'Updated review text.' },
          },
        },
        PaginatedReviewsResponse: {
          type: 'object',
          required: ['data', 'pagination'],
          properties: {
            data: {
              type: 'array',
              items: { $ref: '#/components/schemas/Review' },
            },
            pagination: { $ref: '#/components/schemas/PaginationMeta' },
          },
        },
      },
    },
  },
  apis: [
    path.resolve(__dirname, '../routes/*.ts'),
    path.resolve(__dirname, '../routes/*.js'),
  ],
};

export const swaggerSpec = swaggerJsdoc(swaggerOptions);

export function setupSwagger(app: Express): void {
  app.get('/api-docs.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.status(200).json(swaggerSpec);
  });

  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    }),
  );
}
