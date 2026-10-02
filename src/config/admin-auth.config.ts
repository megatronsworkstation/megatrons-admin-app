export const ADMIN_AUTH_CONFIG = {
  // Toggle during initial UI mock-ups; flip to true for strict production enforcement
  ENFORCE_AUTH: false,

  AUTH_COOKIE_NAME: 'megatron_staff_token',
  SIGN_IN_ROUTE: '/login',

  // Allowed staff roles
  AUTHORIZED_ROLES: ['admin', 'staff'],
};
