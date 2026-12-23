import { loginSchema, registerSchema } from '../../src/validators/auth.validator';

describe('auth validators', () => {
  describe('registerSchema', () => {
    it('accepts valid registration data, trims strings, and lowercases email', () => {
      const result = registerSchema.parse({
        name: '  Alice Johnson  ',
        email: '  Alice@Example.COM  ',
        password: 'Password123!',
      });

      expect(result).toEqual({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'Password123!',
      });
    });

    it('strips any role field provided in registration payload', () => {
      const result = registerSchema.parse({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
        role: 'admin',
      });

      expect(result).not.toHaveProperty('role');
    });

    it('rejects a name shorter than 2 characters', () => {
      const parsed = registerSchema.safeParse({
        name: 'A',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      expect(parsed.success).toBe(false);
    });

    it('rejects an invalid email address', () => {
      const parsed = registerSchema.safeParse({
        name: 'Alice',
        email: 'not-an-email',
        password: 'Password123!',
      });

      expect(parsed.success).toBe(false);
    });

    it('rejects a password shorter than 8 characters', () => {
      const parsed = registerSchema.safeParse({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'short',
      });

      expect(parsed.success).toBe(false);
    });
  });

  describe('loginSchema', () => {
    it('accepts valid login credentials and normalizes email', () => {
      const result = loginSchema.parse({
        email: '  Bob@Example.COM ',
        password: 'Password123!',
      });

      expect(result).toEqual({
        email: 'bob@example.com',
        password: 'Password123!',
      });
    });

    it('rejects an invalid email address', () => {
      const parsed = loginSchema.safeParse({
        email: 'bad-email',
        password: 'Password123!',
      });

      expect(parsed.success).toBe(false);
    });

    it('rejects an empty password', () => {
      const parsed = loginSchema.safeParse({
        email: 'bob@example.com',
        password: '',
      });

      expect(parsed.success).toBe(false);
    });
  });
});
