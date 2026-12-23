import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { IUser, User } from '../models/user.model';
import { PublicUser } from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

const BCRYPT_SALT_ROUNDS = 10;

export interface AuthResult {
  user: PublicUser;
  token: string;
}

function toPublicUser(user: Pick<IUser, '_id' | 'name' | 'email' | 'role' | 'createdAt' | 'updatedAt'>): PublicUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function signToken(user: PublicUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    },
  );
}

export const authService = {
  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await User.findOne({ email: input.email });
    if (existing) {
      throw new AppError('Email is already registered', 409, 'CONFLICT');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

    const createdUser = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'user',
    });

    const user = toPublicUser(createdUser);
    const token = signToken(user);

    return { user, token };
  },

  async login(input: LoginInput): Promise<AuthResult> {
    const existingUser = await User.findOne({ email: input.email }).select('+passwordHash');
    if (!existingUser) {
      throw new AppError('Invalid email or password', 401, 'UNAUTHORIZED');
    }

    const isPasswordValid = await bcrypt.compare(input.password, existingUser.passwordHash);
    if (!isPasswordValid) {
      throw new AppError('Invalid email or password', 401, 'UNAUTHORIZED');
    }

    const user = toPublicUser(existingUser);
    const token = signToken(user);

    return { user, token };
  },

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const existingUser = await User.findById(userId);
    if (!existingUser) {
      throw new AppError('User not found', 401, 'UNAUTHORIZED');
    }

    return toPublicUser(existingUser);
  },
};
