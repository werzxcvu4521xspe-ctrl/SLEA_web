'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { currentProfile, canParticipate, isAdministrator, COMMUNITY_TYPES, uploadPhoto, removeUploads, friendlyError } from '@/lib/community';
import s from '@/app/association.module.css';

export default function CommunityBoard() {
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [category, setCategory] = useState('전체');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [comments, setComments] = useState([]);
  const [comment, setComment] = useState('');
  const [draft, setDraft] = useState(null);
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const permitted = canParticipate(profile);
  const canReadComments = permitted;
  async function refresh() {
    try { const r = await supabase.from('community_posts').select('*').order('created_at', { ascending: false }); if (r.error) throw r.error; setPosts(r.data || []); setError(''); }
    catch (e) { setError(friendlyError(e)); } finally { setLoading(false); }
  }
  useEffect(() => {
    Promise.resolve().then(refresh);
    const load = () => currentProfile().then(setProfile).catch(() => setProfile(null));
    load();
    const { data } = supabase.auth.onAuthStateChange(() => { setProfile(null); setTimeout(load, 0); });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let active = true;
    const urls = files.map(file => URL.createObjectURL(file));
    Promise.resolve(urls).then(value => { if (active) setPreviews(value); });
    return () => { active = false; urls.forEach(url => URL.revokeObjectURL(url)); };
  }, [files]);
  const selectedId = selected?.id;
  useEffect(() => {
    let cancelled = false;
    setComments([]);
    if (selectedId && canReadComments) supabase.from('community_comments').select('*').eq('post_id', selectedId).order('created_at').then(r => {
      if (!cancelled) { if (r.error) setError(friendlyError(r.error)); else setComments(r.data || []); }
    });
    return () => { cancelled = true; };
  }, [selectedId, canReadComments]);
  const owns = item => permitted && (item.author_id === profile.id || isAdministrator(profile));
  const filtered = posts.filter(p => (category === '전체' || p.category === category) && `${p.title} ${p.body} ${p.author_name}`.toLowerCase().includes(query.toLowerCase()));
  const pages = Math.max(1, Math.ceil(filtered.length / 5));
  const activePage = Math.min(page, pages);
  async function save(event) {
    event.preventDefault(); if (!permitted || busy) return;
    setBusy(true); setError(''); const uploaded = []; let saved = false;
    try {
      for (const file of files) uploaded.push(await uploadPhoto(file, profile.id));
      const fields = { title: draft.title.trim(), body: draft.body.trim(), category: draft.category, images: [...draft.images, ...uploaded.map(i => i.url)] };
      const r = draft.id ? await supabase.from('community_posts').update(fields).eq('id', draft.id).select().single() : await supabase.from('community_posts').insert(fields).select().single();
      if (r.error) throw r.error; saved = true; setDraft(null); setFiles([]); setSelected(r.data); setPage(1); await refresh();
    } catch (e) { if (!saved) await removeUploads(uploaded.map(i => i.path)); setError(friendlyError(e)); } finally { setBusy(false); }
  }
  async function remove(table, item) {
    if (!owns(item) || busy || !window.confirm('삭제하시겠습니까?')) return;
    setBusy(true);
    try { const r = await supabase.from(table).delete().eq('id', item.id).select('id'); if (r.error || !r.data?.length) throw r.error || new Error('DELETE_FAILED');
      if (table === 'community_posts') { setSelected(null); await refresh(); } else setComments(old => old.filter(i => i.id !== item.id));
    } catch (e) { setError(friendlyError(e)); } finally { setBusy(false); }
  }
  async function addComment(event) {
    event.preventDefault(); if (!permitted || !comment.trim() || busy) return; setBusy(true);
    try { const r = await supabase.from('community_comments').insert({ post_id: selected.id, body: comment.trim() }).select().single(); if (r.error) throw r.error; setComments(old => [...old, r.data]); setComment(''); setError(''); }
    catch (e) { setError(friendlyError(e)); } finally { setBusy(false); }
  }
  return <main className={s.page}>
    <nav className={s.links} aria-label="협회 커뮤니티"><Link href="/member-directory">회원 소개</Link><Link href="/advisors">자문위원 소개</Link><Link href="/membership">회원 등급</Link></nav>
    <h1>세로 토크</h1>
    {error && <div role="alert" className={s.status}>{error} <button onClick={refresh}>다시 시도</button></div>}
    {draft ? <form onSubmit={save} className={s.form}>
      <h2>{draft.id ? '게시글 수정' : '새 게시글'}</h2>
      <label>분류<select value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })}>{COMMUNITY_TYPES.map(t => <option key={t}>{t}</option>)}</select></label>
      <label>제목<input required maxLength={120} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
      <label>내용<textarea required maxLength={10000} value={draft.body} onChange={e => setDraft({ ...draft, body: e.target.value })} /></label>
      <div className={s.preview}>{draft.images.map((url, i) => <div key={url}><img src={url} alt={`첨부 사진 ${i + 1}`} /><button type="button" onClick={() => setDraft({ ...draft, images: draft.images.filter((_, n) => n !== i) })}>사진 삭제</button></div>)}</div>
      <label>사진 (최대 5장, 장당 5MB)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => { const next = Array.from(e.target.files || []); if (next.length + draft.images.length > 5) { setError('사진은 최대 5장까지 첨부할 수 있습니다.'); e.target.value = ''; setFiles([]); } else setFiles(next); }} /></label>
      <div className={s.preview}>{previews.map((url, i) => <img src={url} alt={`새 사진 ${i + 1}`} key={url} />)}</div>
      <div className={s.toolbar}><button className={s.primary} disabled={busy}>{busy ? '저장 중…' : '저장'}</button><button type="button" disabled={busy} onClick={() => { setDraft(null); setFiles([]); }}>취소</button></div>
    </form> : selected ? <article className={s.detail}>
      <button onClick={() => setSelected(null)}>목록으로</button><p className={s.meta}>{selected.category} · {selected.author_name} · {new Date(selected.created_at).toLocaleDateString('ko-KR')}</p>
      <h2>{selected.title}</h2><p className={s.body}>{selected.body}</p><div className={s.photos}>{selected.images.map((url, i) => <img key={url} src={url} alt={`${selected.title} 사진 ${i + 1}`} />)}</div>
      {owns(selected) && <div className={s.toolbar}><button disabled={busy} onClick={() => { setDraft({ ...selected }); setFiles([]); }}>수정</button><button disabled={busy} onClick={() => remove('community_posts', selected)}>삭제</button></div>}
      {canReadComments ? <><h2>댓글 {comments.length}</h2>{comments.map(c => <div className={s.row} key={c.id}><div><span className={s.meta}>{c.author_name}</span><p className={s.body}>{c.body}</p>{owns(c) && <button disabled={busy} onClick={() => remove('community_comments', c)}>삭제</button>}</div></div>)}
      <form className={s.form} onSubmit={addComment}><label>댓글<textarea required maxLength={2000} value={comment} onChange={e => setComment(e.target.value)} /></label><button disabled={busy}>댓글 등록</button></form></> : <div className={s.status} role="status"><strong>댓글 열람 권한이 필요합니다.</strong><br />게시글은 볼 수 있지만 댓글을 보거나 작성하려면 정회원 승인이 필요합니다.<br /><Link href={profile ? '/membership' : '/login'}>{profile ? '회원 등급 확인' : '로그인하기'}</Link></div>}
    </article> : <>
      <div className={s.toolbar}><select aria-label="게시판 분류" value={category} onChange={e => { setCategory(e.target.value); setPage(1); }}>{['전체', ...COMMUNITY_TYPES].map(t => <option key={t}>{t}</option>)}</select><input type="search" aria-label="게시글 검색" placeholder="제목, 내용, 작성자 검색" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} />
      {permitted ? <button className={s.primary} onClick={() => { setFiles([]); setDraft({ title: '', body: '', category: '동아리 소식', images: [] }); }}>글쓰기</button> : <Link href={profile ? '/membership' : '/login'}>{profile ? '회원 등급 확인' : '로그인'}</Link>}</div>
      {loading ? <p role="status">게시글을 불러오는 중입니다.</p> : <div className={s.list}>{filtered.slice((activePage - 1) * 5, activePage * 5).map(p => <article className={s.row} key={p.id}>{p.images[0] && <img src={p.images[0]} alt="" loading="lazy" />}<div><p className={s.meta}>{p.category}</p><button onClick={() => setSelected(p)}>{p.title}</button><p className={s.meta}>{p.author_name} · {new Date(p.created_at).toLocaleDateString('ko-KR')}</p></div></article>)}{!filtered.length && !error && <p>등록된 게시글이 없습니다.</p>}</div>}
      <nav className={s.pagination} aria-label="게시글 페이지"><button disabled={activePage === 1} onClick={() => setPage(activePage - 1)}>이전</button><span>{activePage} / {pages}</span><button disabled={activePage === pages} onClick={() => setPage(activePage + 1)}>다음</button></nav>
    </>}
  </main>;
}
