const $=s=>document.querySelector(s), view=$('#view');
const get=(k,d)=>{try{return JSON.parse(localStorage[k])??d}catch{return d}}, set=(k,v)=>localStorage[k]=JSON.stringify(v);
let marks=get('marks',[]), Q=null;
const el=(tag,text,cls,on)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;if(on)e.onclick=on;return e};
const say=t=>view.replaceChildren(el('p',t));
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('mishkat',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>ok(r.result);r.onerror=no});
const idb=async(key,val)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('k',val?'readwrite':'readonly'),s=t.objectStore('k'),r=val?s.put(val,key):s.get(key);t.oncomplete=()=>ok(r.result);t.onerror=no})};
const api=async u=>{const r=await fetch(u);if(!r.ok)throw 0;return (await r.json()).data};

async function quran(){
  if(Q)return Q;
  Q=await idb('quran');
  if(Q)return Q;
  say('جارٍ تنزيل المصحف والتفسير الميسر (مرة واحدة فقط)…');
  const [u,s,t]=await Promise.all(['quran-uthmani','quran-simple-clean','ar.muyassar'].map(e=>api('https://api.alquran.cloud/v1/quran/'+e)));
  const data=u.surahs.map((x,i)=>({n:x.number,name:x.name,ayahs:x.ayahs.map((a,j)=>({g:a.number,n:a.numberInSurah,text:a.text,plain:s.surahs[i].ayahs[j].text,tafsir:t.surahs[i].ayahs[j].text}))}));
  if(data.length!==114)throw 0;
  await idb('quran',data);
  return Q=data;
}
const norm=t=>t.replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');

const player=new Audio();let queue=null;
player.onended=()=>queue&&queue();
function play(s,i){
  const a=s.ayahs[i];
  player.src=`https://cdn.islamic.network/quran/audio/128/${get('reciter','ar.alafasy')}/${a.g}.mp3`;
  player.playbackRate=get('rate',1);
  queue=()=>get('repeat',false)?play(s,i):s.ayahs[i+1]&&play(s,i+1);
  mark();player.play().catch(()=>alert('تعذّر تشغيل الصوت. تحقق من الاتصال.'));
}
function ayaBox(s,i){
  const a=s.ayahs[i],id=s.n+':'+a.n,box=el('div','','row');
  const taf=el('p',a.tafsir);taf.hidden=true;
  const fav=el('button',marks.includes(id)?'★':'☆','',()=>{marks=marks.includes(id)?marks.filter(m=>m!==id):[...marks,id];set('marks',marks);fav.textContent=marks.includes(id)?'★':'☆'});
  box.id='a'+a.n;
  box.append(el('div',`${a.text} ﴿${a.n.toLocaleString('ar-EG')}﴾`,'aya'),fav,
    el('button','استماع','',()=>play(s,i)),el('button','إيقاف','',()=>player.pause()),
    el('button','التفسير','',()=>taf.hidden=!taf.hidden),
    el('button','نسخ','',()=>navigator.clipboard.writeText(`${a.text} [${s.name}: ${a.n}]`)),
    el('button','حفظ الموضع','',()=>{set('last',id);mark()}),el('button','مشاركة','',()=>share(`${a.text} [${s.name}: ${a.n}]`)),taf);
  return box;
}
function link(text,hash){const a=el('a',text,'row');a.href=hash;return a}

