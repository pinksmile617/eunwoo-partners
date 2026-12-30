import {fill,sorted,PAGES} from './render.js';
const OWNER='pinksmile617',REPO='eunwoo-partners',BRANCH='main';
const $=i=>document.getElementById(i);
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const BOT={name:'은우파트너스 관리자',email:OWNER+'@users.noreply.github.com'};
let key='',posts=[],edit=null,photos=[],busy=false,made={};

$('make').href='https://github.com/settings/personal-access-tokens/new?'+new URLSearchParams({name:'eunwoo homepage',description:'은우파트너스 홈페이지 글·사진 올리기',target_name:OWNER,expires_in:'366',contents:'write'});

const api=async(path,body,method)=>{
  let r;
  try{r=await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/${path}`,{method:method||(body?'POST':'GET'),cache:'no-store',
    headers:{Authorization:'Bearer '+key,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},body:body&&JSON.stringify(body)})}
  catch{throw Object.assign(new Error('net'),{status:0})}
  if(!r.ok)throw Object.assign(new Error('api'),{status:r.status,limited:r.headers.get('x-ratelimit-remaining')==='0'||r.headers.has('retry-after')});
  return r.json();
};
const why=e=>e.status===401?'열쇠가 맞지 않거나 기한이 지났습니다. 새 열쇠를 만들어 다시 로그인해 주세요.'
  :e.limited?'잠시 요청이 많았습니다. 몇 분 뒤 다시 눌러 주세요.'
  :e.status===403||e.status===404?'이 열쇠로는 글을 올릴 수 없습니다. eunwoo-partners 저장소와 Contents의 Read and write 권한을 골랐는지 확인해 주세요.'
  :e.status===0?'인터넷 연결을 확인하고 다시 눌러 주세요.'
  :'처리하지 못했습니다. 잠시 후 다시 눌러 주세요.';

const b64=async blob=>{const u=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(blob)});return u.slice(u.indexOf(',')+1)};
const text=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));

// 저장소의 지금 상태를 읽습니다.
const head=async()=>{
  const commit=(await api(`git/ref/heads/${BRANCH}`)).object.sha;
  const tree=(await api('git/commits/'+commit)).tree.sha;
  const files=Object.fromEntries((await api(`git/trees/${tree}?recursive=1`)).tree.map(f=>[f.path,f.sha]));
  const read=async p=>text((await api('git/blobs/'+files[p])).content);
  return{commit,tree,files,read,posts:JSON.parse(await read('data/posts.json')).posts};
};
// 글 목록과 세 페이지를 한 번에 저장합니다. 그사이 다른 기기에서 저장했으면 새 상태에서 다시 합니다.
const publish=async(change,message,added=[])=>{
  for(let n=0;;n++){
    const h=await head(),next=sorted(change(h.posts));
    const tree=[{path:'data/posts.json',content:JSON.stringify({posts:next},null,2)+'\n'}];
    for(const p of Object.keys(PAGES))tree.push({path:p,content:fill(p,await h.read(p),next)});
    for(const a of added)tree.push({path:a.path,sha:a.sha});
    const used=new Set(next.flatMap(p=>p.photos));
    for(const p of new Set(h.posts.flatMap(p=>p.photos)))if(!used.has(p)&&h.files[p])tree.push({path:p,sha:null});
    const t=await api('git/trees',{base_tree:h.tree,tree:tree.map(f=>({mode:'100644',type:'blob',...f}))});
    const c=await api('git/commits',{message,tree:t.sha,parents:[h.commit],author:BOT,committer:BOT});
    try{await api(`git/refs/heads/${BRANCH}`,{sha:c.sha,force:false},'PATCH');return next}
    catch(e){if(n>2||(e.status!==422&&e.status!==409))throw e}
  }
};

const show=on=>{$('login').hidden=on;$('desk').hidden=!on;$('logout').hidden=!on};
const forget=()=>{for(const s of [localStorage,sessionStorage])s.removeItem('eunwoo-key');key=''};
const lock=on=>{busy=on;for(const b of document.querySelectorAll('#desk button,#desk input,#desk select,#desk textarea'))b.disabled=on};

const draw=()=>$('list').replaceChildren(...sorted(posts).map(p=>{
  const del=el('button',{type:'button',textContent:'지우기'});
  del.onclick=async()=>{
    if(busy)return;
    if(!del.dataset.sure){del.dataset.sure=1;del.textContent='한 번 더 누르면 지워집니다';setTimeout(()=>{delete del.dataset.sure;del.textContent='지우기'},4000);return}
    lock(true);$('done').textContent='지우는 중입니다.';
    try{posts=await publish(all=>all.filter(q=>q.id!==p.id),'글 지우기: '+p.title);if(edit===p.id)close();$('done').textContent='지웠습니다. 홈페이지에는 1~2분 뒤 반영됩니다.'}
    catch(e){$('done').textContent='지우지 못했습니다. '+why(e)}
    lock(false);draw();
  };
  return el('div',{className:'item'},el('span',{textContent:p.board==='news'?p.kind:'게시판'}),
    el('div',{},el('b',{textContent:p.title}),el('small',{textContent:p.date.replaceAll('-','. ')+(p.photos.length?` · 사진 ${p.photos.length}장`:'')})),
    el('div',{},el('button',{type:'button',textContent:'고치기',onclick:()=>open(p)}),del));
}),...(posts.length?[]:[el('p',{className:'msg',textContent:'아직 올린 글이 없습니다.'})]));

const today=()=>{const d=new Date();return[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-')};
// 방금 올린 사진은 홈페이지에 반영되기 전이라 저장소에서 바로 보여 줍니다.
const src=p=>p.url||made[p.path]||`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${p.path}`;
const thumbs=()=>$('thumbs').replaceChildren(...photos.map((p,i)=>el('figure',{},el('img',{src:src(p),alt:`사진 ${i+1}`}),
  el('button',{type:'button',textContent:'빼기',onclick(){photos.splice(i,1);thumbs()}}))));
const open=p=>{
  if(busy)return;
  edit=p?p.id:null;photos=p?p.photos.map(path=>({path})):[];
  $('where').value=p?(p.board==='news'?'news/'+p.kind:'board/'):'news/공지';
  $('title').value=p?p.title:'';$('date').value=p?p.date:today();$('body').value=p?p.body:'';
  $('form-title').textContent=p?'글 고치기':'새 글 쓰기';$('save').textContent=p?'고친 내용 저장':'올리기';
  $('msg').textContent=$('done').textContent='';thumbs();$('form').hidden=false;$('form').scrollIntoView({block:'start'});$('title').focus({preventScroll:true});
};
const close=()=>{$('form').hidden=true;$('form').reset();edit=null;photos=[];thumbs()};
$('new').onclick=()=>open(null);$('cancel').onclick=close;
addEventListener('beforeunload',e=>{if(busy||(!$('form').hidden&&($('title').value||$('body').value||photos.length)))e.preventDefault()});

// 긴 변 1600px로 줄여 다시 저장합니다. 촬영 위치 같은 숨은 정보도 이때 지워집니다.
const shrink=async file=>{
  const img=new Image(),url=URL.createObjectURL(file);
  try{
    img.src=url;await img.decode();
    const k=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
    const c=el('canvas',{width:Math.round(img.naturalWidth*k),height:Math.round(img.naturalHeight*k)}),g=c.getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
    return await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('image')),'image/jpeg',.84));
  }finally{URL.revokeObjectURL(url)}
};
$('files').onchange=async()=>{
  const list=[...$('files').files];$('files').value='';let bad='';
  lock(true);
  for(const f of list){
    if(photos.length>=10){bad='사진은 글 하나에 10장까지 올릴 수 있습니다.';break}
    $('msg').textContent='사진을 준비하고 있습니다.';
    try{const blob=await shrink(f);photos.push({blob,url:URL.createObjectURL(blob)})}
    catch{bad=`"${f.name}" 파일은 열 수 없는 형식입니다. JPG나 PNG 사진으로 골라 주세요.`}
  }
  lock(false);$('msg').textContent=bad;thumbs();
};

$('form').onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  const title=$('title').value.trim();if(!title){$('msg').textContent='제목을 써 주세요.';return}
  const [board,kind]=$('where').value.split('/'),old=edit;
  const id=old||$('date').value.replaceAll('-','')+'-'+Date.now().toString(36);
  const row={id,board,kind,date:$('date').value,title,body:$('body').value.trim(),photos:[]};
  lock(true);
  try{
    const todo=photos.filter(p=>!p.path);let n=0;
    for(const p of todo){
      $('msg').textContent=`사진 올리는 중 ${++n}/${todo.length}`;
      p.sha??=(await api('git/blobs',{content:await b64(p.blob),encoding:'base64'})).sha;
    }
    const added=todo.map(p=>({p,sha:p.sha,path:`photos/${id}-${p.sha.slice(0,10)}.jpg`}));
    row.photos=[...new Set(photos.map(p=>p.path||added.find(a=>a.p===p).path))];
    $('msg').textContent='저장하는 중입니다.';
    posts=await publish(all=>[...all.filter(q=>q.id!==id),row],(old?'글 고치기: ':'새 글: ')+title,added);
    for(const a of added)made[a.path]=a.p.url;
    close();$('done').textContent=(old?'고쳤습니다.':'올렸습니다.')+' 홈페이지에는 1~2분 뒤 반영됩니다.';draw();$('done').scrollIntoView({block:'center'});
  }catch(err){$('msg').textContent='저장하지 못했습니다. 쓰신 내용은 그대로 있습니다. '+why(err)}
  lock(false);
};

const enter=async()=>{posts=(await head()).posts;draw();show(true)};
$('login-form').onsubmit=async e=>{
  e.preventDefault();key=$('key').value.trim();$('login-go').disabled=true;$('login-msg').textContent='확인하고 있습니다.';
  try{
    if(!/^[\x21-\x7e]+$/.test(key))throw Object.assign(new Error('key'),{status:401});
    await api('git/blobs',{content:'ok',encoding:'utf-8'}); // 쓰기 권한이 있는지 미리 확인합니다. 홈페이지에는 아무 영향이 없습니다.
    await enter();
    ($('keep').checked?localStorage:sessionStorage).setItem('eunwoo-key',key);
    $('key').value='';$('login-msg').textContent='';
  }catch(err){key='';$('login-msg').textContent=why(err)}
  $('login-go').disabled=false;
};
$('logout').onclick=()=>{if(busy)return;forget();close();posts=[];draw();$('done').textContent='';show(false)};

if(location.protocol!=='https:'&&location.hostname!=='localhost'){
  // 암호화되지 않은 연결에서는 열쇠를 받지 않습니다.
  const a=el('a',{href:'https://'+location.host+location.pathname,textContent:'보안 연결로 다시 열기'});a.style.textDecoration='underline';
  $('gate').append('보안 연결(https)에서만 로그인할 수 있습니다. ',a);
}else{
  key=localStorage.getItem('eunwoo-key')||sessionStorage.getItem('eunwoo-key')||'';
  if(!key)show(false);
  else{
    $('gate').textContent='불러오는 중입니다.';
    try{await enter()}catch(e){if(e.status===401)forget();show(false);$('login-msg').textContent=why(e)}
    $('gate').textContent='';
  }
}
