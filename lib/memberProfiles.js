import { supabase } from '@/lib/supabaseClient';
import { getEffectiveRole, getSessionUserName, withEffectiveAdminRole } from '@/lib/roles';

export const profileToMember = (profile = {}) => withEffectiveAdminRole({
  id: profile.id,
  name: profile.name || '',
  brand: profile.brand || '',
  email: profile.email || '',
  phone: profile.phone || '',
  role: profile.role || 'visitor',
  status: profile.status || 'active',
  feePaid: Boolean(profile.fee_paid),
  joinedAt: profile.joined_at?.slice(0, 10) || profile.created_at?.slice(0, 10) || '',
  memo: profile.memo || ''
});

export const memberToProfile = (member = {}) => ({
  id: member.id,
  name: member.name || '',
  brand: member.brand || '',
  email: member.email || '',
  phone: member.phone || '',
  role: member.role || 'visitor',
  status: member.status || 'active',
  fee_paid: Boolean(member.feePaid),
  joined_at: member.joinedAt || new Date().toISOString().slice(0, 10),
  memo: member.memo || ''
});

const userToProfile = (user = {}) => {
  const metadata = user.user_metadata || {};
  const name = getSessionUserName(user);
  const role = ['entrepreneur', 'entrepreneur_pending'].includes(metadata.role) ? 'entrepreneur_pending' : 'visitor';

  return {
    id: user.id,
    email: user.email || '',
    name,
    brand: metadata.brand || metadata.company_name || metadata.companyName || '',
    phone: metadata.phone || '',
    role,
    status: role === 'entrepreneur_pending' ? 'pending' : 'active',
    fee_paid: role === 'super_admin',
    joined_at: new Date().toISOString().slice(0, 10),
    memo: ''
  };
};

export const ensureCurrentUserProfile = async (user) => {
  if (!user?.id) return null;

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error && error.code !== 'PGRST116') throw error;

  const baseProfile = userToProfile(user);
  if (profile) {
    const effectiveRole = getEffectiveRole(profile.role || baseProfile.role, profile.name || baseProfile.name);
    if (effectiveRole !== profile.role) {
      const { data: updatedProfile, error: updateError } = await supabase
        .from('profiles')
        .update({ role: effectiveRole, status: effectiveRole === 'entrepreneur_pending' ? 'pending' : profile.status })
        .eq('id', user.id)
        .select('*')
        .single();
      if (updateError) throw updateError;
      return updatedProfile;
    }
    return profile;
  }

  const { data: insertedProfile, error: insertError } = await supabase
    .from('profiles')
    .insert(baseProfile)
    .select('*')
    .single();

  if (insertError) throw insertError;
  return insertedProfile;
};

export const getCurrentUserRole = async (user) => {
  const profile = await ensureCurrentUserProfile(user);
  if (!profile || ['paused', 'left'].includes(profile.status)) return 'visitor';
  return profileToMember(profile).role;
};

export const listMemberProfiles = async () => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('joined_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(profileToMember);
};

export const updateMemberProfile = async (memberId, fields) => {
  const { data, error } = await supabase
    .from('profiles')
    .update(fields)
    .eq('id', memberId)
    .select('*')
    .single();

  if (error) throw error;
  return profileToMember(data);
};

export const deleteMemberProfile = async (memberId) => {
  const { error } = await supabase
    .from('profiles')
    .delete()
    .eq('id', memberId);

  if (error) throw error;
};