async function home(){
  const q=await quran(),input=el('input',''),list=el('div','');
  input.placeholder='ابحث عن سورة أو كلمة';
  const draw=()=>{
    const w=norm(input.value.trim());list.replaceChildren();
    q.filter(s=>!w||norm(s.name).includes(w)).forEach(s=>list.append(link(`${s.n}. ${s.name}`,'#s/'+s.n)));
    if(w.length>2)q.forEach(s=>s.ayahs.forEach(a=>{if(norm(a.plain).includes(w))list.append(link(`${a.text} (${s.name} ${a.n})`,`#s/${s.n}/${a.n}`))}));
    if(!list.children.length)list.append(el('p','لا توجد نتائج'));
  };
  input.oninput=draw;view.replaceChildren(input);
  const last=get('last');if(last)view.append(link('متابعة القراءة من '+last,'#s/'+last.replace(':','/')));
  view.append(list);draw();
}
async function surah(n,ay){
  const s=(await quran())[n-1];
  const jump=el('input','');jump.type='number';jump.placeholder='رقم الآية';jump.onchange=()=>$('#a'+jump.value)?.scrollIntoView();
  const zoom=d=>()=>{const z=get('size',28)+d;set('size',z);document.body.style.setProperty('--size',z+'px')};
  const rep=el('button','تكرار: '+(get('repeat',false)?'نعم':'لا'),'',()=>{set('repeat',!get('repeat',false));rep.textContent='تكرار: '+(get('repeat',false)?'نعم':'لا')});
  const pick=(key,d,opts)=>{const x=el('select','');opts.forEach(([v,l])=>x.add(new Option(l,v)));x.value=get(key,d);x.onchange=()=>set(key,key==='rate'?+x.value:x.value);return x};
  view.replaceChildren(el('h2',s.name),jump,el('button','أ+','',zoom(2)),el('button','أ−','',zoom(-2)),rep,
    pick('reciter','ar.alafasy',[['ar.alafasy','العفاسي'],['ar.husary','الحصري']]),pick('rate',1,[[0.75,'0.75×'],[1,'1×'],[1.25,'1.25×']]));
  s.ayahs.forEach((_,i)=>view.append(ayaBox(s,i)));
  if(ay)$('#a'+ay)?.scrollIntoView();
}
async function saved(){
  const q=await quran();view.replaceChildren(el('h2','الآيات المحفوظة'));
  marks.forEach(id=>{const [s,a]=id.split(':');view.append(link(`${q[s-1].name}، الآية ${a}`,`#s/${s}/${a}`))});
  if(!marks.length)view.append(el('p','اضغط ☆ بجانب أي آية لتظهر هنا.'));
}
function tasbih(){
  const b=el('button','','big'),draw=()=>{const c=get('count',0);b.textContent=c;b.style.setProperty('--p',(c%33)/33*100+'%')};
  b.onclick=()=>{set('count',get('count',0)+1);mark();navigator.vibrate?.(get('count',0)%33?20:200);draw()};
  draw();view.replaceChildren(b,el('button','تصفير','',()=>{set('count',0);draw()}));
}
async function locate(){
  const G=window.Capacitor?.Plugins?.Geolocation;
  const p=G?await G.getCurrentPosition():await new Promise((o,n)=>navigator.geolocation.getCurrentPosition(o,n));
  const c={lat:p.coords.latitude,lng:p.coords.longitude};set('loc',c);return c;
}
const locBtn=again=>el('button','تحديد موقعي','',()=>locate().then(again).catch(()=>alert('تعذّر تحديد الموقع. اسمح بالوصول أو أدخله يدويًا.')));
function manual(again){
  const i=el('input','');i.placeholder='خط العرض، خط الطول';
  i.onchange=()=>{const [lat,lng]=i.value.split(/[,،]/).map(Number);if(isFinite(lat)&&isFinite(lng)){set('loc',{lat,lng});again()}};
  return i;
}
async function prayer(){
  const loc=get('loc'),method=get('method',4),now=new Date();
  const m=el('select','');[[4,'أم القرى'],[5,'الهيئة المصرية'],[3,'رابطة العالم الإسلامي'],[2,'أمريكا الشمالية']].forEach(([v,l])=>m.add(new Option(l,v)));
  m.value=method;m.onchange=()=>{set('method',+m.value);prayer()};
  view.replaceChildren(locBtn(prayer),manual(prayer),m);
  if(!loc)return view.append(el('p','حدد موقعك لعرض المواقيت.'));
  const key=['p',now.getFullYear(),now.getMonth(),method,loc.lat,loc.lng].join();
  let month=await idb(key);
  if(!month){month=await api(`https://api.aladhan.com/v1/calendar/${now.getFullYear()}/${now.getMonth()+1}?latitude=${loc.lat}&longitude=${loc.lng}&method=${method}`);await idb(key,month)}
  const d=month[now.getDate()-1],h=d.date.hijri;let next;
  view.append(el('h2',`${h.day} ${h.month.ar} ${h.year}هـ`));
  for(const [k,l] of [['Fajr','الفجر'],['Sunrise','الشروق'],['Dhuhr','الظهر'],['Asr','العصر'],['Maghrib','المغرب'],['Isha','العشاء']]){
    const t=d.timings[k].slice(0,5),[H,M]=t.split(':'),min=H*60+ +M-(now.getHours()*60+now.getMinutes());
    if(!next&&min>0&&k!=='Sunrise')next=`${l} بعد ${Math.floor(min/60)} س ${min%60} د`;
    view.append(el('div',`${l}: ${t}`,'row'));
  }
  if(next)view.append(el('p',next));
}
let compass=null;
function qibla(){
  const loc=get('loc');view.replaceChildren(locBtn(qibla),manual(qibla));
  if(!loc)return view.append(el('p','حدد موقعك لحساب القبلة.'));
  const r=x=>x*Math.PI/180,f=r(loc.lat),k=r(21.4225),d=r(39.8262-loc.lng);
  const b=(Math.atan2(Math.sin(d),Math.cos(f)*Math.tan(k)-Math.sin(f)*Math.cos(d))*180/Math.PI+360)%360;
  const arrow=el('div','↑','arrow'),note=el('p','حرّك الهاتف على شكل 8 للمعايرة. إن لم يتحرك السهم فاستخدم الدرجة مع بوصلة خارجية.');
  arrow.style.transform=`rotate(${b}deg)`;
  view.append(el('h2',`القبلة ${Math.round(b)}° من الشمال`),arrow,note);
  compass=e=>{if(e.alpha!=null)arrow.style.transform=`rotate(${b-(360-e.alpha)}deg)`};
  addEventListener('deviceorientationabsolute',compass);
}

