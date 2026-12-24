import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const defaultMongoUri = 'mongodb://localhost:27017/movie-reviews-api';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGO_URI: z.string().min(1).optional(),
  MONGODB_URI: z.string().min(1).optional(),
  CORS_ORIGIN: z.string().default('*'),
  JWT_SECRET: z.string().min(1).default('dev-only-jwt-secret'),
  JWT_EXPIRES_IN: z.string().min(1).default('15m'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const resolvedMongoUri = parsed.data.MONGO_URI ?? parsed.data.MONGODB_URI ?? defaultMongoUri;

export const env = {
  NODE_ENV: parsed.data.NODE_ENV,
  PORT: parsed.data.PORT,
  MONGO_URI: resolvedMongoUri,
  MONGODB_URI: resolvedMongoUri,
  CORS_ORIGIN: parsed.data.CORS_ORIGIN,
  JWT_SECRET: parsed.data.JWT_SECRET,
  JWT_EXPIRES_IN: parsed.data.JWT_EXPIRES_IN,
};
