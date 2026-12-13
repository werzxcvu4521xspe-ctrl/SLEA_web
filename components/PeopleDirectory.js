'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { currentProfile, isAdministrator, uploadPhoto, removeUploads, friendlyError } from '@/lib/community';
import s from '@/app/association.module.css';

export default function PeopleDirectory({ kind }) {
  const [items, setItems] = useState([]);
  const [profile, setProfile] = useState(null);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const title = kind === 'advisor' ? '자문위원 소개' : '회원 소개';
  const admin = isAdministrator(profile);
  const load = useCallback(async () => {
    try { const r = await supabase.from('directory_entries').select('*').eq('kind', kind).order('created_at', { ascending: false }); if (r.error) throw r.error; setItems(r.data || []); setError(''); }
    catch (e) { setError(friendlyError(e)); } finally { setLoading(false); }
  }, [kind]);
  useEffect(() => {
    Promise.resolve().then(load); currentProfile().then(setProfile).catch(() => setProfile(null));
    const { data } = supabase.auth.onAuthStateChange(() => { setProfile(null); setDraft(null); setItems([]); setTimeout(() => { load(); currentProfile().then(setProfile).catch(() => setProfile(null)); }, 0); });
    return () => data.subscription.unsubscribe();
  }, [load]);
  useEffect(() => {
    let active = true;
    const url = photo ? URL.createObjectURL(photo) : '';
    Promise.resolve(url).then(value => { if (active) setPreview(value); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [photo]);
  async function save(event) {
    event.preventDefault(); if (!admin || busy) return; setBusy(true); let uploaded;
    try {
      if (photo) uploaded = await uploadPhoto(photo, profile.id);
      const fields = { kind, name: draft.name.trim(), organization: draft.organization.trim(), specialty: draft.specialty.trim(), bio: draft.bio.trim(), website: draft.website.trim(), photo_url: uploaded?.url || draft.photo_url, published: draft.published, consent_confirmed: draft.consent_confirmed };
      const r = draft.id ? await supabase.from('directory_entries').update(fields).eq('id', draft.id).select().single() : await supabase.from('directory_entries').insert(fields).select().single();
      if (r.error) throw r.error; setDraft(null); setPhoto(null); await load();
    } catch (e) { if (uploaded) await removeUploads([uploaded.path]); setError(friendlyError(e)); } finally { setBusy(false); }
  }
  async function remove(item) {
    if (!admin || busy || !window.confirm(`${item.name} 소개를 삭제하시겠습니까?`)) return; setBusy(true);
    try { const r = await supabase.from('directory_entries').delete().eq('id', item.id).select('id'); if (r.error || !r.data?.length) throw r.error || new Error('DELETE_FAILED'); await load(); }
    catch (e) { setError(friendlyError(e)); } finally { setBusy(false); }
  }
  const filtered = items.filter(i => (admin || i.published) && `${i.name} ${i.organization} ${i.specialty} ${i.bio}`.toLowerCase().includes(query.toLowerCase()));
  const pages = Math.max(1, Math.ceil(filtered.length / 6)); const activePage = Math.min(page, pages);
  return <main className={s.page}>
    <nav className={s.links} aria-label="협회 소개"><Link href="/member-directory">회원 소개</Link><Link href="/advisors">자문위원 소개</Link><Link href="/sero-members">회원사 이야기</Link><Link href="/sero-talk">세로 토크</Link></nav>
    <h1>{title}</h1>
    {error && <div className={s.status} role="alert">{error} <button onClick={load}>다시 시도</button></div>}
    {draft && admin ? <form className={s.form} onSubmit={save}>
      <h2>{draft.id ? '소개 수정' : '소개 등록'}</h2>
      <label>이름<input required maxLength={80} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
      <label>소속 / 브랜드<input maxLength={120} value={draft.organization} onChange={e => setDraft({ ...draft, organization: e.target.value })} /></label>
      <label>전문 분야<input maxLength={120} value={draft.specialty} onChange={e => setDraft({ ...draft, specialty: e.target.value })} /></label>
      <label>소개<textarea required maxLength={3000} value={draft.bio} onChange={e => setDraft({ ...draft, bio: e.target.value })} /></label>
      <label>공식 홈페이지<input type="url" pattern="https://.*" placeholder="https://" value={draft.website} onChange={e => setDraft({ ...draft, website: e.target.value })} /></label>
      <label>사진 (JPG, PNG, WebP / 5MB 이하)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setPhoto(e.target.files?.[0] || null)} /></label>
      {(preview || draft.photo_url) && <div className={s.preview}><img src={preview || draft.photo_url} alt="소개 사진 미리보기" /></div>}
      <label><span><input type="checkbox" checked={draft.consent_confirmed} onChange={e => setDraft({ ...draft, consent_confirmed: e.target.checked, published: e.target.checked && draft.published })} /> 본인에게 소개 내용과 사진의 공개 동의를 받았습니다.</span></label>
      <label><span><input type="checkbox" disabled={!draft.consent_confirmed} checked={draft.published} onChange={e => setDraft({ ...draft, published: e.target.checked })} /> 공개</span></label>
      <div className={s.toolbar}><button className={s.primary} disabled={busy}>{busy ? '저장 중…' : '저장'}</button><button type="button" disabled={busy} onClick={() => { setDraft(null); setPhoto(null); }}>취소</button></div>
    </form> : <>
      <div className={s.toolbar}><input aria-label="소개 검색" type="search" placeholder="이름, 소속, 전문 분야 검색" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} />{admin && <button className={s.primary} onClick={() => { setPhoto(null); setDraft({ name: '', organization: '', specialty: '', bio: '', website: '', photo_url: '', published: false, consent_confirmed: false }); }}>소개 등록</button>}</div>
      {loading ? <p role="status">소개를 불러오는 중입니다.</p> : <div className={s.grid}>{filtered.slice((activePage - 1) * 6, activePage * 6).map(i => <article className={s.person} key={i.id}>
        {i.photo_url && <img src={i.photo_url} alt={`${i.name} 소개 사진`} loading="lazy" />}<div><p className={s.meta}>{i.specialty}</p><h2>{i.name}</h2><p>{i.organization}</p><p className={s.body}>{i.bio}</p>{i.website.startsWith('https://') && <p><a href={i.website} target="_blank" rel="noopener noreferrer">공식 홈페이지</a></p>}{admin && <><p className={s.meta}>{i.published ? '공개' : '비공개'}</p><div className={s.toolbar}><button disabled={busy} onClick={() => { setPhoto(null); setDraft({ ...i }); }}>수정</button><button disabled={busy} onClick={() => remove(i)}>삭제</button></div></>}</div>
      </article>)}</div>}
      {!loading && !error && !filtered.length && <p>등록된 소개가 없습니다.</p>}
      <nav className={s.pagination} aria-label="소개 페이지"><button disabled={activePage === 1} onClick={() => setPage(activePage - 1)}>이전</button><span>{activePage} / {pages}</span><button disabled={activePage === pages} onClick={() => setPage(activePage + 1)}>다음</button></nav>
    </>}
  </main>;
}
