import { UserRole } from '@prisma/client';
import { forbidden } from '../api/errors';

export function assertRole(userRole: UserRole, allowed: UserRole[]): void {
  if (!allowed.includes(userRole)) {
    throw forbidden('Insufficient permissions for this action');
  }
}

export function isAdmin(role: UserRole): boolean {
  return role === UserRole.ADMIN;
}

export function canManageSystem(role: UserRole): boolean {
  return role === UserRole.ADMIN || role === UserRole.OPERATOR;
}
