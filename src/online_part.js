/* ================= 공통 ================= */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rid=()=>Math.random().toString(36).slice(2,10);
const LS={g(k){try{return localStorage.getItem(k)}catch(_){return null}},s(k,v){try{localStorage.setItem(k,v)}catch(_){}},d(k){try{localStorage.removeItem(k)}catch(_){}}};
function toast(t){const e=$('#toast');e.textContent=t;e.style.opacity=1;clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.opacity=0,2200)}
const TEAM_MAFIA=new Set(['mafia','censor']),TEAM_CIT=new Set(['police','medium','detective','troublemaker','profiler','fool','citizen']),NEUT=new Set(['madman','stalker','sorcerer']);
const CPOOL=['police','medium','detective','troublemaker','profiler','citizen'];
const MAXP=5,RESULT_COUNT=10,EXT_OPEN=180000,EXT_COOL=60000;
const TCOL={mafia:'#ff7b7b',citizen:'#7be39a',solo:'#8fb8ff'};
const byKo=(a,b)=>ROLES[a].n.localeCompare(ROLES[b].n,'ko');
const rcol=k=>`<b style="color:${TCOL[ROLES[k].t]}">${ROLES[k].n}</b>`,rspan=k=>`<span style="color:${TCOL[ROLES[k].t]}">${ROLES[k].n}</span>`;
const colBanner=t=>esc(t).replace(/마피아 팀/g,`<span style="color:${TCOL.mafia}">마피아 팀</span>`).replace(/시민 팀/g,`<span style="color:${TCOL.citizen}">시민 팀</span>`).replace(/(광인|스토커|중립 진영 \[주술사\])/g,`<span style="color:${TCOL.solo}">$1</span>`);
/* 추천 덱: 마피아 1장 + 정보직 + 중립 순서 (유일 직업은 1장씩) */
function autoDeck(T){const o=['mafia','police','medium','detective','troublemaker','citizen','fool','madman','stalker','sorcerer','profiler'],d={};ROLE_KEYS.forEach(k=>d[k]=0);o.slice(0,T).forEach(k=>d[k]++);return d}
const deckOk=d=>ROLE_KEYS.every(k=>k==='citizen'||d[k]<=1)&&d.mafia+d.censor<=1;
let EXTAUTO=false,LASTCHAT=0,KNOW={},NOTES={},LASTEXT=0,HS=null,V=null,NETMSG='',LASTKEY='',RT=0,DAYEND=0,DAYTOTAL=1,belled=false,warned=false,lastL=-1,TM=null,XSTEP='',VT=null,VEND=0,VMODE='vote',VWARN=false,VB10=false;
const NET={peer:null,isHost:false,hostConn:null,code:''};
const clearTimer=()=>{if(TM){clearInterval(TM);TM=null}};
const clearVT=()=>{if(VT){clearInterval(VT);VT=null}};

/* ================= 방장(진행자) 로직 : 방장 기기에서만 실행 ================= */
function newHost(code,name){HS={code,phase:'lobby',players:[{pid:'host',name,conn:null,online:true}],cfg:{F:3,min:5,voteSec:60,waitSec:10,deck:null,custom:false},G:null};refreshDeck()}
function refreshDeck(){const c=HS.cfg;if(!c.custom||!c.deck)c.deck=autoDeck(HS.players.length+c.F)}
const deckTotal=()=>Object.values(HS.cfg.deck).reduce((a,b)=>a+b,0);
const canStart=()=>{const N=HS.players.length,c=HS.cfg;return N>=3&&N<=MAXP&&deckTotal()===N+c.F&&deckOk(c.deck)};
const hApp=id=>{const g=HS.G;return g.hold[id]==='fool'?g.mask[id]:g.hold[id]};
const nmH=id=>id[0]==='p'?HS.players[+id.slice(1)].name:'바닥 카드 '+(+id.slice(1)+1);
const setR=()=>[...new Set(HS.G.roles)];
function uniq(n){n=(String(n||'').trim().slice(0,8))||'손님';let r=n,k=2;while(HS.players.some(p=>p.name===r))r=n.slice(0,6)+k++;return r}

function startGameH(){
 const N=HS.players.length,F=HS.cfg.F,d=HS.cfg.deck,arr=[];ROLE_KEYS.forEach(k=>{for(let i=0;i<d[k];i++)arr.push(k)});const sh=shuffle(arr);
 const g={gid:Date.now(),N,F,roles:arr.slice(),deckRoles:[...new Set(arr)].sort(byKo),hold:{},init:{},mask:{},swap:null,silenced:null,stalkTarget:null,sorcWin:[],ns:[],endAt:0,chat:[],order:null,vote:null,result:null,ext:null,extMsg:null,extSeq:0,extCool:0};
 for(let i=0;i<N;i++)g.hold['p'+i]=sh[i];for(let j=0;j<F;j++)g.hold['f'+j]=sh[N+j];
 g.init={...g.hold};
 g.cp=arr.filter(r=>CPOOL.includes(r));if(!g.cp.length)g.cp=['citizen'];
 for(const id in g.hold)if(g.hold[id]==='fool')g.mask[id]=rnd(g.cp); // 바닥의 바보 카드도 위장 직업을 가짐
 for(let i=0;i<N;i++)g.ns.push({stage:'reveal',res:null});
 HS.G=g;HS.phase='night'}

/* ---- 힌트 생성 (원본 알고리즘 그대로) ---- */
function policePair(my,t){const g=HS.G,S=setR();
 if(my==='fool'){const actual=g.hold[t];let fp=S.filter(r=>!['fool','police',actual].includes(r));
  if(fp.length<2)fp=['citizen','mafia','medium','detective','troublemaker','censor'].filter(r=>r!==actual);
  const real=rnd(fp);let wp=fp.filter(r=>r!==real);
  if(!wp.length){wp=['citizen','mafia'].filter(r=>r!==actual&&r!==real);if(!wp.length)wp=['citizen']}
  return shuffle([real,rnd(wp)])}
 let real=g.hold[t];if(real==='fool')real=g.mask[t]; // 시민 팀은 바보를 볼 수 없음: 위장 직업으로 보임
 if(real==='fool'||real==='police'){const vp=['medium','detective','troublemaker','profiler','citizen'].filter(r=>S.includes(r));real=vp.length?rnd(vp):'citizen'}
 let wp=S.filter(r=>r!=='fool'&&r!=='police'&&r!==real);
 if(wp.length<1)wp=['citizen','medium','detective','mafia'].filter(r=>r!==real);
 return shuffle([real,rnd(wp)])}
function mediumPair(my,t){const g=HS.G,S=setR();let real,fake;
 if(my==='fool'){const actual=g.hold[t];let fp=S.filter(r=>!['fool','medium',actual].includes(r));
  if(fp.length<2)fp=['citizen','mafia','police','detective','troublemaker','censor'].filter(r=>r!==actual);
  real=rnd(fp);let wp=fp.filter(r=>r!==real);
  if(!wp.length){wp=['citizen','mafia'].filter(r=>r!==actual&&r!==real);if(!wp.length)wp=['citizen']}
  fake=rnd(wp)}
 else{real=g.hold[t];if(real==='fool')real=g.mask[t]; // 바닥의 바보도 위장 직업으로 보임
  if(real==='fool'||real==='medium'){const vp=['police','detective','troublemaker','profiler','citizen'].filter(r=>S.includes(r));real=vp.length?rnd(vp):'citizen'}
  let wp=S.filter(r=>r!=='fool'&&r!=='medium'&&r!==real);
  if(wp.length<1)wp=['police','detective','citizen','mafia'].filter(r=>r!==real);
  fake=rnd(wp)}
 let h=[real,fake].filter(x=>x!=='fool'&&x!=='medium');
 if(h.length<2){const ex=S.filter(r=>r!=='fool'&&r!=='medium'&&!h.includes(r));h.push(ex.length?rnd(ex):'citizen')}
 return shuffle(h)}
function detChoices(my){const g=HS.G;let ch=setR().filter(k=>!['mafia','censor','detective','fool'].includes(k)).sort(byKo);
 if(my==='fool'&&!ch.length)ch=['citizen','police','medium','troublemaker','madman','stalker','sorcerer'];return ch}

function actSpec(i){const g=HS.G,id='p'+i,r=hApp(id),my=g.hold[id];
 const pIt=ex=>HS.players.map((p,j)=>({id:'p'+j,label:p.name+(j===i?' (나)':'')})).filter(o=>o.id!==ex),fIt=()=>Array.from({length:g.F},(_,j)=>({id:'f'+j,label:'바닥 '+(j+1)}));
 if(r==='mafia')return{kind:'peek',title:'👁 바닥 카드 엿보기',sub:'확인할 바닥 카드를 고르세요. (카드를 탭해도 됩니다)',items:fIt(),n:1};
 if(r==='censor')return{kind:'censor',title:'🤫 검열 대상 지목',sub:'플레이어(자신 포함)를 지목하세요. 지목된 플레이어는 낮 토론 중 말할 수 없고 글(채팅)로만 소통해야 합니다. 지목하지 않아도 됩니다.',items:[...pIt(),{id:'none',label:'지목 안 함 (패스)'}],n:1};
 if(r==='police')return{kind:'police',title:'🔍 조사할 플레이어',sub:'정체를 조사할 플레이어를 고르세요.',items:pIt(id),n:1};
 if(r==='medium')return{kind:'medium',title:'🔮 조사할 바닥 카드',sub:'확인할 바닥 카드를 고르세요.',items:fIt(),n:1};
 if(r==='detective'){const ch=detChoices(my);return ch.length?{kind:'det',title:'🕵️ 추적할 직업',sub:'위치를 알고 싶은 직업을 고르세요.',items:ch.map(k=>({id:k,label:ROLES[k].n})),n:1}:{kind:'nodet',title:'🕵️ 탐정',sub:'조사할 수 있는 연계 직업이 이번 판에 존재하지 않습니다.',items:[],n:0}}
 if(r==='troublemaker'){const fid=Object.keys(g.hold).find(x=>g.hold[x]==='fool'),tr=fid?fid[0]:null,fool=my==='fool'?((g.tmHint=g.tmHint||{})[id]=g.tmHint[id]||rnd(['f','p'])):tr; // 바보가 말썽쟁이로 위장했으면 바닥/플레이어 중 무작위로 들음
  return{kind:'tm',title:'🃏 말썽쟁이',fool,players:pIt(),items:pIt(),n:2}}
 if(r==='profiler')return{kind:'prof',title:'🧠 프로파일링',sub:'플레이어 중 <b style="color:#8fb8ff">중립 카드</b>(광인·스토커·주술사)를 가진 사람이 몇 명인지 확인합니다.',items:[],n:0};
 return null}
function resolveAct(i,sp,ids){const g=HS.G,id='p'+i,my=g.hold[id],t=ids[0];
 switch(sp.kind){
 case'peek':return{k:'peek',id:t,label:nmH(t),role:g.hold[t]}; // 마피아는 바보의 정체를 그대로 본다
 case'censor':{if(my==='censor')g.silenced=t==='none'?null:t;return{k:'note',text:t==='none'?'아무도 지목하지 않고 능력을 넘겼습니다.':`밤사이 [${nmH(t)}]에게 검열의 낙인을 찍었습니다.`}}
 case'police':return{k:'pair',pre:nmH(t)+'님은',pair:policePair(my,t),tid:t};
 case'medium':return{k:'pair',pre:nmH(t)+' 카드는',pair:mediumPair(my,t),tid:t};
 case'det':{const onFloor=Object.keys(g.hold).some(x=>x[0]==='f'&&(g.hold[x]===t||(g.hold[x]==='fool'&&g.mask[x]===t))),fl=my==='fool'?!onFloor:onFloor;return{k:'det',role:t,loc:fl?'바닥':'플레이어 중 한 명'}}
 case'nodet':return{k:'note',text:'조사할 수 있는 연계 직업이 없습니다.'};
 case'swap':{let extra='';if(my==='troublemaker'){const pool=[...Array.from({length:g.N},(_,j)=>'p'+j).filter(x=>x!==t),...Array.from({length:g.F},(_,j)=>'f'+j)],sw=rnd(pool);g.swap=[t,sw];if(g.hold[t]==='fool'||g.hold[sw]==='fool')extra='✨ [어리숙한 기운] 주변에서 알 수 없는 어리숙한 기운이 느껴집니다...'}
  return{k:'note',text:`${nmH(t)}님의 카드를 무작위 대상과 몰래 맞바꿨습니다.`,extra}}
 case'tm':{if(t==='none')return{k:'tm',fool:sp.fool,a:null,kind:null};const kind=ids[1],pool=kind==='f'?Array.from({length:g.F},(_,j)=>'f'+j):Array.from({length:g.N},(_,j)=>'p'+j).filter(x=>x!==t);
  if(my==='troublemaker')g.swap=[t,rnd(pool)]; // 대상 종류(바닥/다른 플레이어)만 정하고 실제 상대 카드는 무작위
  return{k:'tm',fool:sp.fool,a:nmH(t),kind}}
 case'prof':{const cnt=Array.from({length:g.N},(_,j)=>g.hold['p'+j]).filter(r=>NEUT.has(r)).length;let n=cnt;
  if(my==='fool'){const nd=g.roles.filter(r=>NEUT.has(r)).length,opt=[...Array(Math.min(g.N-1,nd)+1).keys()].filter(x=>x!==cnt);if(opt.length)n=rnd(opt)} // 바보는 틀린 수
  return{k:'prof',n}}
 }return{k:'note',text:''}}
