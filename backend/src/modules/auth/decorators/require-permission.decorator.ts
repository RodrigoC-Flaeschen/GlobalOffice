import { SetMetadata } from '@nestjs/common';
export type PermissionAction = 'view' | 'create' | 'edit' | 'delete';
export const REQUIRE_PERMISSION_KEY = 'requirePermission';
export const RequirePermission = (resource: string, action: PermissionAction) =>
  SetMetadata(REQUIRE_PERMISSION_KEY, { resource, action });
