import { z } from 'zod';
import { idParamSchema } from './common.validator';

const MAX_RELEASE_YEAR = new Date().getFullYear() + 5;

const trimmedNonEmptyStringArray = (label: string) =>
  z
    .array(z.string().trim().min(1, `${label} entry cannot be empty`))
    .min(1, `At least one ${label.toLowerCase()} is required`);

export const createMovieSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().min(1, 'Description is required').max(2000),
  releaseYear: z.coerce
    .number()
    .int('Release year must be an integer')
    .min(1888, 'Release year must be 1888 or later')
    .max(MAX_RELEASE_YEAR, `Release year must be ${MAX_RELEASE_YEAR} or earlier`),
  genres: trimmedNonEmptyStringArray('Genre'),
  director: z.string().trim().min(1, 'Director is required').max(120),
  actors: trimmedNonEmptyStringArray('Actor'),
});

export const updateMovieSchema = createMovieSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listMoviesQuerySchema = z.object({
  search: z.string().trim().min(1).optional(),
  genre: z.string().trim().min(1).optional(),
  year: z.coerce.number().int().min(1888).max(MAX_RELEASE_YEAR).optional(),
  actor: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sortBy: z.enum(['createdAt', 'releaseYear', 'title']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const movieIdParamsSchema = idParamSchema;

export type CreateMovieInput = z.infer<typeof createMovieSchema>;
export type UpdateMovieInput = z.infer<typeof updateMovieSchema>;
export type ListMoviesQuery = z.infer<typeof listMoviesQuerySchema>;