function checkNight(){const g=HS.G;if(HS.phase!=='night'||!g.ns.every(s=>s.stage==='done'))return;
 if(g.swap){const[a,b]=g.swap;[g.hold[a],g.hold[b]]=[g.hold[b],g.hold[a]]}
 HS.phase='day';g.endAt=Date.now()+HS.cfg.min*60000;g.chat=[];g.chatN=0;g.dm=[];g.dmc={};g.order=shuffle(Array.from({length:g.N},(_,j)=>j))}

/* ---- 투표 ---- */
function startVote(){const g=HS.G,now=Date.now(),c=HS.cfg;HS.phase='vote';g.stalkTarget=null;g.sorcWin=[];
 g.vote={vstage:'vote',countAt:0,vs:Array.from({length:g.N},(_,i)=>{const f=g.hold['p'+i],sp=(f==='sorcerer'||f==='stalker')?f:null;
  return{special:sp,deadline:now+(c.voteSec+(sp?c.waitSec:0))*1000,voted:false,vote:null,votedAt:0,extraDone:false,done:false,doneAt:0,timeout:false}})}}
function stepVote(){if(!HS||HS.phase!=='vote')return false;const g=HS.G,vt=g.vote,now=Date.now();let ch=false;
 if(vt.vstage==='vote'){
  for(let i=0;i<g.N;i++){const s=vt.vs[i];if(s.done)continue;
   if(!s.voted&&now>=s.deadline){s.voted=true;s.vote='none';s.timeout=true;s.votedAt=s.deadline;ch=true}
   if(s.special){if(s.voted&&(s.extraDone||now>=s.deadline)){s.done=true;ch=true}}
   else if(s.voted){if(!s.doneAt)s.doneAt=s.votedAt+HS.cfg.waitSec*1000;if(now>=s.doneAt){s.done=true;ch=true}}}
  if(vt.vs.every(s=>s.done)){vt.vstage='count';vt.countAt=now+RESULT_COUNT*1000;ch=true}}
 else if(now>=vt.countAt){finishVote();ch=true}
 return ch}
function finishVote(){const g=HS.G;g.result=judgeCore({N:g.N,hold:g.hold,votes:g.vote.vs.map(s=>s.vote),stalkTarget:g.stalkTarget,sorcWinners:g.sorcWin});HS.phase='result';
 HS.players.forEach((p,i)=>{p.rec=p.rec||{w:0,l:0};g.result.winners.includes(i)?p.rec.w++:p.rec.l++}); g.votesLog=g.vote.vs.map(s=>s.vote)}

/* 원본 [결과 정산] 로직의 순수 함수 판 : 투표('p#'|'none') → 처형 · 배너 · 승자 */
function judgeCore({N,hold,votes,stalkTarget,sorcWinners}){
 const fin=i=>hold['p'+i],cnt={};votes.forEach(v=>cnt[v]=(cnt[v]||0)+1);
 const vals=Object.values(cnt),mx=vals.length?Math.max(...vals):0,cand=Object.keys(cnt).filter(k=>cnt[k]===mx);
 const ex=(cand.length===1&&mx>0&&cand[0]!=='none')?cand[0]:'none',exI=ex==='none'?-1:+ex.slice(1),exRole=ex==='none'?null:hold[ex];
 const idx=[...Array(N).keys()],mafiaIn=idx.some(i=>TEAM_MAFIA.has(fin(i)));
 const sh=idx.find(i=>fin(i)==='stalker'),stalkerHit=sh!==undefined&&!!stalkTarget&&ex!=='none'&&ex===stalkTarget;
 const M='마피아 팀',C='시민 팀',GW='광인',ST='스토커';
 if(sorcWinners&&sorcWinners.length)return{cnt,ex,banner:'중립 진영 [주술사] 단독 승리',winners:[...new Set(sorcWinners)],mafiaWin:false,citizenWin:false,madWin:false,stalkerWin:false,sorcWin:true,mafiaIn,stalkerHit};
 let banner,mafiaWin=false,citizenWin=false;
 if(ex==='none'){if(mafiaIn){banner=`${M} 승리`;mafiaWin=true}else{banner=`${C} 승리`;citizenWin=true}}
 else if(TEAM_MAFIA.has(exRole)){banner=stalkerHit?`${C} & ${ST} 공동 승리`:`${C} 단독 승리`;citizenWin=true}
 else if(exRole==='madman'){
  if(mafiaIn&&stalkerHit){banner=`${M} & ${GW} & ${ST} 공동 승리`;mafiaWin=true}
  else if(mafiaIn){banner=`${M} & ${GW} 공동 승리`;mafiaWin=true}
  else if(stalkerHit)banner=`${GW} & ${ST} 공동 승리`;else banner=`${GW} 단독 승리`}
 else{
  if(stalkerHit&&mafiaIn){banner=`${M} & ${ST} 공동 승리`;mafiaWin=true}
  else if(stalkerHit)banner=`${ST} 단독 승리`;
  else if(mafiaIn){banner=`${M} 단독 승리`;mafiaWin=true}
  else banner=`${C} 패배 (마피아 없음)`}
 const madWin=exRole==='madman',stalkerWin=stalkerHit,winners=idx.filter(i=>(mafiaWin&&TEAM_MAFIA.has(fin(i)))||(citizenWin&&TEAM_CIT.has(fin(i)))||(madWin&&i===exI)||(stalkerWin&&fin(i)==='stalker'));
 return{cnt,ex,banner,winners,mafiaWin,citizenWin,madWin,stalkerWin,sorcWin:false,mafiaIn,stalkerHit}}

function hostHandle(i,m){if(!HS||!m||typeof m!=='object')return;const g=HS.G,ph=HS.phase;
 switch(m.t){
 case'cfg':if(i===0&&ph==='lobby'){const c=HS.cfg;if(Number.isFinite(m.F))c.F=clamp(m.F|0,1,5);if(Number.isFinite(m.min))c.min=clamp(m.min|0,1,30);if(Number.isFinite(m.voteSec))c.voteSec=clamp(m.voteSec|0,10,120);if(Number.isFinite(m.waitSec))c.waitSec=clamp(m.waitSec|0,0,30);
  if(m.deck&&typeof m.deck==='object'){const d={};ROLE_KEYS.forEach(k=>d[k]=clamp((+m.deck[k])|0,0,k==='citizen'?10:1));if(deckOk(d)){c.deck=d;c.custom=true}}
  refreshDeck()}break;
 case'start':if(i===0&&ph==='lobby'&&canStart())startGameH();break;
 case'ack':if(ph==='night'){const s=g.ns[i];if(s.stage==='reveal')s.stage=actSpec(i)?'action':'done';else if(s.stage==='result')s.stage='done';checkNight()}break;
 case'pick':if(ph==='night'){const s=g.ns[i];if(s.stage!=='action')break;const sp=actSpec(i),ids=Array.isArray(m.ids)?m.ids.map(String):[];if(!sp)break;const has=x=>sp.items.some(it=>it.id===x);
  const valid=sp.kind==='tm'?(ids.length===1&&ids[0]==='none')||(ids.length===2&&has(ids[0])&&(ids[1]==='f'||ids[1]==='p')):ids.length===sp.n&&new Set(ids).size===ids.length&&ids.every(has);
  if(!valid)break;s.res=resolveAct(i,sp,ids);s.stage='result'}break;
 case'chat':if(ph==='day'){const t=String(m.text||'').trim().slice(0,80);if(t){g.chat.push({i,t});g.chatN++;if(g.chat.length>30)g.chat.shift()}}break;
 case'dm':if(ph==='day'){const to=Number(m.to),t=String(m.text||'').trim().slice(0,80);
  if(t&&Number.isInteger(to)&&to>=0&&to<g.N&&to!==i&&HS.players[to]){const k=Math.min(i,to)+'-'+Math.max(i,to),id=g.dmc[k]=(g.dmc[k]||0)+1; // 쌍마다 따로 번호를 매김(다른 사람의 대화량이 새지 않게)
   g.dm.push({f:i,to,t,id,k});const mine=g.dm.filter(x=>x.k===k);if(mine.length>40)g.dm.splice(g.dm.indexOf(mine[0]),1)}}break;
 case'extreq':if(ph==='day'&&!g.ext&&g.endAt-Date.now()<=EXT_OPEN+999&&Date.now()>=g.extCool){g.ext={votes:Array(g.N).fill(null),endAt:Date.now()+20000};g.ext.votes[i]=true;checkExt()}break;
 case'extvote':if(ph==='day'&&g.ext&&g.ext.votes[i]===null){g.ext.votes[i]=!!m.yes;checkExt()}break;
 case'tovote':if(i===0&&ph==='day')startVote();break;
 case'vote':if(ph==='vote'){stepVote();if(HS.phase!=='vote')break;const vt=g.vote,s=vt.vs[i],id=String(m.id);if(vt.vstage!=='vote'||s.voted)break;if(!(id==='none'||(/^p\d$/.test(id)&&+id.slice(1)<g.N)))break;s.voted=true;s.vote=id;s.votedAt=Date.now()}break;
 case'extra':if(ph==='vote'){stepVote();if(HS.phase!=='vote')break;const vt=g.vote,s=vt.vs[i];if(vt.vstage!=='vote'||!s.special||!s.voted||s.extraDone||s.done||s.timeout)break;
  if(m.x==='skip')s.extraDone=true;
  else if(m.x==='prophecy'&&s.special==='sorcerer'&&m.guess&&typeof m.guess==='object'){const gs=[];let ok=true;for(let j=0;j<g.N;j++){if(j===i)continue;const r=m.guess[j];if(!g.deckRoles.includes(r)){ok=false;break}gs.push([j,r])}if(ok){if(gs.every(([j,r])=>r===g.hold['p'+j])&&!g.sorcWin.includes(i))g.sorcWin.push(i);s.extraDone=true}}
  else if(m.x==='stalk'&&s.special==='stalker'){const t=String(m.id);if(/^p\d$/.test(t)&&+t.slice(1)<g.N&&+t.slice(1)!==i){g.stalkTarget=t;s.extraDone=true}}}break;
 case'restart':if(i===0&&ph==='result'){HS.players=HS.players.filter((p,j)=>j===0||p.online);HS.G=null;HS.phase='lobby';refreshDeck()}break;
 }
 if(HS.phase==='vote')stepVote();
 broadcast()}
/* +2분 연장: 비밀 투표, 접속 중인 전원 찬성(만장일치)일 때만 연장 */
function checkExt(force){const g=HS.G,e=g.ext;if(!e)return false;const on=HS.players.map((p,j)=>j).filter(j=>HS.players[j].online);
 if(!force&&!on.every(j=>e.votes[j]!==null))return false;
 const ok=on.every(j=>e.votes[j]===true);if(ok)g.endAt+=120000;else g.extCool=Date.now()+EXT_COOL;
 g.extMsg={seq:++g.extSeq,ok,text:ok?'✅ 만장일치! 토론 시간이 2분 연장되었습니다.':'❌ 만장일치가 아니어서 연장되지 않았습니다. (1분 뒤 다시 요청 가능)'};g.ext=null;return true}
