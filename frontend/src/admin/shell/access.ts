import type { MessageKey } from '../../i18n';
import type { Role } from '../auth/auth';

export interface Section {
  path: string;
  label: MessageKey;
  /** Roles that see the section; an employee with any of them gets it (specs/staff-roles). */
  roles: Role[];
}

const STAFF: Role[] = ['ADMIN', 'MASTER', 'SELLER'];
const SELLERS: Role[] = ['ADMIN', 'SELLER'];

/** Menu of the admin in its order; the same list guards direct links. */
export const SECTIONS: Section[] = [
  { path: '', label: 'admin.menu.orders', roles: STAFF },
  { path: 'orders/new', label: 'admin.menu.newOrder', roles: SELLERS },
  { path: 'requests', label: 'admin.menu.requests', roles: SELLERS },
  { path: 'prices', label: 'admin.menu.prices', roles: STAFF },
  { path: 'staff', label: 'admin.menu.staff', roles: ['ADMIN'] },
  { path: 'security', label: 'admin.menu.security', roles: STAFF },
];

export function allowed(roles: Role[], section: Section): boolean {
  return section.roles.some((role) => roles.includes(role));
}

export function sectionRoles(path: string): Role[] {
  const section = SECTIONS.find((s) => s.path === path);
  return section ? section.roles : STAFF;
}
