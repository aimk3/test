"use client";

import { useMemo, useState } from "react";
import { BookOpen, ChevronDown, Download, Search, X } from "lucide-react";
import { Block, chapters, planMeta, Section } from "@/lib/edu-plan";

function blockText(block: Block): string {
  switch (block.type) {
    case "p": return block.text;
    case "list": return [block.title ?? "", ...block.items].join(" ");
    case "table": return [block.title ?? "", ...block.head, ...block.rows.flat(), block.note ?? ""].join(" ");
    case "kv": return [block.title ?? "", ...block.items.flatMap(i => [i.label, i.value])].join(" ");
    case "timeline": return [block.title ?? "", ...block.items.flatMap(i => [i.when, i.what])].join(" ");
  }
}

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"));
  return <>{parts.map((part, i) => part.toLowerCase() === query.toLowerCase() ? <mark key={i}>{part}</mark> : part)}</>;
}

function BlockView({ block, q }: { block: Block; q: string }) {
  const title = "title" in block && block.title ? <h4><Highlight text={block.title} query={q}/></h4> : null;
  switch (block.type) {
    case "p": return <p className="plan-p"><Highlight text={block.text} query={q}/></p>;
    case "list": return <div className="plan-block">{title}<ul className="plan-list">{block.items.map((item, i) => <li key={i}><Highlight text={item} query={q}/></li>)}</ul></div>;
    case "kv": return <div className="plan-block">{title}<dl className="plan-kv">{block.items.map((item, i) => <div key={i}><dt><Highlight text={item.label} query={q}/></dt><dd><Highlight text={item.value} query={q}/></dd></div>)}</dl></div>;
    case "timeline": return <div className="plan-block">{title}<ol className="plan-timeline">{block.items.map((item, i) => <li key={i}><time><Highlight text={item.when} query={q}/></time><span><Highlight text={item.what} query={q}/></span></li>)}</ol></div>;
    case "table": return <div className="plan-block">{title}<div className="plan-table-wrap"><table className="plan-table"><thead><tr>{block.head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{block.rows.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c}><Highlight text={cell} query={q}/></td>)}</tr>)}</tbody></table></div>{block.note && <small className="plan-note">{block.note}</small>}</div>;
  }
}

function SectionCard({ section, color, open, onToggle, q }: { section: Section; color: string; open: boolean; onToggle: () => void; q: string }) {
  return <article className={open ? "plan-section open" : "plan-section"} id={`plan-${section.id}`}>
    <button className="plan-section-head" onClick={onToggle} aria-expanded={open}>
      <span className="plan-no" style={{ background: color }}>{section.no}</span>
      <span className="plan-section-title"><b><Highlight text={section.title} query={q}/></b><small><Highlight text={section.summary} query={q}/></small></span>
      <span className="plan-page">p.{section.page}</span>
      <ChevronDown size={20} className="plan-chevron"/>
    </button>
    {open && <div className="plan-section-body">{section.blocks.map((block, i) => <BlockView key={i} block={block} q={q}/>)}</div>}
  </article>;
}

export default function EduPlanView() {
  const [active, setActive] = useState(chapters[0].id);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(() => new Set([chapters[0].sections[0].id]));
  const q = query.trim();

  const results = useMemo(() => {
    if (!q) return null;
    const needle = q.toLowerCase();
    return chapters.flatMap(ch => ch.sections.filter(s => [s.title, s.summary, ...s.blocks.map(blockText)].join(" ").toLowerCase().includes(needle)).map(s => ({ chapter: ch, section: s })));
  }, [q]);

  const [searchClosed, setSearchClosed] = useState<Set<string>>(new Set());
  const toggleSearch = (id: string) => setSearchClosed(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const chapter = chapters.find(c => c.id === active) ?? chapters[0];
  const toggle = (id: string) => setOpen(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const allOpen = chapter.sections.every(s => open.has(s.id));

  return <section className="section" aria-labelledby="plan-title">
    <div className="section-head"><div><span className="kicker">EDUCATION PLAN 2026</span><h1 id="plan-title">2026 교육계획서</h1><p>“{planMeta.slogan}” — 105쪽 교육계획서를 주제별로 정리했어요.</p></div><BookOpen className="hero-icon" size={54}/></div>

    <div className="plan-hero">
      <div className="plan-hero-main">
        <span>학교 비전</span><strong>“{planMeta.vision}”</strong>
        <span>교육목표</span><b>{planMeta.goal}</b>
        <div className="plan-tags">{planMeta.tags.map(t => <i key={t}>{t}</i>)}</div>
      </div>
      <dl className="plan-stats">{planMeta.stats.map(s => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>
    </div>

    <div className="plan-search">
      <Search size={18}/>
      <input value={query} onChange={e => { setQuery(e.target.value); setSearchClosed(new Set()); }} placeholder="교육계획서에서 찾기 (예: 수학여행, 동아리, 수행평가)" aria-label="교육계획서 검색"/>
      {query && <button onClick={() => setQuery("")} aria-label="검색어 지우기"><X size={16}/></button>}
      <a className="plan-download" href="/edu-plan-2026.pdf" target="_blank" rel="noreferrer"><Download size={16}/>원본 PDF</a>
    </div>

    {results ? <div className="plan-results">
      <p className="plan-result-count">‘{q}’ 검색 결과 {results.length}개 항목</p>
      {results.length ? results.map(({ chapter: ch, section }) => <div key={section.id}><span className="plan-crumb" style={{ color: ch.color }}>{ch.roman}. {ch.title}</span><SectionCard section={section} color={ch.color} open={!searchClosed.has(section.id)} onToggle={() => toggleSearch(section.id)} q={q}/></div>) : <div className="plan-empty">일치하는 내용이 없어요. 다른 단어로 찾아보세요.</div>}
    </div> : <div className="plan-layout">
      <nav className="plan-toc" aria-label="교육계획서 목차">{chapters.map(ch => <button key={ch.id} className={ch.id === active ? "active" : ""} onClick={() => setActive(ch.id)} style={{ ["--c" as string]: ch.color }}><span>{ch.roman}</span><b>{ch.title}</b><small>{ch.sections.length}</small></button>)}</nav>
      <div className="plan-content">
        <div className="plan-chapter-head" style={{ borderColor: chapter.color }}><div><span style={{ color: chapter.color }}>CHAPTER {chapter.roman}</span><h2>{chapter.title}</h2></div><button className="soft-btn" onClick={() => setOpen(prev => { const next = new Set(prev); chapter.sections.forEach(s => allOpen ? next.delete(s.id) : next.add(s.id)); return next; })}>{allOpen ? "모두 접기" : "모두 펼치기"}</button></div>
        {chapter.sections.map(s => <SectionCard key={s.id} section={s} color={chapter.color} open={open.has(s.id)} onToggle={() => toggle(s.id)} q=""/>)}
      </div>
    </div>}
    <p className="no-events tt-none">출처: 송도고등학교 「2026학년도 교육계획서」 · 원문을 요약·정리한 내용으로, 정확한 내용은 원본 PDF를 확인해 주세요.</p>
  </section>;
}
