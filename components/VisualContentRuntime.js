'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { contentKey, EDIT_PAGES, safeValue } from '@/lib/visualContent';

// The original text is a guard: a changed record can never overwrite a different post.
export default function VisualContentRuntime() {
  const path = usePathname();
  useEffect(() => {
    if (!EDIT_PAGES.includes(path)) return;
    let active = true, preview = false, edits = [], selected = null;
    const originals = new Map();
    const embedded = window.parent !== window;
    const send = data => { if (embedded) window.parent.postMessage(data, location.origin); };
    function selector(el) {
      const parts = [];
      while (el && el !== document.body) {
        const siblings = [...el.parentElement.children].filter(x => x.tagName === el.tagName);
        parts.unshift(`${el.tagName.toLowerCase()}:nth-of-type(${siblings.indexOf(el)+1})`);
        el = el.parentElement;
      }
      return `body > ${parts.join(' > ')}`;
    }
    function apply() {
      for (const edit of edits) {
        if (!safeValue(edit.kind, edit.value) || typeof edit.selector !== 'string' || !edit.selector.startsWith('body > ')) continue;
        let el; try { el = document.querySelector(edit.selector); } catch { continue; }
        if (!el || el.closest('form,script,style,input,textarea,select')) continue;
        const current = edit.kind === 'text' ? el.textContent : edit.kind === 'backgroundImage' ? (el.dataset.visualOriginalBackground || el.style.backgroundImage || '') : el.getAttribute(edit.kind);
        if (current !== edit.original && current !== edit.value && current !== originals.get(`${edit.selector}:${edit.kind}`)?.last) continue;
        const key = `${edit.selector}:${edit.kind}`;
        if (!originals.has(key)) originals.set(key, {el, kind:edit.kind, value:current});
        if (current !== edit.value) {
          if (edit.kind === 'text' && el.children.length === 0) el.textContent = edit.value;
          else if (edit.kind === 'backgroundImage') el.style.backgroundImage = `url("${edit.value}")`;
          else if (edit.kind !== 'text') el.setAttribute(edit.kind, edit.value);
        }
        originals.get(key).last = edit.value;
      }
    }
    function restore() {
      for (const {el,kind,value} of originals.values()) {
        if (kind === 'text') el.textContent = value;
        else if (kind === 'backgroundImage') el.style.backgroundImage = value;
        else if (value !== null) el.setAttribute(kind,value);
      }
      originals.clear();
    }
    function receive(event) {
      if (!embedded || event.source !== window.parent || event.origin !== location.origin || event.data?.path !== path) return;
      if (event.data.type === 'visual-preview' && Array.isArray(event.data.edits)) {
        preview = true; restore(); edits = event.data.edits; apply(); send({type:'visual-applied',path});
      }
    }
    function click(event) {
      if (!embedded || !preview) return;
      const el = event.target.closest('h1,h2,h3,h4,p,span,a,img,button,label,[style*="background-image"]');
      if (!el || el.closest('form') || !el.closest('main,footer,header')) return;
      if (el.children.length && el.tagName !== 'A') return;
      event.preventDefault(); event.stopPropagation();
      if (selected) selected.style.outline = '';
      selected = el; el.style.outline = '2px solid #ff5a2a';
      const kind = el.tagName === 'IMG' ? 'src' : el.tagName === 'A' && el.children.length ? 'href' : el.matches('[style*="background-image"]') ? 'backgroundImage' : 'text';
      const target = selector(el);
      const value = kind === 'text' ? el.textContent : kind === 'backgroundImage' ? el.style.backgroundImage.replace(/^url\(["']?(.+?)["']?\)$/,'$1') : el.getAttribute(kind);
      const old = edits.find(x => x.selector === target && x.kind === kind);
      send({type:'visual-selected',path,field:{selector:target,kind,value,original:old?.original ?? value}});
    }
    window.addEventListener('message', receive);
    document.addEventListener('click',click,true);
    const observer = new MutationObserver(apply);
    observer.observe(document.body,{childList:true,subtree:true});
    supabase.from('site_sections').select('body').eq('id',contentKey(path)).maybeSingle().then(({data,error}) => {
      if (!active || preview) return;
      if (!error && data) { try { edits=JSON.parse(data.body); if (!Array.isArray(edits)) edits=[]; apply(); } catch { edits=[]; } }
      send({type:'visual-ready',path});
    });
    send({type:'visual-ready',path});
    return () => {active=false; observer.disconnect(); window.removeEventListener('message',receive); document.removeEventListener('click',click,true); if(selected) selected.style.outline=''; restore();};
  }, [path]);
  return null;
}
