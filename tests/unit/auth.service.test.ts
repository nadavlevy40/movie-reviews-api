import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../../src/models/user.model';
import { authService } from '../../src/services/auth.service';
import { AppError } from '../../src/utils/AppError';

jest.mock('../../src/models/user.model', () => ({
  User: {
    findOne: jest.fn(),
    create: jest.fn(),
    findById: jest.fn(),
  },
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

jest.mock('jsonwebtoken', () => ({
  sign: jest.fn(),
  verify: jest.fn(),
}));

describe('authService', () => {
  const mockCreatedAt = new Date('2026-01-01T00:00:00.000Z');
  const mockUpdatedAt = new Date('2026-01-01T00:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('hashes the password, forces role to user, creates the user, and returns user + token', async () => {
      (User.findOne as jest.Mock).mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
      (User.create as jest.Mock).mockResolvedValue({
        _id: { toString: () => '507f1f77bcf86cd799439011' },
        name: 'Alice',
        email: 'alice@example.com',
        passwordHash: 'hashed-password',
        role: 'user',
        createdAt: mockCreatedAt,
        updatedAt: mockUpdatedAt,
      });
      (jwt.sign as jest.Mock).mockReturnValue('signed-jwt-token');

      const result = await authService.register({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      expect(User.findOne).toHaveBeenCalledWith({ email: 'alice@example.com' });
      expect(bcrypt.hash).toHaveBeenCalledWith('Password123!', expect.any(Number));
      expect(User.create).toHaveBeenCalledWith({
        name: 'Alice',
        email: 'alice@example.com',
        passwordHash: 'hashed-password',
        role: 'user',
      });
      expect(jwt.sign).toHaveBeenCalledWith(
        { sub: '507f1f77bcf86cd799439011', email: 'alice@example.com', role: 'user' },
        expect.any(String),
        expect.objectContaining({ expiresIn: expect.anything() }),
      );
      expect(result).toEqual({
        user: {
          id: '507f1f77bcf86cd799439011',
          name: 'Alice',
          email: 'alice@example.com',
          role: 'user',
          createdAt: mockCreatedAt,
          updatedAt: mockUpdatedAt,
        },
        token: 'signed-jwt-token',
      });
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('throws 409 CONFLICT when email is already registered', async () => {
      (User.findOne as jest.Mock).mockResolvedValue({ _id: 'existing-id' });

      await expect(
        authService.register({
          name: 'Alice',
          email: 'alice@example.com',
          password: 'Password123!',
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'CONFLICT',
      });

      expect(User.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('validates credentials and returns user + token', async () => {
      const mockSelect = jest.fn().mockResolvedValue({
        _id: { toString: () => '507f1f77bcf86cd799439011' },
        name: 'Alice',
        email: 'alice@example.com',
        passwordHash: 'hashed-password',
        role: 'user',
        createdAt: mockCreatedAt,
        updatedAt: mockUpdatedAt,
      });
      (User.findOne as jest.Mock).mockReturnValue({ select: mockSelect });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (jwt.sign as jest.Mock).mockReturnValue('signed-jwt-token');

      const result = await authService.login({
        email: 'alice@example.com',
        password: 'Password123!',
      });

      expect(User.findOne).toHaveBeenCalledWith({ email: 'alice@example.com' });
      expect(mockSelect).toHaveBeenCalledWith('+passwordHash');
      expect(bcrypt.compare).toHaveBeenCalledWith('Password123!', 'hashed-password');
      expect(result.token).toBe('signed-jwt-token');
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user.email).toBe('alice@example.com');
    });

    it('throws 401 UNAUTHORIZED when user is not found', async () => {
      const mockSelect = jest.fn().mockResolvedValue(null);
      (User.findOne as jest.Mock).mockReturnValue({ select: mockSelect });

      await expect(
        authService.login({
          email: 'missing@example.com',
          password: 'Password123!',
        }),
      ).rejects.toBeInstanceOf(AppError);

      await expect(
        authService.login({
          email: 'missing@example.com',
          password: 'Password123!',
        }),
      ).rejects.toMatchObject({
        statusCode: 401,
        code: 'UNAUTHORIZED',
      });
    });

    it('throws 401 UNAUTHORIZED when password does not match', async () => {
      const mockSelect = jest.fn().mockResolvedValue({
        _id: { toString: () => '507f1f77bcf86cd799439011' },
        name: 'Alice',
        email: 'alice@example.com',
        passwordHash: 'hashed-password',
        role: 'user',
      });
      (User.findOne as jest.Mock).mockReturnValue({ select: mockSelect });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        authService.login({
          email: 'alice@example.com',
          password: 'WrongPassword!',
        }),
      ).rejects.toMatchObject({
        statusCode: 401,
        code: 'UNAUTHORIZED',
      });
    });
  });

  describe('getCurrentUser', () => {
    it('returns the sanitized user when found', async () => {
      (User.findById as jest.Mock).mockResolvedValue({
        _id: { toString: () => '507f1f77bcf86cd799439011' },
        name: 'Alice',
        email: 'alice@example.com',
        role: 'user',
        createdAt: mockCreatedAt,
        updatedAt: mockUpdatedAt,
      });

      const user = await authService.getCurrentUser('507f1f77bcf86cd799439011');

      expect(User.findById).toHaveBeenCalledWith('507f1f77bcf86cd799439011');
      expect(user).toEqual({
        id: '507f1f77bcf86cd799439011',
        name: 'Alice',
        email: 'alice@example.com',
        role: 'user',
        createdAt: mockCreatedAt,
        updatedAt: mockUpdatedAt,
      });
    });

    it('throws 401 UNAUTHORIZED when user no longer exists', async () => {
      (User.findById as jest.Mock).mockResolvedValue(null);

      await expect(authService.getCurrentUser('507f1f77bcf86cd799439011')).rejects.toMatchObject({
        statusCode: 401,
        code: 'UNAUTHORIZED',
      });
    });
  });
});