function hostTick(){if(!HS)return;let ch=false;const now=Date.now();
 if(HS.phase==='day'&&HS.G.ext&&now>=HS.G.ext.endAt&&checkExt(true))ch=true;
 if(HS.phase==='day'&&now>=HS.G.endAt){HS.G.ext=null;startVote();ch=true}
 if(HS.phase==='night'){let k=false;HS.players.forEach((p,j)=>{const s=HS.G.ns[j];if(!p.online&&p.offAt&&now-p.offAt>45000&&s.stage!=='done'){s.stage='done';k=true}});if(k){checkNight();ch=true}}
 if(HS.phase==='vote'&&stepVote())ch=true;
 if(ch)broadcast()}

function silView(g){const s=g.silenced;if(!s)return null;return s[0]==='p'?{k:'p',idx:+s.slice(1),name:HS.players[+s.slice(1)].name}:{k:'f',label:'바닥 카드 '+(+s.slice(1)+1)}}
function viewFor(i){const g=HS.G,v={code:HS.code,phase:HS.phase,me:i,isHost:i===0,names:HS.players.map(p=>p.name),online:HS.players.map(p=>p.online)};
 if(HS.phase==='lobby'){v.cfg=HS.cfg;v.canStart=canStart();v.total=deckTotal();return v}
 v.gid=g.gid;v.N=g.N;v.F=g.F;v.deckAll=g.deckRoles;
 if(HS.phase==='night'){const s=g.ns[i];v.stage=s.stage;v.doneCount=g.ns.filter(x=>x.stage==='done').length;v.myRole=hApp('p'+i);
  if(s.stage==='reveal')v.hasAction=!!actSpec(i);if(s.stage==='action')v.spec=actSpec(i);if(s.stage==='result')v.res=s.res}
 else if(HS.phase==='day'){v.remain=Math.max(0,g.endAt-Date.now());const dc={};g.roles.forEach(r=>dc[r]=(dc[r]||0)+1);v.deck=dc;v.silenced=silView(g);v.chat=g.chat;v.chatN=g.chatN;v.dm=g.dm.filter(x=>x.f===i||x.to===i); // 비밀 채팅은 당사자에게만 보냄
  v.order=g.order;v.extMsg=g.extMsg;v.extCool=Math.max(0,g.extCool-Date.now());
  if(g.ext){const on=HS.players.filter(p=>p.online).length;v.ext={left:Math.max(0,g.ext.endAt-Date.now()),my:g.ext.votes[i],n:g.ext.votes.filter((x,j)=>x!==null&&HS.players[j].online).length,tot:on}}else v.ext=null}
 else if(HS.phase==='vote'){const vt=g.vote,s=vt.vs[i],now=Date.now();v.vstage=vt.vstage;v.voted=s.voted;v.timeout=s.timeout;v.special=s.special;v.extraDone=s.extraDone;v.done=s.done;v.doneCount=vt.vs.filter(x=>x.done).length;v.deckRoles=g.deckRoles;
  if(vt.vstage==='count'){v.tmode='count';v.tleft=vt.countAt-now}else if(!s.voted||(s.special&&!s.done)){v.tmode='vote';v.tleft=s.deadline-now}else if(!s.done){v.tmode='wait';v.tleft=s.doneAt-now}else{v.tmode='none';v.tleft=0}}
 else{v.final=g.hold;v.init=g.init;v.mask=g.mask;v.res=g.result;v.silenced=g.silenced;v.votes=g.votesLog||[];v.stalkTarget=g.stalkTarget;v.rec=HS.players.map(p=>p.rec||{w:0,l:0})}
 return v}
function broadcast(){if(!HS)return;HS.players.forEach((p,i)=>{const v=viewFor(i);if(i===0)onView(v);else if(p.conn&&p.online){try{p.conn.send({t:'view',v})}catch(_){}}})}

/* ================= 네트워크 (PeerJS) ================= */
function popt(){const q=new URLSearchParams(location.search),o={debug:0};if(q.get('peerhost')){o.host=q.get('peerhost');o.port=+(q.get('peerport')||9000);o.path=q.get('peerpath')||'/';o.secure=false}return o}
function leaveNet(){clearInterval(NET.tick);clearVT();try{NET.peer&&NET.peer.destroy()}catch(_){}NET.peer=null;NET.hostConn=null;NET.isHost=false;HS=null;V=null}
function send(m){if(NET.isHost)hostHandle(0,m);else if(NET.hostConn&&NET.hostConn.open){try{NET.hostConn.send(m)}catch(_){}}}
function busy(t){P(`<div class=big>⏳</div><p style="text-align:center">${t}</p>`)}
function netErr(e){const t=e&&e.type;const msg={'peer-unavailable':'방을 찾을 수 없습니다. 방 코드를 다시 확인하세요.','timeout':'방장에게 연결하지 못했습니다. 방장 화면이 켜져 있는지 확인하세요.','network':'연결 서버에 닿지 못했습니다. 인터넷 연결을 확인하세요.','server-error':'연결 서버에 닿지 못했습니다. 잠시 후 다시 시도하세요.','socket-error':'연결 서버에 닿지 못했습니다. 인터넷 연결을 확인하세요.','socket-closed':'연결 서버와의 연결이 끊겼습니다.'}[t]||('연결 오류: '+(t||'알 수 없음'));leaveNet();menu(msg)}
function createRoom(name){busy('방을 만드는 중…');let tries=0;
 const go=()=>{const code=String(Math.floor(1000+Math.random()*9000)),peer=new Peer('hbm-'+code,popt());
  peer.on('open',()=>{NET.peer=peer;NET.isHost=true;NET.code=code;newHost(code,name);NET.tick=setInterval(hostTick,300);
   peer.on('connection',conn=>{conn.on('data',m=>hostRecv(conn,m));conn.on('close',()=>hostLeft(conn));conn.on('error',()=>hostLeft(conn))});
   peer.on('disconnected',()=>{try{peer.reconnect()}catch(_){}});broadcast()});
  peer.on('error',e=>{if(e.type==='unavailable-id'&&tries++<8){try{peer.destroy()}catch(_){}go()}else if(NET.peer===peer)return;else netErr(e)})};
 go()}
function hostRecv(conn,m){if(!HS||!m||typeof m!=='object')return;if(m.t==='join'){handleJoin(conn,m);return}const i=HS.players.findIndex(p=>p.conn===conn);if(i>0)hostHandle(i,m)}
function handleJoin(conn,m){const rej=t=>{try{conn.send({t:'reject',msg:t})}catch(_){}};
 const i=m.pid?HS.players.findIndex(p=>p.pid===m.pid):-1;
 if(i>0){const p=HS.players[i];p.conn=conn;p.online=true;p.offAt=0;conn.send({t:'welcome',pid:p.pid,code:HS.code})}
 else if(HS.phase!=='lobby')return rej('이미 게임이 진행 중입니다. 다음 판에 참가하세요.');
 else if(HS.players.length>=MAXP)return rej('방이 가득 찼습니다. (최대 '+MAXP+'명)');
 else{const pid=rid();HS.players.push({pid,name:uniq(m.name),conn,online:true});refreshDeck();conn.send({t:'welcome',pid,code:HS.code})}
 broadcast()}
function hostLeft(conn){if(!HS)return;const i=HS.players.findIndex(p=>p.conn===conn);if(i<1)return;if(HS.phase==='lobby'){HS.players.splice(i,1);refreshDeck()}else{HS.players[i].online=false;HS.players[i].conn=null;HS.players[i].offAt=Date.now();if(HS.phase==='day'&&HS.G.ext)checkExt()}broadcast()}
function joinRoom(code,name){busy('방에 접속하는 중…');leaveNet();let opened=false,done=false;const peer=new Peer(popt());NET.peer=peer;
 peer.on('open',()=>{const conn=peer.connect('hbm-'+code,{reliable:true});NET.hostConn=conn;NET.code=code;
  const to=setTimeout(()=>{if(!opened&&!done){done=true;netErr({type:'timeout'})}},12000);
  conn.on('open',()=>{opened=true;clearTimeout(to);const s=JSON.parse(LS.g('hbm-sess')||'null');conn.send({t:'join',name,pid:s&&s.code===code?s.pid:''})});
  conn.on('data',m=>clientRecv(m,name));conn.on('close',()=>lost());conn.on('error',()=>lost())});
 peer.on('error',e=>{if(!done){done=true;netErr(e)}})}
function clientRecv(m,name){if(!m)return;if(m.t==='welcome')LS.s('hbm-sess',JSON.stringify({code:m.code,pid:m.pid,name}));else if(m.t==='view')onView(m.v);else if(m.t==='reject'){leaveNet();menu(m.msg)}}
function lost(){if(NET.isHost||!NET.peer)return;const s=JSON.parse(LS.g('hbm-sess')||'null');clearTimer();clearVT();
 P(`<div class=big>📡</div><h2 style="text-align:center">연결이 끊겼습니다</h2><p style="text-align:center">방장이 나갔거나 네트워크가 불안정합니다.</p>${s?`<button class="btn" onclick="rejoin()">다시 접속</button>`:''}<button class="btn ghost" onclick="menu()">메인으로</button>`)}
function rejoin(){const s=JSON.parse(LS.g('hbm-sess')||'null');if(s)joinRoom(s.code,s.name)}

/* ================= 메뉴 · 규칙 · 대기실 ================= */
function showcase(){clearCards();G=null;env(0);hud('');setView('menu');ROLE_KEYS.forEach((k,i)=>{const c=mkCard('s'+i);c.setFace(k);c.up=true;c.mode='show';c.si=i;c.dealt=true})}
function menu(msg){clearTimer();clearVT();RT++;LASTKEY='';PK=null;XSTEP='';if(msg!==undefined)NETMSG=msg;leaveNet();showcase();
 const s=JSON.parse(LS.g('hbm-sess')||'null'),q=new URLSearchParams(location.search).get('room')||'';
 P(`<div class="logo">한밤중의 마피아</div><div class="tag">3D CARD · ONLINE</div>
 <input class="in" id="nm" placeholder="내 이름" maxlength="8" value="${esc(LS.g('hbm-name')||'')}">
 <button class="btn" onclick="doCreate()">🏠 방 만들기 (방장)</button>
 <div class="joinrow"><input class="in" id="cd" placeholder="방 코드 4자리" inputmode="numeric" maxlength="4" value="${esc(q.replace(/\D/g,'').slice(0,4))}" onkeydown="if(event.key==='Enter')doJoin()"><button class="btn ghost" onclick="doJoin()">🚪 입장</button></div>
 ${s?`<button class="btn ghost" onclick="rejoin()">↩ 이전 방(${esc(s.code)})에 다시 접속</button>`:''}
 ${NETMSG?`<p style="color:#ff9b9b;text-align:center;margin-top:10px">${esc(NETMSG)}</p>`:''}`);NETMSG=''}
