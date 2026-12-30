// 사진을 누르면 크게 보여 줍니다. 이 파일이 없어도 사진은 새 화면에서 열립니다.
{
const box=document.createElement('dialog'),img=new Image(),bar=document.createElement('div'),cap=document.createElement('span'),x=document.createElement('button');
x.type='button';x.textContent='닫기';x.onclick=()=>box.close();
box.onclick=e=>{if(e.target===box)box.close()};
bar.append(cap,x);box.append(img,bar);document.body.append(box);
document.addEventListener('click',e=>{
  const a=e.target.closest('.pics a');if(!a||e.ctrlKey||e.metaKey||e.shiftKey)return;
  e.preventDefault();img.src=a.href;img.alt=cap.textContent=a.dataset.cap||'';box.showModal();
});
}
