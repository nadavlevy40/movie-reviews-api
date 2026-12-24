import { Router } from 'express';
import { authRouter } from './auth.routes';
import { healthRouter } from './health.routes';
import { movieRouter } from './movie.routes';
import { reviewRouter } from './review.routes';

const router = Router();

router.use('/health', healthRouter);
router.use('/api/auth', authRouter);
router.use('/api/movies', movieRouter);
router.use('/api/reviews', reviewRouter);

export { router as apiRouter };