function myName(){const n=($('#nm').value||'').trim().slice(0,8)||'손님';LS.s('hbm-name',n);return n}
function doCreate(){const n=myName();LS.d('hbm-sess');createRoom(n)}
function doJoin(){const n=myName(),c=($('#cd').value||'').replace(/\D/g,'');if(c.length!==4){toast('방 코드 4자리를 입력하세요');return}joinRoom(c,n)}
function lobbyPanel(v){const sc=UI.firstChild&&UI.firstChild.scrollTop||0,c=v.cfg,N=v.names.length,T=N+c.F;
 const link=location.protocol.startsWith('http')?location.href.split('?')[0].split('#')[0]+'?room='+v.code:'';
 const st=(l,val,u,a,b)=>`<div class=row><span>${l}</span><div class=stp><button onclick="${a}">−</button><b>${val}${u}</b><button onclick="${b}">＋</button></div></div>`;
 const grp=(title,col,ks)=>`<h3 style="color:${col}">${title}</h3>`+ks.map(k=>`<div class=row><span class=rn><img class=th src="${thumb(k)}"><span class=dot style="background:${ROLES[k].c}"></span>${rspan(k)}</span><div class=stp><button onclick="dkSet('${k}',-1)">−</button><b>${c.deck[k]}</b><button onclick="dkSet('${k}',1)">＋</button></div></div>`).join('');
 hud('🏠 대기실');
 P(`<h2>대기실</h2><div class="codebox"><span>방 코드</span><b>${esc(v.code)}</b></div>${link?`<div class="two"><button class="btn ghost" onclick="copyLink()">🔗 초대 링크 복사</button></div>`:'<p class=sub style="text-align:center">가족에게 위 코드를 알려주세요.</p>'}
 <h3>참가자 <small class="${N>=3?'ok':'bad'}">${N} / ${MAXP}명 (3~${MAXP}명)</small></h3><div class=chips>${v.names.map((n,i)=>`<span class="chip ${i===v.me?'on':''}" style="${v.online[i]?'':'opacity:.4'}">${i===0?'👑 ':''}${esc(n)}${i===v.me?' (나)':''}</span>`).join('')}</div>
 ${v.isHost?`${st('바닥 카드',c.F,'장',`cfgSet({F:${c.F-1}})`,`cfgSet({F:${c.F+1}})`)}${st('낮 토론 시간',c.min,'분',`cfgSet({min:${c.min-1}})`,`cfgSet({min:${c.min+1}})`)}${st('개별 투표 제한 시간',c.voteSec,'초',`cfgSet({voteSec:${c.voteSec-5}})`,`cfgSet({voteSec:${c.voteSec+5}})`)}${st('투표 후 대기 시간',c.waitSec,'초',`cfgSet({waitSec:${c.waitSec-5}})`,`cfgSet({waitSec:${c.waitSec+5}})`)}
 <button class="btn ghost" onclick="randDeck()">🎲 랜덤 구성</button><p class=sub style="margin:4px 0 0;text-align:center">바닥 2~4장 · 모든 카드 1장씩 · 마피아 팀 1장 · 중립은 전체 카드 수에 따라 0~2장 · 나머지 시민 팀</p>
 <h3>카드 덱 <small class="${v.total===T?'ok':'bad'}">${v.total} / ${T}장</small></h3><p class=sub style="margin:0">마피아 팀은 한 직업만, 시민 외 직업은 중복 선택 불가</p>
 ${grp('마피아 팀 (택 1)',TCOL.mafia,['mafia','censor'])}${grp('시민 팀',TCOL.citizen,['police','medium','detective','troublemaker','profiler','fool','citizen'])}${grp('중립 팀',TCOL.solo,['madman','stalker','sorcerer'])}
 <button class="btn" ${v.canStart?'':'disabled'} onclick="send({t:'start'})">🎴 게임 시작</button>${v.canStart?'':`<p class=sub style="text-align:center">참가자 3~${MAXP}명, 카드 수(${T}장)가 맞아야 시작할 수 있어요.</p>`}`
 :`<h3>카드 덱 (${T}장)</h3><p>${ROLE_KEYS.filter(k=>c.deck[k]>0).map(k=>`${rcol(k)}${c.deck[k]>1?' ×'+c.deck[k]:''}`).join(' · ')}</p><p>바닥 ${c.F}장 · 토론 ${c.min}분 · 투표 ${c.voteSec}초 · 대기 ${c.waitSec}초</p><p class=sub style="text-align:center">방장이 게임을 시작하기를 기다리는 중…</p>`}
 <button class="btn ghost" onclick="leave()">나가기</button>`);
 if(sc&&UI.firstChild)UI.firstChild.scrollTop=sc}
function cfgSet(o){send(Object.assign({t:'cfg'},o))}
function dkSet(k,d){const dk={...V.cfg.deck};
 if(d>0){if(k!=='citizen'&&dk[k]>=1){toast(ROLES[k].n+'은(는) 중복 선택할 수 없습니다.');return}
  if((k==='mafia'&&dk.censor>0)||(k==='censor'&&dk.mafia>0)){toast('마피아 팀은 하나의 직업만 출전할 수 있습니다!');return}}
 dk[k]=Math.max(0,dk[k]+d);send({t:'cfg',deck:dk})}
function copyLink(){const u=location.href.split('?')[0].split('#')[0]+'?room='+V.code;try{navigator.clipboard.writeText(u).then(()=>toast('링크를 복사했어요'),()=>toast(u))}catch(_){toast(u)}}

/* ================= 화면(클라이언트) ================= */
function onView(v){v._at=Date.now();V=v;render()} // 받은 시각 기록: 같은 뷰로 다시 그려도 남은 시간이 되돌아가지 않게
function render(){const v=V;if(!v)return;if(v.phase!=='result'){const rb=$('#reopen');if(rb)rb.remove()}if(v.phase!=='day'&&v.phase!=='vote')memoChip();if(v.phase==='lobby'||v.phase==='night')closeNote();if(V.phase!==render.ph){closeZoom();render.ph=V.phase}if(v.phase!=='day')clearTimer();if(v.phase!=='vote')clearVT();
 if(v.phase==='lobby'){LASTKEY='';RT++;XSTEP='';if(G||!ALL.some(c=>c.mode==='show'))showcase();lobbyPanel(v);return}
 ensureTable(v);
 ({night:renderNight,day:renderDay,vote:renderVote,result:renderResult})[v.phase](v)}
function ensureTable(v){if(G&&G.gid===v.gid)return;clearCards();clearFx();closeNote();PK=null;LASTKEY='';XSTEP='';KNOW={};NOTES={};CHCH='all';DMLAST={};DMUN={};LFOLD=true;RFOLD=true;LTAB=0;UNREAD=0;closeB10();LASTEXT=v.extMsg?v.extMsg.seq:0;const gid=v.gid;
 G={gid,N:v.N,F:v.F,me:v.me,names:v.names.map((n,i)=>i===v.me?n+' (나)':n)};
 const ids=[...Array.from({length:v.N},(_,i)=>'p'+i),...Array.from({length:v.F},(_,j)=>'f'+j)];ids.forEach(id=>mkCard(id));mkLabels();layout();setView('table');env(0);
 ids.forEach((id,k)=>setTimeout(()=>{if(!G||G.gid!==gid||!C[id])return;C[id].dealt=true;C[id].home=C[id].dest;sfx.deal()},300+k*140))}
function back(){ALL.forEach(c=>{c.mode='table';c.up=false;c.sel=false;c.glow=0});applyKnow()}
/* 내 화면에만 남기는 밤 정보: 마피아가 본 바닥 카드(앞면), 경찰 후보 2장(지목한 사람 앞), 영매 후보 2장(그 바닥 자리에 위아래) */
function xCard(id,role){let c=C[id];if(!c){c=mkCard(id);c.dealt=true}c.setFace(role);c.up=true;c.mode='table';return c}
function applyKnow(){if(!G)return;
 if(KNOW.mine&&C['p'+G.me]){const c=C['p'+G.me];c.setFace(KNOW.mine);c.up=true}
 if(KNOW.det){if(KNOW.det.floor)xCard('dt',KNOW.det.role);else for(let i=0;i<G.N;i++)if(i!==G.me)xCard('d'+i,KNOW.det.role)}
 if(KNOW.peek&&C[KNOW.peek.id]){const c=C[KNOW.peek.id];c.setFace(KNOW.peek.role);c.up=true}
 if(KNOW.police){xCard('xa',KNOW.police.pair[0]);xCard('xb',KNOW.police.pair[1])}
 if(KNOW.medium){xCard('ma',KNOW.medium.pair[0]);xCard('mb',KNOW.medium.pair[1])}
 placeExtras()}
const front=(tid,ids)=>{const t=C[tid];if(!t||!t.dest)return;const p=t.dest.p,dir=new V3(-p.x,0,-p.z).normalize(),pp=new V3(dir.z,0,-dir.x);ids.forEach((id,k)=>{const c=C[id];if(!c)return;const off=1.85*Math.abs(Math.cos(t.dest.a))+1.15*Math.abs(Math.sin(t.dest.a)),q=p.clone().addScaledVector(dir,off).addScaledVector(pp,ids.length>1?(k?1:-1)*.45:0);q.y=.08;const d={p:q,a:t.dest.a,s:.55};c.dest=d;c.home=d})};
function placeExtras(){if(!G)return;
 if(KNOW.police)front(KNOW.police.id,['xa','xb']);
 if(KNOW.det){if(KNOW.det.floor){const f=C['f'+(G.F>1?1:0)],c=C.dt;if(f&&f.dest&&c){const q=f.dest.p.clone();q.z-=1.05;q.y=.06;const d={p:q,a:0,s:.5};c.dest=d;c.home=d}}else for(let i=0;i<G.N;i++)if(i!==G.me)front('p'+i,['d'+i])}
 if(KNOW.medium){const f=C[KNOW.medium.id];if(f&&f.dest){const p=f.dest.p;f.home={p:p.clone(),a:0,s:.001};['ma','mb'].forEach((id,k)=>{const c=C[id];if(!c)return;const q=p.clone();q.z+=(k?1:-1)*.64;q.y=.1+k*.012;const d={p:q,a:0,s:.56};c.dest=d;c.home=d})}}}
function dropExtras(){KNOW={};['xa','xb','ma','mb','dt','d0','d1','d2','d3','d4'].forEach(id=>{const c=C[id];if(c){c.home={p:c.home.p.clone(),a:c.home.a,s:.001}}});layout()}
const _layout0=layout;layout=function(){_layout0();placeExtras()};
/* 토론 중 추리 메모: 다른 사람 카드를 탭하면 후보 직업을 기록 */
function cardTap(id){if(REVW&&id==='p'+REVW.me){doReveal();return}const v=V,dayish=!!(v&&G&&(v.phase==='day'||v.phase==='vote'));
 if(dayish&&KNOW.medium&&(id==='ma'||id==='mb')){openNote(KNOW.medium.id);return} // 영매 후보 카드 → 그 바닥 카드 추리
 if(dayish&&id==='p'+v.me){openNote(id);return} // 내 카드 → 블러핑 기록
 const c=C[id];if(c&&c.up&&c.face&&c.cs>.1){zoomCard(c.face);return}
 if(!dayish||!/^[pf]\d$/.test(id))return;openNote(id)}
/* 작은 앞면 카드(경찰·영매 후보 등)는 살짝 빗나가게 눌러도 확대되도록 */
function nearCard(x,y){let best=null,bd=34;for(const c of ALL){if(!c.up||!c.face||c.cs<.1||c.mode!=='table'||!c.dealt)continue;const v=c.g.position.clone().project(cam),d=Math.hypot((v.x*.5+.5)*innerWidth-x,(-v.y*.5+.5)*innerHeight-y);if(d<bd){bd=d;best=c.id}}return best}
function zoomCard(k){closeZoom();sfx.flip();const d=document.createElement('div');d.id='zoom';const cv=document.createElement('canvas');cv.width=512;cv.height=768;drawFace(cv.getContext('2d'),k);d.appendChild(cv);d.insertAdjacentHTML('beforeend','<p>화면을 탭하면 닫힙니다</p>');const t0=Date.now();d.onclick=()=>{if(Date.now()-t0>400)closeZoom()};document.body.appendChild(d)}
/* 터치 후 따라오는 가짜 click이 방금 연 확대 화면·메모 창을 눌러버리지 않게 */
$('#gl').addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
function closeB10(){const e=$('#big10');if(e)e.remove()}
function closeZoom(){const e=$('#zoom');if(e)e.remove()}
function noteRoles(){const v=V;if(v.deck)return ROLE_KEYS.filter(k=>v.deck[k]);if(v.deckRoles)return ROLE_KEYS.filter(k=>v.deckRoles.includes(k));return ROLE_KEYS}
const noteName=id=>id[0]==='p'?esc(V.names[+id.slice(1)])+'의 카드':'바닥 '+(+id.slice(1)+1)+' 카드';
let NOTESEL=null;
function openNote(id){closeNote();const sel=(NOTES[id]||[]).slice(),mine=!!G&&id==='p'+G.me,med=!!KNOW.medium&&KNOW.medium.id===id;NOTESEL={id,sel};sfx.tap();
 const ref=mine&&KNOW.mine?`<div class=nref>내 진짜 카드 <img src="${thumb(KNOW.mine)}" onclick="zoomCard('${KNOW.mine}')">${rspan(KNOW.mine)}</div>`:med?`<div class=nref>🔮 영매 조사 ${KNOW.medium.pair.map(k=>`<img src="${thumb(k)}" onclick="zoomCard('${k}')">${rspan(k)}`).join(' 또는 ')}</div>`:'';
 document.body.insertAdjacentHTML('beforeend',`<div id="npick"><h3 style="margin:0 0 4px">${mine?'🗣 내 블러핑 기록':`🔍 ${noteName(id)} 추리`}</h3><p class=sub style="margin:0 0 8px">${mine?'다른 사람에게 내 직업이라고 말한 카드를 골라 두세요. (나만 보입니다)':'후보 직업을 모두 골라 두세요. (나만 보입니다)'}</p>${ref}<div class=chips>${noteRoles().map(k=>`<button class="chip ${sel.includes(k)?'on':''}" data-k="${k}" onclick="noteTog('${k}',this)"><img src="${thumb(k)}">${rspan(k)}</button>`).join('')}</div><div class=two><button class="btn ghost" onclick="NOTESEL.sel=[];saveNote()">지우기</button><button class="btn" onclick="saveNote()">저장</button></div><button class="btn ghost" onclick="closeNote()">닫기</button></div>`)}
