import bcrypt from 'bcryptjs';
import { IUser, User } from '../models/user.model';
import { PublicUser } from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { signAccessToken } from '../utils/jwt';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

const BCRYPT_SALT_ROUNDS = 10;

export interface AuthResult {
  user: PublicUser;
  token: string;
}

type SerializableUser = Pick<
  IUser,
  '_id' | 'name' | 'email' | 'role' | 'createdAt' | 'updatedAt'
>;

function toPublicUser(user: SerializableUser): PublicUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function buildAuthResult(userDoc: SerializableUser): AuthResult {
  const user = toPublicUser(userDoc);
  const token = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  return { user, token };
}

export const authService = {
  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await User.findOne({ email: input.email });
    if (existing) {
      throw AppError.conflict('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

    const createdUser = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'user',
    });

    return buildAuthResult(createdUser);
  },

  async login(input: LoginInput): Promise<AuthResult> {
    const existingUser = await User.findOne({ email: input.email }).select('+passwordHash');
    if (!existingUser) {
      throw AppError.unauthorized('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(input.password, existingUser.passwordHash);
    if (!isPasswordValid) {
      throw AppError.unauthorized('Invalid email or password');
    }

    return buildAuthResult(existingUser);
  },

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const existingUser = await User.findById(userId);
    if (!existingUser) {
      throw AppError.unauthorized('User not found');
    }

    return toPublicUser(existingUser);
  },
};
