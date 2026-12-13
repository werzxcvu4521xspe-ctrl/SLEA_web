
export const normalizeKoreanName = (value = '') => String(value).replace(/\s+/g, '').trim();

export const getSessionUserName = (user = {}) => (
  user.name
  || user.full_name
  || user.user_metadata?.name
  || user.user_metadata?.full_name
  || ''
);

export const getEffectiveRole = (role = 'visitor') => (
  ['visitor', 'entrepreneur_pending', 'entrepreneur', 'super_admin'].includes(role) ? role : 'visitor'
);

export const withEffectiveAdminRole = (user = {}) => ({
  ...user,
  role: getEffectiveRole(user.role || user.user_metadata?.role || 'visitor', getSessionUserName(user))
});

export const isSuperAdmin = (role) => role === 'super_admin';