function noteTog(k,el){const s=NOTESEL.sel,x=s.indexOf(k);if(x>=0)s.splice(x,1);else s.push(k);el.classList.toggle('on',x<0);sfx.tap()}
function saveNote(){const n=NOTESEL;if(!n)return;if(n.sel.length)NOTES[n.id]=ROLE_KEYS.filter(k=>n.sel.includes(k));else delete NOTES[n.id];closeNote();labelNotes()}
function closeNote(){const e=$('#npick');if(e)e.remove();NOTESEL=null}
function labelNotes(){if(!G)return;const ids=[...Array.from({length:G.N},(_,i)=>'p'+i),...Array.from({length:G.F},(_,j)=>'f'+j)];
 for(const id of ids){const el=$('#lb-'+id);if(!el)continue;const ns=NOTES[id];el.innerHTML=(id[0]==='p'?esc(G.names[+id.slice(1)]):String(+id.slice(1)+1))+(ns&&ns.length?`<span class=nt>${G&&id==='p'+G.me?'🗣':''}${ns.map(k=>`<img src="${thumb(k)}" title="${ROLES[k].n}">`).join('')}</span>`:'')}}
function clearFx(){ALL.forEach(c=>{c.sel=false;c.glow=0;c.gcol=0xffd36a})}
function waitPanel(v,title,extra=''){P(`<div class=big>⏳</div><h2 style="text-align:center">${title}</h2>${extra}<p style="text-align:center" class=sub>${v.doneCount} / ${v.N} 명 완료</p>`)}

/* ---- 밤 ---- */
let REVW=null;
function doReveal(){const w=REVW;if(!w)return;REVW=null;const v=V&&V.phase==='night'&&V.myRole?V:w.v,c=C['p'+w.me],R=ROLES[v.myRole],col=TCOL[R.t];KNOW.mine=v.myRole;c.setFace(v.myRole);c.fl=1;c.glow=1;c.gcol=parseInt(col.slice(1),16);
 sfx.flip();setTimeout(sfx.bell,380);buzz(80);flash(col);setTimeout(()=>{if(C['p'+w.me])C['p'+w.me].glow=0},1900);
 P(`<h2 style="color:${col}">${R.n} <small style="font-size:14px;color:${col}">${TEAM[R.t]}</small></h2><p>${R.d}</p><p class=sub>승리: ${R.w}</p><button class="btn" onclick="send({t:'ack'})">${v.hasAction?'능력 사용':'확인'}</button>`)}
function revTap(){if(REVW)doReveal()}
function flash(col){const d=document.createElement('div');d.id='flash';d.style.background=`radial-gradient(circle at 50% 42%,${col}cc 0,${col}55 22%,transparent 60%)`;document.body.appendChild(d);setTimeout(()=>d.remove(),1300)}
function renderNight(v){env(0);const me=v.me,key=`n|${v.gid}|${v.stage}`,waiting=v.stage==='done';
 if(key===LASTKEY&&!waiting)return;LASTKEY=key;hud(`🌙 밤 · 방 ${v.code}`);
 REVW=null;if(v.stage==='reveal'){clearFx();back();const c=C['p'+me];c.fm.map=backTex();c.fm.needsUpdate=true;c.face=null;c.up=false;c.mode='inspect';REVW={me,v};sfx.deal();
  P(`<h2 style="text-align:center">🃏 당신이 받은 카드</h2><p style="text-align:center">카드를 눌러 직업을 확인하세요.</p><button class="btn" onclick="doReveal()">카드 뒤집기</button>`)}
 else if(v.stage==='action'){back();const sp=v.spec;
  if(sp.kind==='nodet')P(`<h2>${sp.title}</h2><p>${sp.sub}</p><button class="btn" onclick="send({t:'pick',ids:[]})">확인</button>`);
  else if(sp.kind==='prof')P(`<h2>${sp.title}</h2><p>${sp.sub}</p><button class="btn" onclick="send({t:'pick',ids:[]})">확인하기</button>`);
  else if(sp.kind==='tm'){TMS={sp,a:null};tmStep(0)}
  else choose(sp.items,sp.n,sp.title,id=>send({t:'pick',ids:[].concat(id)}),sp.sub)}
 else if(v.stage==='result'){back();const r=v.res;let h='';
  if(r.k==='peek'){KNOW.peek={id:r.id,role:r.role};const c=C[r.id];c.setFace(r.role);c.mode='inspect';sfx.flip();h=`<h2>${esc(r.label)}</h2><p>이 카드는 ${rcol(r.role)} 입니다.</p>`}
  else if(r.k==='pair'){if(r.tid[0]==='p')KNOW.police={id:r.tid,pair:r.pair};else KNOW.medium={id:r.tid,pair:r.pair};applyKnow()}
  if(r.k==='peek'){}
  else if(r.k==='pair')h=`<h2>조사 결과</h2><div class=pair>${r.pair.map(k=>`<img src="${thumb(k)}">`).join('')}</div><p style="text-align:center">${esc(r.pre)}<br>${rcol(r.pair[0])} 또는 ${rcol(r.pair[1])} 입니다.<br><span class=sub>(둘 중 하나가 진짜입니다)</span></p>`;
  else if(r.k==='tm'){KNOW.tm=r;h=`<h2>🃏 교환 예약</h2>${tmInfo(r.fool)}${r.a?`<p style="text-align:center"><b>${esc(r.a)}</b>의 카드를<br><b>${r.kind==='f'?'바닥 카드':'다른 플레이어'}</b> 중 무작위 1장과 맞바꿉니다.<br><span class=sub>(밤이 끝나면 적용 · 어느 카드인지는 나도 모릅니다)</span></p>`:'<p style="text-align:center">아무 카드도 바꾸지 않았습니다.</p>'}`}
  else if(r.k==='prof'){KNOW.prof=r.n;h=`<h2>🧠 프로파일링 결과</h2><div class=big style="color:${TCOL.solo}">${r.n}명</div><p style="text-align:center">플레이어 중 <b style="color:${TCOL.solo}">중립 카드</b>를 가진 사람은<br><b>${r.n}명</b>입니다.</p>`}
  else if(r.k==='det'){KNOW.det={role:r.role,floor:r.loc==='바닥'};applyKnow();h=`<h2>${rspan(r.role)} 추적</h2><div class=pair><img src="${thumb(r.role)}"></div><p style="text-align:center">${rcol(r.role)} 카드는 현재 <b>${r.loc}</b> 에 있습니다.</p>`}
  else h=`<h2>능력 사용 완료</h2><p>${esc(r.text)}</p>${r.extra?`<p style="color:#ffd36a">${esc(r.extra)}</p>`:''}`;
  P(`${h}<button class="btn" onclick="send({t:'ack'})">확인했습니다</button>`)}
 else{back();clearFx();waitPanel(v,'다른 플레이어를 기다려요')}}

/* 말썽쟁이: 바보 위치 확인 → 플레이어 선택 → 바닥/다른 플레이어/안 바꿈 → 대상 선택 */
let TMS=null;
const tmInfo=f=>`<div class=mynote>🤪 ${f?`<b style="color:${TCOL.citizen}">바보</b> 카드는 지금 ${f==='f'?'<b>바닥</b>에 있습니다.':'<b>플레이어 중 한 명</b>이 가지고 있습니다.'}`:`이번 판에는 <b style="color:${TCOL.citizen}">바보</b> 카드가 없습니다.`}</div>`;
function tmLabel(id){const it=TMS&&TMS.sp.items.find(o=>o.id===id);return it?esc(it.label):id}
function tmMark(){if(TMS&&TMS.a&&C[TMS.a]){C[TMS.a].glow=1;C[TMS.a].gcol=0xffb05a}}
function tmStep(n){const t=TMS;if(!t)return;const sp=t.sp;PK=null;clearFx();sfx.tap();
 if(n===0){t.a=null;choose(sp.players,1,sp.title,id=>{t.a=id;tmStep(1)},'카드를 바꿀 플레이어를 고르세요. (자신 포함 · 카드를 탭해도 됩니다)');
  $('#ui .panel h3').insertAdjacentHTML('afterend',tmInfo(sp.fool));$('#ok').insertAdjacentHTML('afterend','<button class="btn ghost" onclick="tmSend([\'none\'])">카드를 바꾸지 않음</button>')}
 else{tmMark();P(`<h3 style="margin-top:0">🃏 <b>${tmLabel(t.a)}</b>의 카드를…</h3>${tmInfo(sp.fool)}<button class="btn" onclick="tmSend([TMS.a,'f'])">🂠 바닥 카드 중 무작위와 바꾸기</button><button class="btn" onclick="tmSend([TMS.a,'p'])">👥 다른 플레이어 중 무작위와 바꾸기</button><button class="btn ghost" onclick="tmSend(['none'])">바꾸지 않기</button><button class="btn ghost" onclick="tmStep(0)">← 다른 플레이어 고르기</button>`)}}
function tmSend(ids){PK=null;clearFx();TMS=null;sfx.tap();send({t:'pick',ids})}

/* ---- 낮 : 태블릿=좌우 패널(왼쪽 진행·능력 / 오른쪽 채팅), 스마트폰=아래 패널(진행·채팅·능력 탭) ---- */
let CHCH='all',DMLAST={},DMUN={},LFOLD=true,RFOLD=true,LTAB=0,UNREAD=0,EXTCD=0,B10D=false,DAYPH=false,DAYG=0;
const deckStr=d=>ROLE_KEYS.filter(k=>d[k]).map(k=>`${rcol(k)}${d[k]>1?'×'+d[k]:''}`).join(', ');
const ring=w=>`<svg viewBox="0 0 120 120" width="${w}" style="flex:none"><circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="8"/><circle class="rgv" cx="60" cy="60" r="52" fill="none" stroke="#e8c46a" stroke-width="8" stroke-linecap="round" stroke-dasharray="326.7" transform="rotate(-90 60 60)"/><text class="tmv" x="60" y="71" text-anchor="middle" font-size="30" font-weight="700" fill="#fff">0:00</text></svg>`;
const orderHtml=v=>v.order?`<p style="margin:0 0 8px">📢 추천 발언 순서<br>${v.order.map(i=>`<b>${esc(v.names[i])}</b>`).join(' ➔ ')}</p>`:'';
function dayTop(v,o){return`${o&&v.order?`<p>📢 추천 발언 순서<br>${v.order.map(i=>`<b>${esc(v.names[i])}</b>`).join(' ➔ ')}</p>`:''}<p>🃏 구성 카드<br>${deckStr(v.deck)}</p>`}
function miniDeck(v){const s=v.silenced;return ROLE_KEYS.filter(k=>v.deck[k]).map(k=>`<div>${rcol(k)}${v.deck[k]>1?' ×'+v.deck[k]:''}</div>`).join('')+(s&&s.k==='p'?`<div style="color:${TCOL.mafia};margin-top:4px">🤫 ${esc(s.name)}</div>`:'')}
/* 직업 매뉴얼(능력 탭): 이번 판 직업 먼저, 빠진 직업은 흐리게 */
function manualHtml(v){const set=v&&v.deckAll?new Set(v.deckAll):null,keys=set?[...ROLE_KEYS.filter(k=>set.has(k)),...ROLE_KEYS.filter(k=>!set.has(k))]:ROLE_KEYS;
 return`<p class=sub style="margin:0">이번 판 직업이 먼저 나오고 빠진 직업은 흐리게 보입니다. 그림을 탭하면 크게 볼 수 있어요.</p>
 <h3>진영 및 승리 조건</h3><p style="margin:0;font-size:14px;line-height:1.6"><b style="color:${TCOL.mafia}">마피아 팀</b> 마피아 팀원이 플레이어 중에 있고, 마피아 팀 외 다른 사람이 처형되거나 아무도 처형되지 않으면 승리<br><b style="color:${TCOL.citizen}">시민 팀</b> 마피아 팀원을 처형하면 승리<br><b style="color:${TCOL.solo}">중립 팀</b> 각자의 조건 달성 시 승리<br><span class=sub>※ 승패는 밤이 끝난 뒤 최종적으로 들고 있는 카드 기준 · 동점이면 처형 없음</span></p>
 <h3>직업</h3>${keys.map(k=>{const R=ROLES[k];return`<div class="mr${set&&!set.has(k)?' off':''}"><img src="${thumb(k)}" onclick="zoomCard('${k}')"><div>${rcol(k)} <small style="color:${TCOL[R.t]}">${TEAM[R.t]}</small><br>${R.d}</div></div>`}).join('')}`}
