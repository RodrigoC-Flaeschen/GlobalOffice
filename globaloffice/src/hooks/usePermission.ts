/*
 * usePermission hook — checks user's permissions for a specific resource key
 * Looks up permissions from the dynamic menu response
 */

import { useMenu } from "./useMenu";

export function usePermission(resourceKey: string) {
  const { menu } = useMenu();

  const findPermission = () => {
    if (!menu) return null;
    for (const item of menu.items) {
      if (item.children) {
        const child = item.children.find((c) => c.key === resourceKey);
        if (child?.permissions) return child.permissions;
      }
    }
    return null;
  };

  const perm = findPermission();
  return {
    canView: perm?.canView ?? false,
    canCreate: perm?.canCreate ?? false,
    canEdit: perm?.canEdit ?? false,
    canDelete: perm?.canDelete ?? false,
  };
}
