import { AuthenticatedUser } from '../types/auth.types';
import { AppError } from './AppError';

export function ensureOwnerOrAdmin(
  ownerId: string,
  user: AuthenticatedUser,
  resourceName = 'resource',
): void {
  if (user.role === 'admin' || ownerId === user.id) {
    return;
  }

  throw AppError.forbidden(`You do not have permission to modify this ${resourceName}`);
}