function memoChip(){const e=$('#mymemo');let t=[];
 if(V&&(V.phase==='day'||V.phase==='vote')){if(KNOW.tm)t.push(`🃏 바보 카드: <b>${KNOW.tm.fool==='f'?'바닥':KNOW.tm.fool==='p'?'플레이어 중':'없음'}</b>`);if(KNOW.prof!=null)t.push(`🧠 중립 카드: <b>${KNOW.prof}명</b>`)}
 if(!t.length){if(e)e.remove();return}
 const h=t.map(x=>`<span>${x}</span>`).join('');if(e){if(e.innerHTML!==h)e.innerHTML=h}else document.body.insertAdjacentHTML('beforeend',`<div id="mymemo">${h}</div>`)}
function dayInfo(v){let h='';const s=v.silenced;
 if(KNOW.tm)h+=`<div class=mynote>🃏 내 밤 행동 · ${KNOW.tm.a?`<b>${esc(KNOW.tm.a)}</b>의 카드 ↔ ${KNOW.tm.kind==='f'?'바닥 카드':'다른 플레이어'} 중 무작위 1장`:'교환하지 않음'}</div>`;
 if(KNOW.prof!=null)h+=`<div class=mynote>🧠 내 프로파일링 결과: 플레이어 중 <b style="color:${TCOL.solo}">중립 카드</b> <b>${KNOW.prof}명</b></div>`;
 if(s&&s.k==='p')h+=`<div class=note>🤫 <b style="color:${TCOL.mafia}">[검열관의 검열 저주]</b> 발생!<br>📢 <b>${esc(s.name)}</b> 님은 밤사이 검열관에게 지목당했습니다.${s.idx===v.me?' <b>(바로 당신입니다!)</b>':''}<br>⚠️ 낮 토론 중 <b style="color:${TCOL.mafia}">직접 말할 수 없으며, 오직 글(채팅)으로만</b> 의사 전달이 가능합니다!</div>`;
 else if(s&&s.k==='f')h+=`<div class=note>🤫 <b style="color:${TCOL.mafia}">[검열관의 저주]</b>가 [${esc(s.label)}] 카드를 향해 허공으로 흩어졌습니다.</div>`;
 return h}
const dmTh=(v,j)=>(v.dm||[]).filter(m=>m.f===j||m.to===j);
const chatHtml=v=>{if(CHCH==='all')return v.chat.length?v.chat.map(m=>`<div class=cm><b>${esc(v.names[m.i]||'?')}</b> ${esc(m.t)}</div>`).join(''):'<div class=cm style="opacity:.5">아직 채팅이 없습니다.</div>';
 const th=dmTh(v,CHCH);return th.length?th.map(m=>`<div class="cm dm"><b>${m.f===v.me?'나':esc(v.names[m.f]||'?')}</b> ${esc(m.t)}</div>`).join(''):`<div class=cm style="opacity:.5">${esc(v.names[CHCH]||'?')}님과의 비밀 채팅입니다. 두 사람에게만 보입니다.</div>`};
const chHtml=v=>`<button class="chb${CHCH==='all'?' on':''}" onclick="setCh('all')">💬 전체${UNREAD?`<b class=cb>${UNREAD>9?'9+':UNREAD}</b>`:''}</button>`+v.names.map((n,j)=>j===v.me?'':`<button class="chb dmb${CHCH===j?' on':''}" onclick="setCh(${j})">🤫 ${esc(n)}${DMUN[j]?`<b class=cb>${DMUN[j]>9?'9+':DMUN[j]}</b>`:''}</button>`).join('');
function drawChat(v){v=v||V;if(!v||v.phase!=='day')return;setH('#chch',chHtml(v));const cl=$('#chatlog');if(cl){const h=chatHtml(v);if(cl._h!==h){const stick=cl.scrollTop+cl.clientHeight>=cl.scrollHeight-30;cl.innerHTML=h;cl._h=h;if(stick)cl.scrollTop=cl.scrollHeight}}
 const i=$('#cin');if(i){const ph=CHCH==='all'?'채팅 입력 (모두에게)':`🤫 ${v.names[CHCH]||''}에게만 보이는 비밀 채팅`;if(i.placeholder!==ph)i.placeholder=ph}}
function setCh(c){CHCH=c;if(c==='all')UNREAD=0;else DMUN[c]=0;updUnread();drawChat();const cl=$('#chatlog');if(cl)cl.scrollTop=cl.scrollHeight;const i=$('#cin');if(i)i.focus()}
const chatHidden=()=>DAYPH?(LFOLD||LTAB!==2):RFOLD;
function dayShell(v){const ph=DAYPH,tabs=a=>`<div class="tabs">${a.map(([t,l])=>`<button class="tab" data-t="${t}" onclick="setTab(${t})">${l}</button>`).join('')}</div>`,
 prog=`${ph?'<div class=dtxt id="dorder"></div>':''}<div id="dayinfo"></div><div id="extbox"></div>${v.isHost?`<button class="btn" onclick="send({t:'tovote'})">토론 종료 → 투표</button>`:'<p class=sub style="text-align:center;margin:8px 0 0">방장이 토론을 마치거나 시간이 끝나면 투표가 시작됩니다.</p>'}`,
 chat=`<div id="chch" class="chrow"></div><div id="chatlog"></div><div class="cinrow"><input class="in" id="cin" maxlength="80" placeholder="채팅 입력 (모두에게)" onkeydown="if(event.key==='Enter')sendChat()"><button class="btn" onclick="sendChat()">전송</button></div>`;
 if(ph)return`<div id="lp" class="panel dayp${LFOLD?' fold':''}"><div class="dtop" onclick="if(LFOLD)foldL(false)">${ring(64)}<div class=dtxt id="dtop"></div><button class="hb" onclick="event.stopPropagation();foldL(!LFOLD)"><span class=fa></span><b class=unr></b></button></div>
  <div class="lfull">${tabs([[0,'⏱ 진행'],[2,'💬 채팅<b class=unr></b>'],[1,'📖 능력']])}<div class="tb" data-t="0">${prog}</div><div class="tb" data-t="2">${chat}</div><div class="tb" data-t="1">${manualHtml(v)}</div></div></div>`;
 return`<div id="lp" class="side lp${LFOLD?' fold':''}"><div class="sb">
  <div class="lmini" onclick="foldL(false)">${ring(62)}<div class="mdeck" id="mdeck"></div><button class="hb">▶ 펼치기</button></div>
  <div class="lfull"><div class="lhead">${tabs([[0,'⏱ 진행'],[1,'📖 능력']])}<button class="hb" onclick="foldL(true)" aria-label="접기">◀</button></div>
   <div class="tb" data-t="0"><div class=dtop>${ring(70)}<div class=dtxt id="dtop"></div></div>${prog}</div><div class="tb" data-t="1">${manualHtml(v)}</div></div></div></div>
 <div id="rp" class="side rp${RFOLD?' fold':''}"><button class="rh" onclick="foldR(false)" aria-label="채팅 열기">💬<b class=unr></b></button><div class="sb">
  <div class="rhead"><b>💬 채팅</b><button class="hb" onclick="foldR(true)">닫기 ▶</button></div>${chat}</div></div>`}
function renderDay(v){env(1);hud(`☀️ 낮 · 토론 · 방 ${v.code}`);memoChip();const key=`d|${v.gid}`;const at=v._at||Date.now();DAYEND=at+v.remain;EXTCD=at+(v.extCool||0);
 if(LASTKEY!==key){LASTKEY=key;LASTCHAT=v.chatN;back();clearFx();
  if(DAYG!==v.gid){DAYG=v.gid;UNREAD=0;DAYTOTAL=Math.max(1,v.remain/1000);belled=false;warned=false;B10D=false;buzz(120)}
  DAYPH=isPhone();if(!DAYPH&&LTAB===2)LTAB=0;UI.innerHTML=dayShell(v);setTab(LTAB);updUnread();labelNotes()}
 setH('#dtop',dayTop(v,!DAYPH));if(DAYPH)setH('#dorder',orderHtml(v));setH('#mdeck',miniDeck(v));setH('#dayinfo',dayInfo(v));
 if(v.ext&&v.ext.my===null){if(!EXTAUTO){EXTAUTO=true;foldL(false);setTab(0)}}else if(!v.ext)EXTAUTO=false;
 if(v.chatN>LASTCHAT){const nw=v.chat.slice(-Math.min(v.chat.length,v.chatN-LASTCHAT)).filter(m=>m.i!==v.me);if(chatHidden()&&nw.length){UNREAD+=nw.length;const m=nw[nw.length-1];if(SET.chatToast)toast('💬 '+(v.names[m.i]||'?')+': '+m.t);updUnread()}}LASTCHAT=v.chatN;
 {const first=!('_ok' in DMLAST);DMLAST._ok=1;v.names.forEach((n,j)=>{if(j===v.me)return;const th=dmTh(v,j),mx=th.reduce((a,m)=>Math.max(a,m.id),0),last=DMLAST[j]||0;
  if(!first&&mx>last){const nw=th.filter(m=>m.f===j&&m.id>last);if(nw.length&&(chatHidden()||CHCH!==j)){DMUN[j]=(DMUN[j]||0)+nw.length;if(SET.chatToast)toast('🤫 '+n+': '+nw[nw.length-1].t)}}DMLAST[j]=mx})}
 updUnread();setH('#extbox',extHtml(v));updExt(Math.max(0,Math.ceil((DAYEND-Date.now())/1000)));
 if(v.extMsg&&v.extMsg.seq>LASTEXT){LASTEXT=v.extMsg.seq;toast(v.extMsg.text);v.extMsg.ok?sfx.bell():sfx.tap()}
 drawChat(v);
 clearFx();if(v.silenced&&v.silenced.k==='p'&&C['p'+v.silenced.idx]){const c=C['p'+v.silenced.idx];c.glow=1;c.gcol=0xff3b4e}
 startTimer()}
/* 내용이 바뀔 때만 다시 그림(누르는 중인 버튼이 사라지지 않게) */
function setH(sel,h){const e=$(sel);if(e&&e._h!==h){e.innerHTML=h;e._h=h}}
function extHtml(v){const e=v.ext,last=v.extMsg?`<p class=sub style="margin:4px 0 0">${esc(v.extMsg.text)}</p>`:'';
 if(!e)return`<button class="btn ghost" id="extbtn" style="margin-top:6px" onclick="send({t:'extreq'})"></button>`+last;
 return`<div class=extq>⏱ <b>토론 2분 연장 투표</b> 진행 중 · 비밀 투표, 만장일치일 때만 연장<br>${e.my===null?`<div class=two><button class="btn ghost" style="margin-top:6px" onclick="send({t:'extvote',yes:false})">반대</button><button class="btn" style="margin-top:6px" onclick="send({t:'extvote',yes:true})">찬성</button></div>`:`<span class=sub>투표 완료 · 결과를 기다리는 중 (${e.n}/${e.tot})</span>`}<span class=sub style="display:block;margin-top:4px">${Math.ceil(e.left/1000)}초 안에 응답하지 않으면 반대로 처리됩니다.</span></div>`}
