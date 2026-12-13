import { supabase } from '@/lib/supabaseClient';

export const ROLE_LABELS = { visitor: '일반 회원', entrepreneur_pending: '승인 대기', entrepreneur: '정회원', super_admin: '최고관리자' };
export const canParticipate = (profile) => profile?.status === 'active' && ['entrepreneur', 'super_admin'].includes(profile.role);
export const isAdministrator = (profile) => profile?.status === 'active' && profile.role === 'super_admin';
export const COMMUNITY_TYPES = ['자유 게시판', '동아리 소식', 'MOU 제안', '콜라보 프로젝트', '사업 정보'];

export async function currentProfile() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  const result = await supabase.from('profiles').select('id,name,role,status').eq('id', user.id).single();
  if (result.error) throw result.error;
  return result.data;
}

export async function uploadPhoto(file, userId) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error('사진은 JPG, PNG, WebP 형식으로 5MB 이하만 첨부할 수 있습니다.');
  }
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from('community-media').upload(path, file, { contentType: file.type });
  if (error) throw error;
  return { path, url: supabase.storage.from('community-media').getPublicUrl(path).data.publicUrl };
}

export async function removeUploads(paths) {
  if (paths.length) await supabase.storage.from('community-media').remove(paths);
}

export function friendlyError(error) {
  return error?.message?.startsWith('사진은') ? error.message : '저장소에 연결하지 못했거나 처리 권한이 없습니다. 잠시 후 다시 시도해 주세요.';
}
