import { supabase } from '@/lib/supabaseClient';

const toRow = (section, userId) => ({
  id: section.id,
  page: section.page,
  area: section.area,
  title: section.title || '',
  subtitle: section.subtitle || '',
  body: section.body || '',
  image_url: section.imageUrl || '',
  cta_label: section.ctaLabel || '',
  cta_href: section.ctaHref || '/',
  status: section.status || 'published',
  updated_at: new Date().toISOString(),
  updated_by: userId || null
});

export const sectionFromRow = (row) => ({
  id: row.id,
  page: row.page,
  area: row.area,
  title: row.title || '',
  subtitle: row.subtitle || '',
  body: row.body || '',
  imageUrl: row.image_url || '',
  ctaLabel: row.cta_label || '',
  ctaHref: row.cta_href || '/',
  status: row.status || 'published',
  updatedAt: row.updated_at?.slice(0, 10) || ''
});

export async function loadSiteSections() {
  const { data, error } = await supabase.from('site_sections').select('*').order('page').order('id');
  if (error) throw error;
  return (data || []).map(sectionFromRow);
}

export async function saveSiteSections(sections) {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from('site_sections').upsert(sections.map(section => toRow(section, user?.id)), { onConflict: 'id' });
  if (error) throw error;
}

export async function resetSiteSections() {
  const { error } = await supabase.from('site_sections').delete().neq('id', '');
  if (error) throw error;
}