/* 연장 버튼: 남은 시간 3분 이하부터, 실패 후 1분 쿨타임 */
function updExt(left){const b=$('#extbtn');if(!b)return;const cd=Math.ceil((EXTCD-Date.now())/1000);let t,dis=true;
 if(left>EXT_OPEN/1000)t='⏱ +2분 연장 (남은 3분부터)';
 else if(cd>0)t=`⏱ +2분 연장 (${cd}초 뒤 가능)`;
 else{t='⏱ +2분 연장 요청';dis=false}
 if(b.textContent!==t)b.textContent=t;b.disabled=dis}
function chatSeen(){if(chatHidden())return;if(CHCH==='all')UNREAD=0;else DMUN[CHCH]=0;updUnread();drawChat();const cl=$('#chatlog');if(cl)cl.scrollTop=cl.scrollHeight}
function foldL(f){LFOLD=f;const e=$('#lp');if(!e)return;e.classList.toggle('fold',f);const sb=e.querySelector('.sb')||e;sb.scrollTop=0;if(f&&DAYPH){const i=$('#cin');if(i)i.blur()}chatSeen()}
function foldR(f){RFOLD=f;const e=$('#rp');if(!e)return;e.classList.toggle('fold',f);if(f){const i=$('#cin');if(i)i.blur()}chatSeen()}
function setTab(t){LTAB=t;document.querySelectorAll('#lp .tab').forEach(b=>b.classList.toggle('on',+b.dataset.t===t));document.querySelectorAll('#lp .tb').forEach(b=>b.style.display=+b.dataset.t===t?'':'none');const sb=$('#lp .sb');if(sb)sb.scrollTop=0;chatSeen()}
function updUnread(){const n=UNREAD+Object.keys(DMUN).reduce((a,k)=>a+(DMUN[k]||0),0);document.querySelectorAll('.unr').forEach(e=>e.textContent=n?(n>9?'9+':String(n)):'')}
function sendChat(){const e=$('#cin');if(!e)return;const t=e.value.trim();if(!t)return;send(CHCH==='all'?{t:'chat',text:t}:{t:'dm',to:CHCH,text:t});e.value='';e.focus()}
/* 10초 남았을 때 화면 가득 큰 '10초' */
function big10(){buzz([200,100,200]);if(!SET.big10)return;closeB10();const d=document.createElement('div');d.id='big10';d.textContent='10초';document.body.appendChild(d);sfx.bell();setTimeout(()=>d.remove(),2600)}
function startTimer(){clearTimer();TM=setInterval(drawTimer,250);drawTimer()}
function drawTimer(){const left=Math.max(0,Math.ceil((DAYEND-Date.now())/1000));if(left>0)belled=false;if(left>60)warned=false;if(left>10)B10D=false;
 if(left===60&&!warned&&DAYTOTAL>60){warned=true;if(SET.warn)toast('🚨 낮 토론 종료까지 1분 남았습니다!')}
 if(left<=10&&left>=8&&!B10D&&DAYTOTAL>10&&V&&V.phase==='day'){B10D=true;big10()}
 if(left!==lastL){lastL=left;if(left>0&&left<=10)sfx.tick()}if(left===0&&!belled){belled=true;sfx.bell()}
 const t=Math.floor(left/60)+':'+String(left%60).padStart(2,'0'),off=326.7*(1-Math.min(1,left/DAYTOTAL));
 document.querySelectorAll('.tmv').forEach(e=>{if(e.textContent!==t)e.textContent=t});document.querySelectorAll('.rgv').forEach(e=>{e.style.strokeDashoffset=off;e.style.stroke=left<=10?'#ff6b6b':''});
 updExt(left)}

/* ---- 투표 ---- */
function startVT(){clearVT();VT=setInterval(drawVT,250);drawVT()}
function drawVT(){const el=$('#vt'),left=Math.max(0,Math.ceil((VEND-Date.now())/1000));
 if(VMODE==='vote'){if(left>10)VB10=false;else if(left>=8&&!VB10&&V&&V.phase==='vote'){VB10=true;big10()}}
 if(!el)return;
 el.textContent=VMODE==='count'?`⏳ 결과 공개까지 ${left}초`:VMODE==='wait'?`🤫 정체 은폐를 위해 잠시 대기합니다 · ${left}초`:`⏱ 남은 시간 ${left}초`;
 el.style.color=VMODE==='vote'&&left<=10?'#ff8b8b':'';
 if(VMODE==='vote'&&left<=10&&left>0&&!VWARN&&V&&V.special!=='sorcerer'){VWARN=true;if(SET.warn)toast('🚨 투표 시간 10초 남았습니다! 서두르세요!')}}
function renderVote(v){env(1);VEND=(v._at||Date.now())+Math.max(0,v.tleft);VMODE=v.tmode;
 const st=v.vstage==='count'?'count':!v.voted?'vote':(v.special&&!v.done&&!v.extraDone)?'extra':'wait',key=`v|${v.gid}|${st}|${XSTEP}`;
 if(key===LASTKEY&&st!=='wait'&&st!=='count'){startVT();return}
 if(key!==LASTKEY)VWARN=false;LASTKEY=key;hud(`🗳 투표 · 방 ${v.code}`);memoChip();back();clearFx();labelNotes();
 const vt='<p id="vt" class="vt"></p>',others=()=>v.names.map((n,j)=>({id:'p'+j,label:n})).filter(o=>o.id!=='p'+v.me);
 if(st==='vote'){buzz(120);choose([...v.names.map((n,j)=>({id:'p'+j,label:n+(j===v.me?' (나)':'')})),{id:'none',label:'아무도 처형하지 않음 (none)'}],1,'🗳 처형할 플레이어',id=>send({t:'vote',id}),'가장 마피아 같은 사람을 고르세요. 자신도 고를 수 있고, 마피아 팀이 없다고 판단되면 "아무도 처형하지 않음"을 고르세요. 투표는 비밀입니다.');UI.firstChild.insertAdjacentHTML('afterbegin',vt)}
 else if(st==='extra'){
  if(v.special==='sorcerer'){
   if(XSTEP==='form')P(`${vt}<h2>🔮 주술사의 예언</h2><p class=sub>밤이 끝난 뒤의 <b>최종 직업</b>을 모두 맞히면 단독 승리합니다. (자신 제외)</p>${v.names.map((n,j)=>j===v.me?'':`<div class=pr><span>${esc(n)}</span><select id="pr${j}">${v.deckRoles.map(k=>`<option value="${k}" style="color:${TCOL[ROLES[k].t]}">${ROLES[k].n}</option>`).join('')}</select></div>`).join('')}<button class="btn" onclick="submitProphecy()">예언 제출</button>`);
   else P(`${vt}<h2>🔮 예언</h2><p>나를 제외한 모두의 직업을 예언하시겠습니까?</p><div class=two><button class="btn ghost" onclick="send({t:'extra',x:'skip'})">아니오</button><button class="btn" onclick="XSTEP='form';LASTKEY='';render()">예</button></div>`)}
  else{
   if(XSTEP==='pick'){choose(others(),1,'👣 스토커의 타깃',id=>{XSTEP='';send({t:'extra',x:'stalk',id})},'이 사람이 처형되면 당신이 승리합니다.');UI.firstChild.insertAdjacentHTML('afterbegin',vt)}
   else P(`${vt}<h2>👣 타깃 지정</h2><p>지금 타깃을 지정하시겠습니까?</p><div class=two><button class="btn ghost" onclick="send({t:'extra',x:'skip'})">아니오</button><button class="btn" onclick="XSTEP='pick';LASTKEY='';render()">예</button></div>`)}}
 else if(st==='count')P(`<div class=big>🗳</div><h2 style="text-align:center">모든 투표가 완료되었습니다!</h2><p id="vt" class="vt" style="font-size:21px"></p>`);
 else waitPanel(v,v.timeout?'시간 초과 (기권 처리)':'투표 완료!',vt);
 startVT()}
function submitProphecy(){const v=V,guess={};v.names.forEach((n,j)=>{if(j!==v.me)guess[j]=$('#pr'+j).value});XSTEP='';sfx.bell();send({t:'extra',x:'prophecy',guess})}

/* ---- 결과 ---- */
function renderResult(v){const key=`r|${v.gid}`;if(key===LASTKEY)return;LASTKEY=key;buzz([100,60,100]);++RT;DETAILGID=0;back();clearFx();env(1);resultPanel(v,true)}
let DETAILGID=0;
/* 최종 투표 결과 패널 (상세 화면에서 ◀ 로 다시 돌아올 때는 효과 없이 패널만) */
function resultPanel(v,fx){const res=v.res,N=v.N;hud('📊 최종 투표 결과');
 const mx=Math.max(1,...Object.values(res.cnt)),iWon=res.winners.includes(v.me),civLoss=/패배 \(마피아 없음\)/.test(res.banner);
 P(`<h2>최종 투표 결과</h2>${v.names.map((n,i)=>{const c=res.cnt['p'+i]||0;return`<div class=bar><span>${esc(n)}</span><i style="width:${c/mx*60}%;min-width:${c?6:0}px"></i><b>${c}표</b></div>`}).join('')}${res.cnt.none?`<div class=bar><span>처형 안 함</span><i style="width:${res.cnt.none/mx*60}%;min-width:6px;background:linear-gradient(90deg,#667,#aab)"></i><b>${res.cnt.none}표</b></div>`:''}
  <p style="margin-top:10px">처형 대상: <b>${res.ex==='none'?'아무도 처형되지 않음':esc(v.names[+res.ex.slice(1)])}</b></p>
  ${civLoss?`<div class="banner lose"><span>${colBanner('시민 팀 패배')}</span></div>`:`<div class="banner${iWon?'':' lose'}">👑 최 종 승 리 👑<br><span>${colBanner(res.banner.replace(/\s*(단독|공동)?\s*승리$/,''))}</span></div>`}
  <button class="btn" onclick="showDetail()">상세 직업 확인 ▶</button>`);
 if(fx&&iWon){confetti(0xffd36a);confetti(0xff6b81);confetti(0x7fb6ff);fireworks();sfx.win()}}
/* 내가 이겼을 때 화면 폭죽 */
function fireworks(){const cv=document.createElement('canvas');cv.id='fw';const dpr=Math.min(2,devicePixelRatio||1);cv.width=innerWidth*dpr;cv.height=innerHeight*dpr;document.body.appendChild(cv);
 const x=cv.getContext('2d'),ps=[],cols=['#ffd36a','#ff6b81','#7fb6ff','#7be39a','#ffffff','#c49bff'],t0=performance.now();let last=t0,shots=0;x.scale(dpr,dpr);
 const boom=()=>{const cx=innerWidth*(.12+Math.random()*.76),cy=innerHeight*(.1+Math.random()*.38),c=cols[shots++%cols.length];for(let i=0;i<70;i++){const a=Math.random()*6.283,sp=1.2+Math.random()*4.6;ps.push({x:cx,y:cy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,l:1,c})}sfx.deal()};
 (function f(now){const dt=Math.min(.05,(now-last)/1000),el=now-t0;last=now;if(el<3200&&shots<=el/320)boom();x.clearRect(0,0,innerWidth,innerHeight);x.globalCompositeOperation='lighter';
  for(let i=ps.length-1;i>=0;i--){const p=ps[i];p.x+=p.vx*dt*60;p.y+=p.vy*dt*60;p.vy+=.07*dt*60;p.vx*=.985;p.l-=dt*.7;if(p.l<=0){ps.splice(i,1);continue}x.globalAlpha=p.l;x.fillStyle=p.c;x.beginPath();x.arc(p.x,p.y,2.8,0,6.283);x.fill()}
  if(el<5600&&cv.isConnected)requestAnimationFrame(f);else cv.remove()})(t0)}