const dayKey=d=>d.toLocaleDateString('en-CA');
function mark(){const d=get('days',[]),t=dayKey(new Date());if(!d.includes(t))set('days',[...d,t].slice(-400))}
function streak(){const s=new Set(get('days',[])),d=new Date();if(!s.has(dayKey(d)))d.setDate(d.getDate()-1);let n=0;while(s.has(dayKey(d))){n++;d.setDate(d.getDate()-1)}return n}
const share=text=>navigator.share?navigator.share({text}).catch(()=>{}):navigator.clipboard.writeText(text);
const P={Fajr:'الفجر',Dhuhr:'الظهر',Asr:'العصر',Maghrib:'المغرب',Isha:'العشاء'};
async function dayTimes(date){
  const c=get('loc');if(!c)return;
  const m=get('method',4),y=date.getFullYear(),mo=date.getMonth(),key=['p',y,mo,m,c.lat,c.lng].join();
  let data=await idb(key);
  if(!data){data=await api(`https://api.aladhan.com/v1/calendar/${y}/${mo+1}?latitude=${c.lat}&longitude=${c.lng}&method=${m}`);await idb(key,data)}
  return Object.entries(P).map(([k,name])=>{const at=new Date(date);at.setHours(...data[date.getDate()-1].timings[k].slice(0,5).split(':').map(Number),0,0);return{name,at}});
}
const near=n=>{const d=new Date();d.setDate(d.getDate()+n);return d};
let tick;
async function countdown(box){
  try{
    if(!get('loc'))return box.replaceChildren(link('حدد موقعك لعرض الصلاة القادمة','#prayer'));
    const t=await dayTimes(new Date()),now=Date.now();
    let i=t.findIndex(x=>x.at>now),next=t[i],prev=t[i-1];
    if(i<0){next=(await dayTimes(near(1)))[0];prev=t[4]}else if(!i)prev=(await dayTimes(near(-1)))[4];
    if(!box.isConnected)return;
    box.innerHTML='<div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="52" pathLength="100"/></svg><div><span></span><b></b><small></small></div></div>';
    const q=s=>box.querySelector(s);
    q('span').textContent=next.name+' بعد';q('small').textContent=next.at.toLocaleTimeString('ar-EG',{hour:'numeric',minute:'2-digit'});
    const draw=()=>{const s=Math.max(0,Math.round((next.at-Date.now())/1000));if(!s){clearInterval(tick);return countdown(box)}
      q('b').textContent=[s/3600,s/60%60,s%60].map(v=>String(Math.floor(v)).padStart(2,'0')).join(':');
      q('circle+circle').style.strokeDasharray=Math.min(100,(Date.now()-prev.at)/(next.at-prev.at)*100)+' 100'};
    clearInterval(tick);tick=setInterval(draw,1000);draw();
  }catch{box.replaceChildren(el('p','اتصل بالإنترنت مرة واحدة لتنزيل المواقيت.'))}
}
const icon=p=>`<svg class="ic" viewBox="0 0 24 24"><path d="${p}"/></svg>`;
async function daily(box){
  const q=Q||await idb('quran');
  if(!q)return box.append(el('button','تنزيل المصحف لعرض آية اليوم','',async()=>{try{await quran();route()}catch{alert('تعذّر التنزيل. تحقق من الاتصال.')}}));
  Q=q;const all=q.flatMap(s=>s.ayahs.map((_,i)=>[s,i])),[s,i]=all[Math.floor(Date.parse(dayKey(new Date()))/864e5)*97%all.length];
  box.append(el('small',`${s.name}، الآية ${s.ayahs[i].n} · التفسير الميسر`),ayaBox(s,i));
}
function dash(){
  const hero=el('div','','hero'),box=el('div',''),grid=el('div','','grid'),nur=el('section','','row'),last=get('last'),now=new Date(),name=get('name','');
  const f=c=>new Intl.DateTimeFormat(c,{day:'numeric',month:'long',year:'numeric'}).format(now);
  hero.append(el('h2',name?`مرحباً ${name} • تقبل الله طاعتك`:'السلام عليكم'),el('div',`${now.toLocaleDateString('ar-EG',{weekday:'long'})}، ${f('ar-SA-u-ca-islamic-umalqura')}`),el('small',f('ar-EG-u-ca-gregory')),box,
    el('div',`🔥 سلسلة عباداتك: ${streak().toLocaleString('ar-EG')} يوم`,'pill'),
    link(last?`أكمل من حيث توقفت: سورة رقم ${last.replace(':','، الآية ')}`:'ابدأ القراءة واحفظ موضعك',last?'#s/'+last.replace(':','/'):'#quran'));
  for(const [h,t,d,p] of [['quran','القرآن الكريم','قراءة وتفسير','M12 6C9 4 5 4 3 5v14c2-1 6-1 9 1 3-2 7-2 9-1V5c-2-1-6-1-9 1v14'],['tasmee','المسمّع الذكي','ابدأ التسميع','M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4'],['hadith','الأذكار والحديث','صحيح البخاري','M6 3h12v18H6zM9 8h6M9 12h6M9 16h4'],['prayer','أوقات الصلاة','المواقيت اليومية','M4 21v-7c0-4 4-6 8-9 4 3 8 5 8 9v7zM10 21v-5h4v5'],['tasbih','عداد التسبيح',`العدد: ${get('count',0)}`,'M12 4a8 8 0 1 0 .1 0M12 20v2'],['husn','حصن المسلم والقبلة','أذكار قرآنية','M12 2a10 10 0 1 0 .1 0M16 8l-2 6-6 2 2-6z']]){
    const a=link('','#'+h);a.className='tile';a.innerHTML=icon(p);a.append(el('b',t),el('small',d));grid.append(a);
  }
  nur.append(el('h3','نور اليوم'));view.replaceChildren(hero,grid,nur);countdown(box);daily(nur).catch(()=>{});
}
async function husn(){
  const q=await quran();view.replaceChildren(el('h2','أذكار من القرآن الكريم'),link('🧭 اتجاه القبلة','#qibla'));
  view.append(el('h3','آية الكرسي'),ayaBox(q[1],254));
  for(const n of [112,113,114]){view.append(el('h3',q[n-1].name));q[n-1].ayahs.forEach((_,i)=>view.append(ayaBox(q[n-1],i)))}
}
async function alerts(){
  const N=window.Capacitor?.Plugins?.LocalNotifications,note=el('p','');
  const b=el('button','تفعيل تنبيهات الصلاة (٧ أيام)','',async()=>{
    if(!N)return note.textContent='التنبيهات تعمل في تطبيق أندرويد فقط.';
    if(!get('loc'))return note.textContent='حدد موقعك أولاً من صفحة الصلاة.';
    try{if((await N.requestPermissions()).display!=='granted')return note.textContent='اسمح بالإشعارات من إعدادات الهاتف.';
      await schedule(N);set('alerts',true);note.textContent='تم تفعيل التنبيهات.'}catch{note.textContent='تعذّرت جدولة التنبيهات.'}
  });
  view.replaceChildren(el('h2','الإشعارات'),b,el('button','إيقاف التنبيهات','',async()=>{set('alerts',false);if(N)await clearAlerts(N);note.textContent='أُوقفت التنبيهات.'}),note);
}
async function clearAlerts(N){const p=await N.getPending();if(p.notifications.length)await N.cancel(p)}
async function schedule(N){
  const list=[];for(let d=0;d<7;d++)(await dayTimes(near(d))).forEach((x,i)=>{if(x.at>Date.now())list.push({id:d*10+i+1,title:'مشكاة',body:'حان وقت صلاة '+x.name,schedule:{at:x.at,allowWhileIdle:true}})});
  await clearAlerts(N);await N.schedule({notifications:list});
}
function more(){
  const name=el('input',''),photo=el('input','');name.placeholder='اسمك';name.value=get('name','');name.onchange=()=>set('name',name.value.trim());
  photo.type='file';photo.accept='image/*';photo.onchange=async()=>{const img=await createImageBitmap(photo.files[0]),c=document.createElement('canvas'),m=Math.min(img.width,img.height);c.width=c.height=128;c.getContext('2d').drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,128,128);set('photo',c.toDataURL('image/jpeg',.8));avatar()};
  view.replaceChildren(el('h2','المزيد'),...[['أوقات الصلاة','prayer'],['القبلة','qibla'],['عداد التسبيح','tasbih'],['الأحاديث','hadith'],['الأذكار القرآنية','husn'],['الإشعارات','alerts']].map(([t,h])=>link(t,'#'+h)),
    el('h3','الملف الشخصي'),name,photo,el('button','الوضع الليلي / النهاري','',()=>{set('dark',!get('dark',false));theme()}));
}
const theme=()=>document.body.classList.toggle('dark',get('dark',false));
function avatar(){const p=get('photo');if(p)$('#me').style.backgroundImage=`url(${p})`}
async function tasmee(){
  const q=await quran(),sur=el('select',''),num=el('input',''),out=el('div','');
  q.forEach(s=>sur.add(new Option(s.n+'. '+s.name,s.n)));sur.value=get('tsur',1);num.type='number';num.value=get('taya',1);
  const cur=()=>q[sur.value-1].ayahs[num.value-1];
  const reset=()=>{set('tsur',+sur.value);set('taya',+num.value);out.replaceChildren()};
  sur.onchange=()=>{num.value=1;reset()};num.onchange=reset;
  const mic=el('button','🎙️ ابدأ التسميع','',async()=>{
    const a=cur(),R=window.Capacitor?.Plugins?.SpeechRecognition;
    if(!a)return out.replaceChildren(el('p','رقم الآية غير موجود في هذه السورة.'));
    if(!navigator.onLine)return out.replaceChildren(el('p','المسمّع يحتاج إلى الإنترنت.'));
    if(!R)return out.replaceChildren(el('p','التعرف على الصوت غير متاح هنا.'));
    try{
      if((await R.requestPermissions()).speechRecognition!=='granted')return out.replaceChildren(el('p','اسمح باستخدام الميكروفون من إعدادات الهاتف.'));
      const res=await R.start({language:'ar-SA',maxResults:1,partialResults:false,popup:true});
      grade(a,res.matches?.[0]||'',out);mark();
    }catch{out.replaceChildren(el('p','لم أسمع تلاوة واضحة. أعد المحاولة.'))}
  });
  view.replaceChildren(el('h2','المسمّع'),sur,num,mic,
    el('button','الآية التالية','',()=>{if(+num.value<q[sur.value-1].ayahs.length){num.value=+num.value+1;reset()}}),
    out,el('p','يقارن النص المسموع بنص الآية فقط، ولا يقيّم التجويد ولا المخارج. وقد يخطئ التعرف الصوتي.'));
}
function grade(a,said,out){
  const w=a.plain.split(' ').filter(Boolean),x=w.map(norm),y=norm(said).split(/\s+/).filter(Boolean);
  const d=Array.from({length:x.length+1},()=>Array(y.length+1).fill(0));
  for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)d[i][j]=x[i]===y[j]?d[i+1][j+1]+1:Math.max(d[i+1][j],d[i][j+1]);
  const hit=new Set();for(let i=0,j=0;i<x.length&&j<y.length;)if(x[i]===y[j]){hit.add(i);i++;j++}else d[i+1][j]>=d[i][j+1]?i++:j++;
  const line=el('div','','row aya');w.forEach((t,i)=>line.append(el('span',t+' ',hit.has(i)?'ok':'bad')));
  out.replaceChildren(el('h2','التطابق التقريبي: '+Math.round(hit.size/x.length*100)+'%'),line,el('p','ما سُمع: '+said),el('div',a.text,'row aya'));
}
async function hadith(){
  let h=await idb('bukhari');
  if(!h){say('جارٍ تنزيل صحيح البخاري (مرة واحدة)…');
    const r=await fetch('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json');if(!r.ok)throw 0;
    h=(await r.json()).hadiths.filter(x=>x.text).map(x=>({n:x.hadithnumber,t:x.text}));await idb('bukhari',h)}
  const input=el('input',''),list=el('div','');input.placeholder='ابحث في صحيح البخاري';
  let fav=get('hfav',[]),only=false;
  const draw=()=>{
    const w=norm(input.value.trim());list.replaceChildren();
    h.filter(x=>(!only||fav.includes(x.n))&&(!w||norm(x.t).includes(w))).slice(0,30).forEach(x=>{
      const box=el('div','','row'),text=`${x.t}\n(صحيح البخاري ${x.n})`;
      const star=el('button',fav.includes(x.n)?'★':'☆','',()=>{fav=fav.includes(x.n)?fav.filter(n=>n!==x.n):[...fav,x.n];set('hfav',fav);star.textContent=fav.includes(x.n)?'★':'☆'});
      box.append(el('p',text),star,el('button','مشاركة','',()=>navigator.share?navigator.share({text}):navigator.clipboard.writeText(text)));
      list.append(box);
    });
    if(!list.children.length)list.append(el('p','لا توجد نتائج'));
  };
  input.oninput=draw;view.replaceChildren(input,el('button','المفضلة / الكل','',()=>{only=!only;draw()}),list);draw();
}
async function route(){
  removeEventListener('deviceorientationabsolute',compass);clearInterval(tick);
  const [p,a,b]=location.hash.slice(1).split('/');
  document.querySelectorAll('nav a').forEach(n=>n.classList.toggle('on',n.hash==='#'+(p||'home')));
  view.style.animation='none';view.offsetWidth;view.style.animation='';
  try{await ({s:()=>surah(+a,+b),quran:home,marks:saved,prayer,tasbih,qibla,tasmee,hadith,husn,alerts,more}[p]||dash)()}
  catch{say('تعذّر تحميل المحتوى. اتصل بالإنترنت أول مرة ثم أعد المحاولة.');view.append(el('button','إعادة المحاولة','',route))}
}
theme();avatar();document.body.style.setProperty('--size',get('size',28)+'px');onhashchange=route;route();
const LN=window.Capacitor?.Plugins?.LocalNotifications;if(LN&&get('alerts'))schedule(LN).catch(()=>{});
