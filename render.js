// 글 목록(data/posts.json)을 홈페이지에 넣을 HTML로 바꿉니다. 관리자 화면에서 씁니다.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pic=(src,cap)=>`<a href="${esc(src)}" data-cap="${esc(cap)}"><img src="${esc(src)}" alt="${esc(cap)}" loading="lazy"></a>`;
const pics=list=>list.length?`<div class="pics">${list.join('')}</div>`:'';
const dot=d=>{const [y,m,n]=d.split('-').map(Number);return `${y}. ${m}. ${n}.`};
export const sorted=posts=>[...posts].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
const post=(p,open)=>`<details class="post"${open?' open':''}><summary><span>${esc(p.board==='news'?p.kind:p.photos.length?'사진':'글')}</span><b>${esc(p.title)}</b><time datetime="${esc(p.date)}">${esc(dot(p.date))}</time></summary>${p.body?`<div class="txt">${esc(p.body)}</div>`:''}${pics(p.photos.map(s=>pic(s,p.title)))}</details>`;

// 페이지마다 표시(<!--posts-->와 <!--/posts-->) 사이만 바꾸고 나머지는 그대로 둡니다.
export const PAGES={
  'news.html':all=>{const n=all.filter(p=>p.board==='news');return n.map((p,i)=>post(p,i===0)).join('\n')||'<p class="msg">아직 올라온 소식이 없습니다.</p>'},
  'index.html':all=>all.filter(p=>p.board==='news').slice(0,3).map(p=>post(p,false)).join('\n')||'<p class="msg">아직 올라온 소식이 없습니다.</p>',
  'board.html':all=>{
    const b=all.filter(p=>p.board==='board');
    if(!b.length)return '<p class="msg">첫 행사를 마친 뒤 이곳에 사진과 이야기를 올리겠습니다.</p>';
    const g=b.flatMap(p=>p.photos.map(s=>pic(s,p.title)));
    return (g.length?`<h2 class="sub">갤러리</h2>\n${pics(g)}\n`:'')+`<h2 class="sub">게시글</h2>\n`+b.map(p=>post(p,false)).join('\n');
  }
};
export const fill=(name,html,posts)=>{
  const a=html.indexOf('<!--posts-->'),z=html.indexOf('<!--/posts-->');
  if(a<0||z<a)throw new Error(name+' 파일에 글이 들어갈 자리가 없습니다');
  return html.slice(0,a+12)+'\n'+PAGES[name](sorted(posts))+'\n'+html.slice(z);
};
