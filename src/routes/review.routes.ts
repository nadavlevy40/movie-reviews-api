import { Router } from 'express';
import { reviewController } from '../controllers/review.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate';
import { reviewIdParamsSchema, updateReviewSchema } from '../validators/review.validator';

const reviewRouter = Router();

/**
 * @openapi
 * /api/reviews/{id}:
 *   get:
 *     summary: Get a single review by ID
 *     tags:
 *       - Reviews
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Review details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [review]
 *               properties:
 *                 review:
 *                   $ref: '#/components/schemas/Review'
 *       400:
 *         description: Invalid review ID format
 *       404:
 *         description: Review not found
 */
reviewRouter.get('/:id', validate({ params: reviewIdParamsSchema }), reviewController.getById);

/**
 * @openapi
 * /api/reviews/{id}:
 *   patch:
 *     summary: Update a review (owner or admin only)
 *     tags:
 *       - Reviews
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateReviewInput'
 *     responses:
 *       200:
 *         description: Review updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [review]
 *               properties:
 *                 review:
 *                   $ref: '#/components/schemas/Review'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (not owner or admin)
 *       404:
 *         description: Review not found
 */
reviewRouter.patch(
  '/:id',
  authenticate,
  validate({ params: reviewIdParamsSchema, body: updateReviewSchema }),
  reviewController.update,
);

/**
 * @openapi
 * /api/reviews/{id}:
 *   delete:
 *     summary: Delete a review (owner or admin only)
 *     tags:
 *       - Reviews
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Review deleted
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (not owner or admin)
 *       404:
 *         description: Review not found
 */
reviewRouter.delete(
  '/:id',
  authenticate,
  validate({ params: reviewIdParamsSchema }),
  reviewController.remove,
);

export { reviewRouter };
