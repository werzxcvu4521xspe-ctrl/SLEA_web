'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { EDIT_PAGES, contentKey, safeValue } from '@/lib/visualContent';

export default function VisualSiteEditor() {
  const [path,setPath]=useState('/');
  const [edits,setEdits]=useState([]);
  const [field,setField]=useState(null);
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const [dirty,setDirty]=useState(false);
  const frame=useRef(null);
  const latest=useRef({path,edits,loaded});
  useEffect(()=>{ latest.current={path,edits,loaded}; },[path,edits,loaded]);
  const preview=()=>{const state=latest.current;if(state.loaded) frame.current?.contentWindow?.postMessage({type:'visual-preview',path:state.path,edits:state.edits},location.origin);};
  useEffect(()=>{
    let alive=true;
    setTimeout(()=>{ if(alive){ setLoaded(false); setField(null); setStatus('저장된 내용을 불러오는 중입니다.'); } },0);
    supabase.from('site_sections').select('body').eq('id',contentKey(path)).maybeSingle().then(({data,error})=>{
      if(!alive)return;
      if(error){setStatus(`불러오기 실패: ${error.message}`);return;}
      try{const rows=data?JSON.parse(data.body):[];if(!Array.isArray(rows))throw Error();setEdits(rows);setDirty(false);setLoaded(true);setStatus('화면에서 수정할 글씨나 사진을 클릭하세요.');}catch{setStatus('저장된 편집 내용을 읽을 수 없습니다.');}
    }); return()=>{alive=false;};
  },[path]);
  useEffect(()=>{preview();},[edits,loaded,path]);
  useEffect(()=>{
    const receive=event=>{
      if(event.origin!==location.origin||event.source!==frame.current?.contentWindow||event.data?.path!==latest.current.path)return;
      if(event.data.type==='visual-ready')preview();
      if(event.data.type==='visual-selected')setField(event.data.field);
    };
    window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);
  },[]);
  async function save(){
    if(busy||!loaded)return;setBusy(true);
    try{
      const body=JSON.stringify(edits);
      const {error}=await supabase.from('site_sections').upsert({id:contentKey(path),page:path,area:'화면 직접 편집',title:'',body,status:'published'},{onConflict:'id'});
      if(error)throw error;
      const result=await supabase.from('site_sections').select('body').eq('id',contentKey(path)).single();
      if(result.error||result.data.body!==body)throw result.error||Error('저장값 재확인 실패');
      setDirty(false);setStatus('저장 완료 · 서버에서 저장값을 다시 확인했습니다.');
    }catch(e){setStatus(`저장 실패: ${e.message}`);}finally{setBusy(false);}
  }
  return <section>
    <h2>실제 화면 직접 편집</h2>
    <p>페이지에서 글씨나 사진을 클릭하고 오른쪽에서 수정하세요. 저장하면 방문자 화면에 반영됩니다.</p>
    <select aria-label="편집 페이지" disabled={busy} value={path} onChange={e=>{if(!dirty||confirm('저장하지 않은 변경을 버리고 이동할까요?'))setPath(e.target.value);}}>{EDIT_PAGES.map(p=><option key={p}>{p}</option>)}</select>
    <button disabled={busy||!loaded||!dirty} onClick={save}>{busy?'저장 중…':'사이트에 저장'}</button>
    <a href={path} target="_blank" rel="noreferrer">공개 페이지 확인 ↗</a>
    <p role="status">{status}{dirty?' · 저장하지 않은 변경 있음':''}</p>
    <div style={{display:'flex',flexWrap:'wrap',gap:16}}>
      <iframe ref={frame} onLoad={preview} title="실제 사이트 편집 화면" src={path} style={{flex:'1 1 650px',height:'75vh',border:'1px solid #ccc',background:'white'}} />
      <div style={{flex:'1 1 240px',maxWidth:360}}>{field?<><label>선택한 {field.kind==='text'?'문구':field.kind==='src'?'이미지 주소':'링크'}<textarea style={{width:'100%',minHeight:160}} value={field.value||''} onChange={e=>{
        const next={...field,value:e.target.value};setField(next);
        if(!safeValue(next.kind,next.value)){setStatus('올바른 주소를 입력해 주세요.');return;}
        setEdits(old=>[...old.filter(x=>x.selector!==next.selector||x.kind!==next.kind),next]);setDirty(true);
      }} /></label><button onClick={()=>{setEdits(old=>old.filter(x=>x.selector!==field.selector||x.kind!==field.kind));setField(null);setDirty(true);}}>선택 항목 원래대로</button></>:<p>왼쪽 화면에서 수정할 요소를 클릭하세요.</p>}</div>
    </div>
  </section>;
}
