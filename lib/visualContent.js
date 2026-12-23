export const EDIT_PAGES = ['/', '/about', '/notice', '/sero-day', '/sero-members', '/sero-ai-start', '/mentoring-day', '/sero-shop', '/sero-talk', '/member-directory', '/advisors', '/membership', '/proposal', '/partnership', '/activities'];
export const contentKey = path => `visual:${path}`;
export function safeValue(kind, value) {
  if (typeof value !== 'string' || value.length > 10000) return false;
  if (kind === 'text') return true;
  if (kind === 'href') return /^(\/(?!\/)|https:\/\/|mailto:|tel:|#)/i.test(value);
  if (kind === 'backgroundImage') return /^(\/(?!\/)|https:\/\/)/i.test(value);
  return kind === 'src' && /^(\/(?!\/)|https:\/\/)/i.test(value);
}