function showDetail(){const v=V;if(!v||v.phase!=='result')return;if(DETAILGID===v.gid){++RT;finalPanel(v);return}const tk=++RT,res=v.res,N=v.N;hud('🃏 카드 공개');P('');closeNote();dropExtras();NOTES={};labelNotes();
 const ids=[...Array.from({length:N},(_,i)=>'p'+i),...Array.from({length:v.F},(_,j)=>'f'+j)];
 ids.forEach((id,k)=>setTimeout(()=>{if(tk!==RT||!C[id])return;const c=C[id];c.setFace(v.final[id]);c.up=true;sfx.flip();const el=$('#lb-'+id);if(el&&id[0]==='p')el.innerHTML=esc(v.names[+id.slice(1)])+(+id.slice(1)===v.me?' (나)':'')+' · '+rcol(v.final[id]);
  if(id[0]==='p'){const i=+id.slice(1);if(i===(res.ex==='none'?-1:+res.ex.slice(1))){c.glow=1;c.gcol=0xff3b4e}else if(res.winners.includes(i)){c.glow=1;c.gcol=0xffd36a}}},200+k*300));
 setTimeout(()=>{if(tk!==RT)return;DETAILGID=v.gid;finalPanel(v)},200+ids.length*300+600)}
function finalPanel(v){const res=v.res,ex=res.ex==='none'?-1:+res.ex.slice(1);hud('🏁 상세 결과');const rb=$('#reopen');if(rb)rb.remove();
 const nm=t=>t==='none'||t==null?'처형 안 함':esc(v.names[+String(t).slice(1)]||'?'),rec=v.rec||[],pct=r=>(r.w+r.l)?Math.round(r.w/(r.w+r.l)*100):0,games=rec.length?rec[0].w+rec[0].l:0;
 P(`<div class=two style="margin:0 0 6px"><button class="btn ghost" style="margin:0" onclick="backToResult()">◀ 투표 결과</button><button class="btn ghost" style="margin:0" onclick="closeDetail()">✕ 닫고 테이블 보기</button></div>
 <h2 style="text-align:center;margin-top:8px">상세 역할 및 게임 정산표</h2><p style="text-align:center" class=sub>${colBanner(res.banner)}</p>
 <h3>처음 배분된 직업 → 최종 직업</h3>${Array.from({length:v.N},(_,i)=>{const a=v.init['p'+i],b=v.final['p'+i],w=res.winners.includes(i),mk=v.mask['p'+i];return`<div class="res ${w?'w':''}"><span><b>${esc(v.names[i])}</b>${i===v.me?' (나)':''} ${i===ex?'💀':''}</span><span>${rcol(a)}${mk?` <em>(겉보기엔 ${rspan(mk)}로 위장됨)</em>`:''}${a===b?'':` → ${rcol(b)}`} ${w?'🏆':''}</span></div>`}).join('')}
 ${Array.from({length:v.F},(_,j)=>{const a=v.init['f'+j],b=v.final['f'+j];const mk=v.mask['f'+j];return`<div class=res><span>바닥 ${j+1}</span><span>${rcol(a)}${mk?` <em>(${rspan(mk)}로 위장)</em>`:''}${a===b?'':` → ${rcol(b)}`}</span></div>`}).join('')}
 ${v.silenced?`<p class=sub style="margin-top:8px">밤사이 검열관의 타깃: <b>${v.silenced[0]==='p'?esc(v.names[+v.silenced.slice(1)]):'바닥 카드 '+(+v.silenced.slice(1)+1)}</b></p>`:''}
 <h3>🗳 누가 누구를 찍었나</h3>${Array.from({length:v.N},(_,i)=>{const t=(v.votes||[])[i],hit=t&&t!=='none'&&+t.slice(1)===ex;return`<div class=res><span><b>${esc(v.names[i])}</b>${i===v.me?' (나)':''}</span><span>→ <b${hit?' style="color:#ff6b7a"':''}>${nm(t)}</b>${hit?' 💀':''}</span></div>`}).join('')}
 ${v.stalkTarget?`<div class=res><span>🕵 스토커가 지목한 사람</span><span><b>${nm(v.stalkTarget)}</b></span></div>`:''}
 <h3>📊 이 방 누적 전적 (${games}판째)</h3>${rec.map((r,i)=>`<div class=res><span><b>${esc(v.names[i])}</b>${i===v.me?' (나)':''}</span><span>${r.w}승 ${r.l}패 · 승률 <b>${pct(r)}%</b></span></div>`).join('')}
 <div class=two><button class="btn ghost" onclick="leave()">나가기</button>${v.isHost?`<button class="btn" onclick="send({t:'restart'})">다시 하기</button>`:'<button class="btn" disabled>방장 대기 중</button>'}</div>`)}
/* 정산표 → 투표 결과로 돌아가기 / 패널 닫고 테이블 카드 보기 */
function backToResult(){const v=V;if(!v||v.phase!=='result')return;++RT;const rb=$('#reopen');if(rb)rb.remove();resultPanel(v,false)}
function closeDetail(){const v=V;if(!v||v.phase!=='result')return;++RT;sfx.tap();P('');hud('🃏 최종 카드');
 if(!$('#reopen'))document.body.insertAdjacentHTML('beforeend',`<button id="reopen" class="btn" onclick="finalPanel(V)">📋 정산표 열기</button>`)}

/* 선택 UI */
let PK=null;
function choose(items,n,title,cb,sub){PK={items,n,sel:[],cb};clearFx();items.forEach(it=>{if(C[it.id]){C[it.id].glow=1;C[it.id].gcol=0xffd36a}});
 P(`<h3 style="margin-top:0">${title}</h3><p class=sub>${esc(sub||'카드를 탭하거나 아래에서 선택하세요.')}</p><div class=chips>${items.map(it=>`<button class=chip data-id="${esc(it.id)}" onclick="tap('${it.id}')"${ROLES[it.id]?` style="color:${TCOL[ROLES[it.id].t]}"`:''}>${esc(it.label)}</button>`).join('')}</div><button class="btn" id=ok disabled onclick="okPick()">확정</button>`)}
function tap(id){if(!PK||!PK.items.some(it=>it.id===id))return;const s=PK.sel,k=s.indexOf(id);if(k>=0)s.splice(k,1);else{if(s.length>=PK.n)s.shift();s.push(id)}sfx.tap();ALL.forEach(c=>c.sel=PK.sel.includes(c.id));document.querySelectorAll('.chip').forEach(b=>b.classList.toggle('on',s.includes(b.dataset.id)));const ok=$('#ok');if(ok)ok.disabled=s.length!==PK.n}
function okPick(){const p=PK;if(!p||p.sel.length!==p.n)return;PK=null;clearFx();p.cb(p.n===1?p.sel[0]:p.sel.slice())}

/* ================= 설정 (화면 왼쪽 위 ⚙️, 이 기기에만 저장) ================= */
const autoPhone=()=>Math.min(innerWidth,innerHeight)<600;
const SET_DEF={ui:'',fz:1,snd:true,vol:100,vib:true,big10:true,warn:true,chatToast:true,askLeave:true};
const SET=Object.assign({},SET_DEF,(()=>{try{return JSON.parse(LS.g('hbm-set')||'{}')}catch(_){return{}}})());
if(SET.ui!=='phone'&&SET.ui!=='tablet')SET.ui=autoPhone()?'phone':'tablet'; // 처음엔 기기 크기로 정함
const isPhone=()=>SET.ui==='phone';
const buzz=p=>{if(SET.vib&&navigator.vibrate)try{navigator.vibrate(p)}catch(_){}};
function applySet(k){document.documentElement.style.setProperty('--fz',SET.fz);MUTE=!SET.snd;window.VOL=SET.vol/100;document.body.classList.toggle('tab',!isPhone());
 if((k==='ui'||k==='fz')&&V&&V.phase==='day'){LASTKEY='';render()}}
function setS(k,v,quiet){SET[k]=v;LS.s('hbm-set',JSON.stringify(SET));applySet(k);if(!quiet){sfx.tap();openSet()}}
function resetSet(){Object.assign(SET,SET_DEF,{ui:autoPhone()?'phone':'tablet'});LS.d('hbm-set');applySet('ui');openSet();toast('설정을 기본값으로 되돌렸어요')}
function openSet(){const b0=$('#setp .mbox'),sc=b0?b0.scrollTop:0;closeSet();
 const sv=v=>typeof v==='string'?`'${v}'`:v,
  seg=(k,o)=>`<div class=seg>${o.map(([v,l])=>`<button class="${SET[k]===v?'on':''}" onclick="setS('${k}',${sv(v)})">${l}</button>`).join('')}</div>`,
  lab=l=>`<div class=slab>${l}</div>`,
  tg=(k,l)=>`<div class="srow" onclick="setS('${k}',${!SET[k]})"><span>${l}</span><i class="tg${SET[k]?' on':''}"></i></div>`;
 document.body.insertAdjacentHTML('beforeend',`<div id="setp" onclick="if(event.target===this)closeSet()"><div class="mbox"><button class="mx" onclick="closeSet()">닫기 ✕</button><h2>⚙️ 설정</h2>
 <h3>화면</h3>${lab('화면 모드')}${seg('ui',[['phone','📱 스마트폰'],['tablet','태블릿']])}
 ${lab('글자 크기')}${seg('fz',[[0.9,'작게'],[1,'보통'],[1.15,'크게'],[1.3,'아주 크게']])}
 <h3>소리 · 알림</h3>${tg('snd','효과음')}${lab(`효과음 크기 <b id=volv>${SET.vol}%</b>`)}<input type=range class=rng min=10 max=100 step=10 value="${SET.vol}" oninput="setS('vol',+this.value,1);$('#volv').textContent=this.value+'%'" onchange="sfx.tap()">
 ${tg('vib','진동')}${tg('big10','10초 남으면 큰 글씨')}${tg('warn','시간 경고 말풍선')}${tg('chatToast','채팅 알림 말풍선')}
 <h3>기타</h3>${tg('askLeave','나가기 전에 확인')}
 <button class="btn ghost" onclick="resetSet()">설정 초기화</button></div></div>`);const b=$('#setp .mbox');if(b)b.scrollTop=sc}
function closeSet(){const e=$('#setp');if(e)e.remove()}
$('#setb').onclick=()=>{if($('#setp'))closeSet();else{sfx.tap();openSet()}};
function leave(){if(SET.askLeave&&!confirm(V&&V.isHost?'방장이 나가면 방이 닫히고 모두의 게임이 끝납니다. 나갈까요?':'방에서 나갈까요?'))return;menu()}
/* 랜덤 구성: 바닥 2~4장, 모든 카드(시민 포함) 최대 1장. 전체 카드 T=플레이어+바닥
   T=5 마피아팀1·중립0~1 / T=6 1·1 / T=7,8 1·중립1~2 / T=9 마피아팀1+나머지 10종(시민 7+중립 3) 중 8장, 나머지는 시민 팀 */
function randDeck(){const pick=a=>a[Math.floor(Math.random()*a.length)],N=V.names.length,F=2+Math.floor(Math.random()*3),T=N+F,d={};ROLE_KEYS.forEach(k=>d[k]=0);
 const CIT=['police','medium','detective','fool','troublemaker','profiler','citizen'],NEU=['madman','stalker','sorcerer'];
 d[pick(['mafia','censor'])]=1;
 if(T>=9)shuffle([...CIT,...NEU]).slice(0,T-1).forEach(k=>d[k]=1);
 else{const nn=T<=5?pick([0,1]):T===6?1:pick([1,2]);shuffle([...NEU]).slice(0,nn).forEach(k=>d[k]=1);shuffle([...CIT]).slice(0,T-1-nn).forEach(k=>d[k]=1)}
 sfx.deal();send({t:'cfg',F,deck:d})}
applySet();

/* ================= 시작 ================= */
function boot(){onResize();CAM.cur={...CAM.tgt};menu();requestAnimationFrame(loop)}
Promise.race([Promise.all([document.fonts.load('48px "Black Han Sans"','한밤중'),document.fonts.load('bold 20px "Noto Sans KR"','한밤중')]),new Promise(r=>setTimeout(r,1200))]).catch(()=>{}).then(boot);
window.__dbg={get HS(){return HS},set HS(x){HS=x},get V(){return V},get G(){return G},send,hostHandle,createRoom,joinRoom,menu,judgeCore,policePair,mediumPair,detChoices,actSpec,resolveAct,startGameH,stepVote,startVote,finishVote,newHost,viewFor,autoDeck,deckOk};
