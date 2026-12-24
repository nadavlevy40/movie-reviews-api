import {
  createReviewSchema,
  listReviewsQuerySchema,
  updateReviewSchema,
} from '../../src/validators/review.validator';

describe('review validators', () => {
  describe('createReviewSchema', () => {
    it('accepts valid rating (1-5) and trimmed text', () => {
      const parsed = createReviewSchema.parse({
        rating: 5,
        text: '  Masterpiece of sci-fi filmmaking!  ',
      });

      expect(parsed).toEqual({
        rating: 5,
        text: 'Masterpiece of sci-fi filmmaking!',
      });
    });

    it('rejects rating below 1 or above 5', () => {
      expect(createReviewSchema.safeParse({ rating: 0, text: 'Too low' }).success).toBe(false);
      expect(createReviewSchema.safeParse({ rating: 6, text: 'Too high' }).success).toBe(false);
    });

    it('rejects non-integer rating', () => {
      expect(createReviewSchema.safeParse({ rating: 3.5, text: 'Half star' }).success).toBe(false);
    });

    it('rejects empty or whitespace-only text', () => {
      expect(createReviewSchema.safeParse({ rating: 4, text: '   ' }).success).toBe(false);
    });
  });

  describe('updateReviewSchema', () => {
    it('accepts partial updates for rating or text', () => {
      expect(updateReviewSchema.parse({ rating: 4 })).toEqual({ rating: 4 });
      expect(updateReviewSchema.parse({ text: '  Updated thoughts  ' })).toEqual({
        text: 'Updated thoughts',
      });
    });

    it('rejects empty update payload', () => {
      expect(updateReviewSchema.safeParse({}).success).toBe(false);
    });
  });

  describe('listReviewsQuerySchema', () => {
    it('applies pagination defaults and coerces query parameters', () => {
      expect(listReviewsQuerySchema.parse({})).toEqual({ page: 1, limit: 10 });
      expect(listReviewsQuerySchema.parse({ page: '2', limit: '5' })).toEqual({
        page: 2,
        limit: 5,
      });
    });
  });
});
