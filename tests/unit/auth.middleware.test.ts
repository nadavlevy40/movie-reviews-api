import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { authenticate, authorize } from '../../src/middlewares/auth.middleware';
import { AppError } from '../../src/utils/AppError';

jest.mock('jsonwebtoken', () => ({
  verify: jest.fn(),
}));

describe('auth middleware', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: jest.MockedFunction<NextFunction>;

  beforeEach(() => {
    req = { headers: {} };
    res = {};
    next = jest.fn();
    jest.clearAllMocks();
  });

  describe('authenticate', () => {
    it('passes 401 AppError when Authorization header is missing', () => {
      authenticate(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledTimes(1);
      const err = next.mock.calls[0][0] as unknown as AppError;
      expect(err).toBeInstanceOf(AppError);
      expect(err.statusCode).toBe(401);
      expect(err.code).toBe('UNAUTHORIZED');
    });

    it('passes 401 AppError when Authorization header is not Bearer', () => {
      req.headers = { authorization: 'Basic abc123' };

      authenticate(req as Request, res as Response, next);

      const err = next.mock.calls[0][0] as unknown as AppError;
      expect(err).toBeInstanceOf(AppError);
      expect(err.statusCode).toBe(401);
    });

    it('passes 401 AppError when JWT verification fails', () => {
      req.headers = { authorization: 'Bearer invalid-token' };
      (jwt.verify as jest.Mock).mockImplementation(() => {
        throw new Error('invalid token');
      });

      authenticate(req as Request, res as Response, next);

      const err = next.mock.calls[0][0] as unknown as AppError;
      expect(err).toBeInstanceOf(AppError);
      expect(err.statusCode).toBe(401);
      expect(err.code).toBe('UNAUTHORIZED');
    });

    it('attaches req.user and calls next() when Bearer token is valid', () => {
      req.headers = { authorization: 'Bearer valid-token' };
      (jwt.verify as jest.Mock).mockReturnValue({
        sub: '507f1f77bcf86cd799439011',
        email: 'alice@example.com',
        role: 'user',
      });

      authenticate(req as Request, res as Response, next);

      expect(jwt.verify).toHaveBeenCalledWith('valid-token', expect.any(String));
      expect(req.user).toEqual({
        id: '507f1f77bcf86cd799439011',
        email: 'alice@example.com',
        role: 'user',
      });
      expect(next).toHaveBeenCalledWith();
    });
  });

  describe('authorize', () => {
    it('calls next() when user has an allowed role', () => {
      req.user = { id: 'user-1', email: 'admin@example.com', role: 'admin' };

      authorize('admin')(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('passes 403 AppError when user does not have an allowed role', () => {
      req.user = { id: 'user-1', email: 'alice@example.com', role: 'user' };

      authorize('admin')(req as Request, res as Response, next);

      const err = next.mock.calls[0][0] as unknown as AppError;
      expect(err).toBeInstanceOf(AppError);
      expect(err.statusCode).toBe(403);
      expect(err.code).toBe('FORBIDDEN');
    });

    it('passes 401 AppError when req.user is missing', () => {
      authorize('admin')(req as Request, res as Response, next);

      const err = next.mock.calls[0][0] as unknown as AppError;
      expect(err).toBeInstanceOf(AppError);
      expect(err.statusCode).toBe(401);
      expect(err.code).toBe('UNAUTHORIZED');
    });
  });
});
