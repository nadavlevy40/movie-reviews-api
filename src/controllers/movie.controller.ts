import { Request, Response } from 'express';
import { movieService } from '../services/movie.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import {
  CreateMovieInput,
  ListMoviesQuery,
  UpdateMovieInput,
} from '../validators/movie.validator';

export const movieController = {
  create: asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw AppError.unauthorized('Authentication required');
    }

    const movie = await movieService.createMovie(req.body as CreateMovieInput, req.user.id);
    res.status(201).json({ movie });
  }),

  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await movieService.listMovies(req.query as unknown as ListMoviesQuery);
    res.status(200).json(result);
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const movie = await movieService.getMovieById(req.params.id);
    res.status(200).json({ movie });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw AppError.unauthorized('Authentication required');
    }

    const movie = await movieService.updateMovie(
      req.params.id,
      req.body as UpdateMovieInput,
      req.user,
    );
    res.status(200).json({ movie });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw AppError.unauthorized('Authentication required');
    }

    await movieService.deleteMovie(req.params.id, req.user);
    res.status(204).send();
  }),
};
