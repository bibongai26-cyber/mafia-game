import asyncio, sys, json, os
MODE=sys.argv[1] if len(sys.argv)>1 else 'tablet'
from playwright.async_api import async_playwright
URL='http://127.0.0.1:8080/index.html?peerhost=127.0.0.1&peerport=9000'
OUT='/tmp/t/'; import os; os.makedirs(OUT,exist_ok=True)
fails=[]
def ok(c,msg):
    print(('PASS ' if c else 'FAIL ')+msg)
    if not c: fails.append(msg)

async def mk(br,name):
    ctx=await br.new_context(viewport={'width':int(os.environ.get('VW',390)),'height':int(os.environ.get('VH',844))},device_scale_factor=2,is_mobile=True,has_touch=True)
    await ctx.add_init_script("localStorage.setItem('hbm-set',JSON.stringify({ui:'%s',askLeave:false}))"%MODE)
    p=await ctx.new_page()
    p.on('pageerror',lambda e:fails.append(name+' pageerror '+str(e)) or print('ERR',name,e))
    await p.goto(URL);await p.wait_for_timeout(1800)
    await p.fill('#nm',name);return p

async def screen_xy(p,cid):
    return await p.evaluate(f"""(()=>{{const c=C['{cid}'];const v=c.g.position.clone().project(cam);return [(v.x*.5+.5)*innerWidth,(-v.y*.5+.5)*innerHeight]}})()""")

async def main():
    async with async_playwright() as pw:
        br=await pw.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        h=await mk(br,'방장');await h.click('text=방 만들기');await h.wait_for_timeout(1500)
        code=await h.evaluate('V.code');print('code',code)
        cs=[]
        for n in ['둘','셋']:
            c=await mk(br,n)
            if n=='둘':
                g=await c.evaluate("(()=>{const a=$('#cd').getBoundingClientRect(),b=$('.joinrow .btn').getBoundingClientRect();return [a.top,a.height,b.top,b.height,b.width]})()");print('join',g)
                ok(abs(g[0]-g[2])<1 and g[1]<=56 and abs(g[1]-g[3])<1 and g[4]>=130,'메뉴: 방 코드 한 줄 높이 + 넓은 입장 버튼 한 줄')
                ok(not await c.evaluate("document.body.innerText.includes('직업 도감')") and not await c.evaluate("!!$('#manb')"),'메뉴 직업도감·📖 버튼 제거')
                await c.screenshot(path=OUT+MODE+'_menu.png')
            await c.fill('#cd',code);await c.click('text=입장');cs.append(c)
            await h.wait_for_function(f"V.names.length=={len(cs)+1}",timeout=20000)
        ok(await h.evaluate('V.names.length')==3,'3명 접속')
        ok(await h.evaluate('V.cfg.voteSec')==60,'기본 투표 60초')
        ok(await h.evaluate("document.body.innerText.includes('랜덤 구성')") and not await cs[0].evaluate("document.body.innerText.includes('🎲')"),'랜덤 버튼: 방장만')
        await h.evaluate("cfgSet({min:7,voteSec:45,waitSec:15})");await h.wait_for_timeout(300)
        bad=0;Fs=set()
        for k in range(30):
            await h.evaluate("randDeck()");await h.wait_for_timeout(100)
            r=await h.evaluate("(()=>{const c=V.cfg,d=c.deck,N=V.names.length,t=Object.values(d).reduce((a,b)=>a+b,0);return [c.F,t===N+c.F&&Object.values(d).every(x=>x<=1),d.mafia+d.censor,d.madman+d.stalker+d.sorcerer,V.canStart,c.min,c.voteSec,c.waitSec]})()")
            Fs.add(r[0])
            if not(2<=r[0]<=4 and r[1] and r[2]==1 and 0<=r[3]<=2 and r[4] and r[5:]==[7,45,15]): bad+=1;print('rand bad',r)
        ok(bad==0 and Fs=={2,3,4},'랜덤 구성 30회 규칙 통과, 바닥 '+str(sorted(Fs)))
        # 랜덤 구성: 인원 3~5명 × 바닥 2~4장 전체 조합에서 전체 카드 수별 규칙 (cfg 메시지를 가로채 검사)
        rr=await h.evaluate("""(()=>{const o=send,bad=[],seen={};let msg;send=m=>{msg=m};const realV=V,names=V.names;
          for(const N of [3,4,5]){V={...realV,names:[...Array(N).keys()].map(String)};for(let k=0;k<400;k++){randDeck();const d=msg.deck,F=msg.F,T=N+F,tot=Object.values(d).reduce((a,b)=>a+b,0),
            mf=d.mafia+d.censor,ne=d.madman+d.stalker+d.sorcerer,ci=tot-mf-ne,all1=Object.values(d).every(x=>x<=1);
            const lim={5:[0,1],6:[1,1],7:[1,2],8:[1,2]}[T];let ok=tot===T&&all1&&mf===1&&F>=2&&F<=4;
            if(T===9)ok=ok&&ci+ne===8; else ok=ok&&ne>=lim[0]&&ne<=lim[1];
            (seen[T]=seen[T]||new Set()).add(ne);if(!ok)bad.push([N,F,JSON.stringify(d)])}}
          send=o;V=realV;return {bad:bad.slice(0,3),n:bad.length,seen:Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,[...v].sort()]))}})()""")
        print('rand T',rr['seen']);ok(rr['n']==0,'랜덤: 전체 5~9장 진영별 장수 규칙(모두 1장씩) '+str(rr['bad']))
        await h.screenshot(path=OUT+MODE+'_lobby.png')
        await h.evaluate("cfgSet({F:3,min:5,voteSec:60,waitSec:10});send({t:'cfg',deck:autoDeck(6)})");await h.wait_for_timeout(400)
        await h.evaluate("send({t:'start'})");await h.wait_for_timeout(500)
        # 역할 강제: 방장=영매, 둘=경찰, 바닥2=바보(위장 경찰), 셋=바보(위장 탐정)
        await h.evaluate("""(()=>{const g=__dbg.HS.G;g.roles=['medium','police','fool','fool','mafia','citizen'];g.hold={p0:'medium',p1:'police',p2:'fool',f0:'mafia',f1:'fool',f2:'citizen'};g.init={...g.hold};g.mask={p2:'detective',f1:'police'};g.cp=['police','medium','detective','citizen'];__dbg.hostHandle(0,{t:'x'})})()""")
        await h.wait_for_function("V.phase==='night'&&V.stage==='reveal'",timeout=15000);await h.wait_for_timeout(800)
        ok(await h.evaluate("!!REVW && !C['p'+V.me].face && $('#ui').innerText.includes('카드 뒤집기') && !KNOW.mine"),'내 카드: 처음엔 뒷면')
        await h.screenshot(path=OUT+MODE+'_reveal_back.png')
        x,y=await screen_xy(h,'p0');await h.mouse.click(x,y);await h.wait_for_timeout(350)
        ok(await h.evaluate("KNOW.mine==='medium' && C['p'+V.me].face==='medium' && !!$('#flash') && $('#ui').innerText.includes('영매')"),'카드 탭 → 뒤집기 효과 + 직업 표시')
        await h.screenshot(path=OUT+MODE+'_reveal_flip.png');await h.wait_for_timeout(1500);await h.screenshot(path=OUT+MODE+'_reveal_front.png')
        # 영매 밤: 확인 → 바닥2 선택 → 결과
        await h.evaluate("send({t:'ack'})");await h.wait_for_timeout(500)
        await h.evaluate("tap('f1')");await h.wait_for_timeout(200);await h.click('#ok');await h.wait_for_timeout(800)
        pair=await h.evaluate('KNOW.medium.pair');print('medium pair',pair)
        ok('fool' not in pair and 'police' in pair,'영매: 바닥 바보는 위장 직업(경찰)으로 보임')
        await h.wait_for_timeout(1500)
        x,y=await screen_xy(h,'mb');await h.mouse.click(x,y);await h.wait_for_timeout(400)
        z=await h.evaluate("!!document.querySelector('#zoom')");ok(z,'영매 후보 카드(아래) 탭 → 확대')
        await h.screenshot(path=OUT+'zoom.png')
        await h.evaluate('closeZoom()')
        x,y=await screen_xy(h,'ma');await h.mouse.click(x,y);await h.wait_for_timeout(400)
        ok(await h.evaluate("!!document.querySelector('#zoom')"),'영매 후보 카드(위) 탭 → 확대');await h.evaluate('closeZoom()')
        x,y=await screen_xy(h,'ma');await h.touchscreen.tap(x,y);await h.wait_for_timeout(400)
        ok(await h.evaluate("!!document.querySelector('#zoom')"),'영매 후보 카드 터치 → 확대');print('exact touch',await h.evaluate("!!document.querySelector('#zoom')"),x,y,await h.evaluate(f"document.elementFromPoint({x},{y}).id||document.elementFromPoint({x},{y}).className"),await h.evaluate(f"nearCard({x+20},{y+12})"));await h.evaluate('closeZoom()')
        await h.screenshot(path=OUT+'night_medium.png')
        ok(await h.evaluate(f"nearCard({x}+14,{y})==='ma'"),'영매 후보 카드 근처 탭 보정')
        await h.evaluate("send({t:'ack'})")
        # 경찰: 셋(바보) 조사
        c1=cs[0];await c1.evaluate("send({t:'ack'})");await c1.wait_for_timeout(400);await c1.evaluate("tap('p2')");await c1.click('#ok');await c1.wait_for_timeout(600)
        pp=await c1.evaluate('KNOW.police.pair');print('police pair',pp);ok('fool' not in pp and 'detective' in pp,'경찰: 바보 플레이어는 위장 직업(탐정)으로 보임')
        await c1.evaluate("send({t:'ack'})")
        c2=cs[1];r=await c2.evaluate('V.myRole');ok(r=='detective','바보는 위장 직업을 자기 직업으로 봄')
        await c2.evaluate("send({t:'ack'})");await c2.wait_for_timeout(400)
        if await c2.evaluate("V.stage")=='action':
            await c2.evaluate("tap(V.spec.items[0].id)");await c2.click('#ok');await c2.wait_for_timeout(400);await c2.evaluate("send({t:'ack'})")
        try: await h.wait_for_function("V.phase==='day'",timeout=15000)
        except Exception as e: print('night state',await h.evaluate("JSON.stringify(__dbg.HS.G.ns.map(s=>s.stage))"),await c2.evaluate("JSON.stringify([V.stage,V.spec&&V.spec.kind])"))
        ok(await h.evaluate('V.phase')=='day','낮 진입')
        # 낮: 영매 후보 카드 확대
        x,y=await screen_xy(h,'ma');await h.mouse.click(x,y);await h.wait_for_timeout(400)
        ok(await h.evaluate("!!$('#npick') && $('#npick h3').innerText.includes('바닥 2') && document.querySelectorAll('#npick .nref img').length===2"),'낮: 영매 후보 카드 탭 → 바닥 2 추리 창(후보 2장 표시)')
        await h.screenshot(path=OUT+MODE+'_medium_note.png')
        await h.evaluate("$('#npick .nref img').click()");await h.wait_for_timeout(500);ok(await h.evaluate("!!$('#zoom') && !!$('#npick')"),'추리 창의 후보 그림 탭 → 확대');await h.evaluate('closeZoom()')
        await h.evaluate("document.querySelector('#npick .chip').click();saveNote()");await h.wait_for_timeout(200)
        ok(await h.evaluate("!!NOTES.f1 && $('#lb-f1 .nt img')!==null"),'영매 바닥 추리 저장 → 바닥 이름표에 표시')
        # 내 카드 탭 → 블러핑 기록
        x,y=await screen_xy(h,'p0');await h.mouse.click(x,y);await h.wait_for_timeout(400)
        ok(await h.evaluate("!!$('#npick') && $('#npick h3').innerText.includes('블러핑') && $('#npick .nref').innerText.includes('영매')"),'내 카드 탭 → 블러핑 기록 창(진짜 카드 표시)')
        await h.screenshot(path=OUT+MODE+'_bluff_note.png')
        await h.evaluate("[...document.querySelectorAll('#npick .chip')].find(b=>b.dataset.k==='police').click();saveNote()");await h.wait_for_timeout(200)
        ok(await h.evaluate("JSON.stringify(NOTES.p0)==='[\"police\"]' && $('#lb-p0 .nt').innerText.includes('🗣')"),'블러핑 기록 저장 → 내 이름표에 🗣 표시')
        # 검열관 행동 목록에 바닥 카드가 없어야 함 / 태블릿 패널 글씨 줄바꿈
        ok(await h.evaluate("(()=>{const g=__dbg.HS.G;const i=g.roles?0:0;const saved=g.hold;let okAll=true;for(let k=0;k<g.N;k++){const o=g.hold['p'+k];g.hold['p'+k]='censor';const sp=__dbg.actSpec(k);g.hold['p'+k]=o;if(!sp||sp.items.some(x=>x.id[0]==='f')||!sp.items.some(x=>x.id==='none'))okAll=false}return okAll})()"),'검열관: 바닥 카드 선택 불가')
        ok(await h.evaluate("getComputedStyle(document.body).whiteSpace!=='nowrap'"),'본문 글씨 줄바꿈 가능(body.tab 스타일 누출 없음)')
        # 화면 모드 전환해도 낮 남은 시간 유지 (이전 버그: 전환 때마다 처음 값으로 되돌아감)
        await h.wait_for_timeout(3000)
        d0=await h.evaluate("DAYEND-Date.now()");other='tablet' if MODE=='phone' else 'phone'
        await h.evaluate(f"setS('ui','{other}',1)");await h.wait_for_timeout(400)
        d1=await h.evaluate("DAYEND-Date.now()")
        await h.evaluate(f"setS('ui','{MODE}',1)");await h.wait_for_timeout(400)
        d2=await h.evaluate("DAYEND-Date.now()")
        ok(d1<=d0-300 and d2<=d0-600 and d0-d2<3000,f'화면 모드 전환 후에도 낮 시간 유지 (남은 {d0/1000:.1f}→{d1/1000:.1f}→{d2/1000:.1f}초)')
        if MODE=='phone':
            ok(await h.evaluate("!!$('#lp.dayp.fold') && !$('#rp')"),'폰: 아래 패널, 기본 접힘')
            ok(await h.evaluate("$('#lp .tmv').textContent.includes(':') && $('#dtop').textContent.includes('구성 카드') && !$('#dtop').textContent.includes('발언 순서') && $('#dorder').textContent.includes('발언 순서')"),'폰 접힘: 타이머+구성 카드 (발언 순서는 진행 탭)')
            fl=await h.evaluate("(()=>{const f=[...Array(G.F).keys()].map(j=>C['f'+j].home.p);let m=99;for(let a=0;a<f.length;a++)for(let b=a+1;b<f.length;b++)m=Math.min(m,Math.max(Math.abs(f[a].x-f[b].x),Math.abs(f[a].z-f[b].z)));return m})()")
            ok(fl>=1.05,f'폰: 바닥 카드 간격 {fl:.2f}')
            ok(await h.evaluate("getComputedStyle($('#lp .lfull')).display")=='none','폰 접힘: 탭 숨김')
            await h.screenshot(path=OUT+'phone_day_fold.png')
            await h.click('#lp .dtop');await h.wait_for_timeout(300);ok(not await h.evaluate("LFOLD"),'폰: 위쪽 탭하면 펼침')
            ok(await h.evaluate("$('#extbtn').disabled"),'남은 5분: 연장 버튼 비활성')
            await h.screenshot(path=OUT+'phone_day_tab0.png')
            await h.click('.tab[data-t="1"]');await h.wait_for_timeout(300)
            ok(await h.evaluate("document.querySelectorAll('#lp .tb:last-child .mr').length===12 && $('#lp .tb:last-child').innerText.includes('진영 및 승리 조건')"),'능력 탭 = 직업 매뉴얼(12종)')
            await h.screenshot(path=OUT+'phone_day_tab1.png')
            await h.evaluate("document.querySelector('#lp .tb:last-child .mr img').click()");await h.wait_for_timeout(300);ok(await h.evaluate("!!$('#zoom')"),'매뉴얼 그림 탭 → 확대');await h.evaluate('closeZoom()')
            await h.click('.tab[data-t="0"]')
            await c1.evaluate("send({t:'chat',text:'안녕'})");await h.wait_for_timeout(600)
            ok(await h.evaluate("[...document.querySelectorAll('.unr')].every(e=>e.textContent==='1')"),'안 읽은 채팅 배지(탭·접기 버튼)')
            await h.click('.tab[data-t="2"]');await h.wait_for_timeout(400)
            ok(await h.evaluate("UNREAD===0&&[...document.querySelectorAll('.unr')].every(e=>e.textContent==='')"),'채팅 탭 열면 배지 초기화')
            await h.fill('#cin','반가워');await h.click('.cinrow .btn');await h.wait_for_timeout(500)
            ok('반가워' in await c1.evaluate("V.chat.map(m=>m.t).join()"),'채팅 전송')
            await h.screenshot(path=OUT+'phone_day_chat.png')
            await h.click('.tab[data-t="0"]')
            for k in range(32): await c1.evaluate(f"send({{t:'chat',text:'m{k}'}})")
            await h.wait_for_timeout(800);ok(int(await h.evaluate("UNREAD"))>=30,'채팅 30개 상한 이후에도 감지')
            await h.click('#lp .dtop .hb');await h.wait_for_timeout(200)
        else:
            # 낮 UI
            ok(await h.evaluate("!!$('#lp.fold') && !!$('#rp.fold')"),'기본: 양쪽 접힘')
            await h.screenshot(path=OUT+'day_fold.png')
            rpx=await h.evaluate("$('#rp').getBoundingClientRect().left");ok(rpx>=389,'오른쪽 접힘 시 화면 밖(손잡이만)')
            ok(await h.evaluate("getComputedStyle($('.rh')).display")!='none','오른쪽 손잡이 보임')
            ok(await h.evaluate("$('.lmini .tmv').textContent.includes(':') && $('#mdeck').textContent.includes('영매')"),'왼쪽 접힘: 타이머+구성 카드')
            ok(await h.evaluate("!document.body.innerText.includes('💡')"),'팁 제거')
            # 연장: 5분 → 비활성
            ok(await h.evaluate("$('#extbtn').disabled"),'남은 5분: 연장 버튼 비활성')
            await h.click('.lmini');await h.wait_for_timeout(400)
            await h.screenshot(path=OUT+'day_left_tab0.png')
            await h.click('.tab[data-t="1"]');await h.wait_for_timeout(300)
            ok(await h.evaluate("document.querySelectorAll('#lp .tb:last-child .mr').length===12"),'능력 탭 = 직업 매뉴얼(12종)')
            await h.screenshot(path=OUT+'day_left_tab1.png')
            await h.click('.tab[data-t="0"]')
            # 채팅: 오른쪽 접힘 상태에서 새 메시지 → 배지
            await c1.evaluate("send({t:'chat',text:'안녕'})");await h.wait_for_timeout(600)
            ok(await h.evaluate("[...document.querySelectorAll('.unr')].every(e=>e.textContent==='1')"),'안 읽은 채팅 배지')
            await h.click('.rh');await h.wait_for_timeout(500)
            ok(await h.evaluate("UNREAD===0"),'열면 배지 초기화')
            await h.screenshot(path=OUT+'day_both.png')
            await h.fill('#cin','반가워');await h.click('.cinrow .btn');await h.wait_for_timeout(500)
            ok('반가워' in await c1.evaluate("V.chat.map(m=>m.t).join()"),'채팅 전송')
            # 31개 이상 채팅에도 새 메시지 감지
            await h.click('.rhead .hb');await h.wait_for_timeout(300)
            for k in range(32): await c1.evaluate(f"send({{t:'chat',text:'m{k}'}})")
            await h.wait_for_timeout(800);ok(int(await h.evaluate("UNREAD"))>=30,'채팅 30개 상한 이후에도 감지')
        # ---- 1:1 비밀 채팅 ----
        await c1.evaluate("send({t:'dm',to:2,text:'비밀이야'})");await c1.evaluate("send({t:'dm',to:1,text:'나에게'})");await c1.evaluate("send({t:'dm',to:2,text:'   '})");await c1.evaluate("send({t:'dm',to:9,text:'없는사람'})");await h.wait_for_timeout(700)
        r=await c1.evaluate("JSON.stringify(V.dm.map(m=>m.t))");ok(r=='["비밀이야"]','비밀 채팅: 자신·빈 메시지·없는 사람에게는 서버가 거부 '+r)
        ok('비밀이야' in await c2.evaluate("V.dm.map(m=>m.t).join()"),'비밀 채팅: 상대에게 전달')
        ok(await h.evaluate("V.dm.length===0 && !JSON.stringify(V).includes('비밀이야')"),'비밀 채팅: 제3자(방장) 화면 데이터에 없음')
        ok(await c2.evaluate("(DMUN[1]||0)===1 && !!document.querySelector('.cb')"),'비밀 채팅: 상대 쪽 🤫 안 읽음 배지')
        ok(await h.evaluate("!document.querySelector('.dmb .cb') && Object.keys(DMUN).every(k=>!DMUN[k])"),'비밀 채팅: 제3자에게 알림·배지 없음')
        await c2.evaluate("DAYPH?(foldL(false),setTab(2)):foldR(false)");await c2.wait_for_timeout(300);await c2.evaluate("setCh(1)");await c2.wait_for_timeout(300)
        ok(await c2.evaluate("$('#chatlog').innerText.includes('비밀이야') && $('#cin').placeholder.includes('비밀') && !DMUN[1]"),'비밀 채팅: 채널 전환 → 대화 표시·배지 초기화')
        await c2.screenshot(path=OUT+MODE+'_dm.png')
        await c2.fill('#cin','알겠어');await c2.click('.cinrow .btn');await c2.wait_for_timeout(600)
        ok('알겠어' in await c1.evaluate("V.dm.map(m=>m.t).join()") and await h.evaluate("V.dm.length===0") and not ('알겠어' in await c2.evaluate("V.chat.map(m=>m.t).join()")),'비밀 채팅: 답장은 둘에게만, 전체 채팅엔 안 올라감')
        await c2.evaluate("setCh('all')")
        # 연장 요청: 강제 거부(서버)
        await c1.evaluate("send({t:'extreq'})");await h.wait_for_timeout(400);ok(await h.evaluate("V.ext")is None,'3분 전 연장 요청은 서버가 거부')
        await h.evaluate("__dbg.HS.G.endAt=Date.now()+170000;__dbg.hostHandle(0,{t:'x'})");await h.wait_for_timeout(600)
        ok(not await c1.evaluate("$('#extbtn').disabled"),'남은 3분 이하: 연장 버튼 활성')
        await c1.click('#lp .dtop' if MODE=='phone' else '.lmini');await c1.wait_for_timeout(400);await c1.click('#extbtn');await h.wait_for_timeout(600)
        ok(await h.evaluate("!!V.ext && !$('#lp').classList.contains('fold')"),'연장 투표 시 왼쪽 자동 펼침')
        await h.evaluate("send({t:'extvote',yes:false})");await c2.evaluate("send({t:'extvote',yes:true})");await h.wait_for_timeout(800)
        ok(await c1.evaluate("$('#extbtn').disabled && $('#extbtn').textContent.includes('초 뒤')"),'연장 실패 → 1분 쿨타임 표시: '+await c1.evaluate("$('#extbtn').textContent"))
        await c2.evaluate("send({t:'extreq'})");await h.wait_for_timeout(400);ok(await h.evaluate("V.ext")is None,'쿨타임 중 요청 거부')
        await h.evaluate("__dbg.HS.G.extCool=Date.now();__dbg.hostHandle(0,{t:'x'})");await h.wait_for_timeout(500)
        await c2.evaluate("send({t:'extreq'})");await h.wait_for_timeout(300)
        for p in [h,c1]: await p.evaluate("send({t:'extvote',yes:true})")
        await h.wait_for_timeout(700);rem=await h.evaluate("__dbg.HS.G.endAt-Date.now()");print('rem',rem,await h.evaluate("JSON.stringify([__dbg.HS.G.ext,__dbg.HS.G.extMsg])"));ok(rem>230000 and '만장일치' in await h.evaluate('V.extMsg.text'),'만장일치 연장 성공 (+2분)')
        # 설정
        await h.click('#setb');await h.wait_for_timeout(300);ok(await h.evaluate("!!$('#setp') && document.querySelectorAll('#setp .srow').length===6 && document.querySelectorAll('#setp .seg').length===2 && !$('#setp .sub') && !$('#setp small') && !$('#snd')"),'설정 창(세부 항목)')
        await h.screenshot(path=OUT+MODE+'_settings.png')
        f0=await h.evaluate("parseFloat(getComputedStyle($('#dtop')).fontSize)");await h.evaluate("document.querySelectorAll('#setp .seg')[1].querySelectorAll('button')[3].click()");await h.wait_for_timeout(300)
        f1=await h.evaluate("parseFloat(getComputedStyle($('#dtop')).fontSize)");ok(f1>f0*1.2,f'글자 크기 설정 적용 {f0}->{f1}');await h.evaluate("document.querySelectorAll('#setp .seg')[1].querySelectorAll('button')[1].click()")
        other='tablet' if MODE=='phone' else 'phone'
        await h.evaluate("document.querySelectorAll('#setp .seg')[0].querySelectorAll('button')[%d].click()"%(1 if other=='tablet' else 0));await h.wait_for_timeout(500)
        ok(await h.evaluate("!!$('#rp')")==(other=='tablet'),'화면 모드 전환 즉시 적용')
        await h.evaluate("document.querySelectorAll('#setp .seg')[0].querySelectorAll('button')[%d].click()"%(1 if MODE=='tablet' else 0));await h.wait_for_timeout(300)
        await h.evaluate("[...document.querySelectorAll('#setp .srow')].find(e=>e.innerText.trim()==='효과음').click()");ok(await h.evaluate("MUTE"),'효과음 스위치 끄기');await h.evaluate("[...document.querySelectorAll('#setp .srow')].find(e=>e.innerText.trim()==='효과음').click()");ok(await h.evaluate("!MUTE"),'효과음 스위치 켜기')
        await h.evaluate('closeSet()')
        # 주술사 예언 준비: 둘을 주술사로
        await h.evaluate("__dbg.HS.G.hold.p1='sorcerer';__dbg.HS.G.deckRoles.push('sorcerer','fool')")
        # 10초 오버레이 (낮)
        await h.evaluate("__dbg.HS.G.endAt=Date.now()+10500;__dbg.hostHandle(0,{t:'x'})");await h.wait_for_timeout(700)
        print('b10',await h.evaluate("[!!$('#big10'),B10D,DAYTOTAL,Math.ceil((DAYEND-Date.now())/1000),V.phase]"),await c1.evaluate("[!!$('#big10'),B10D,DAYTOTAL,Math.ceil((DAYEND-Date.now())/1000)]"))
        ok(await h.evaluate("!!$('#big10')") and await c1.evaluate("!!$('#big10')"),'낮 10초 큰 글씨');await h.screenshot(path=OUT+'day_10s.png')
        await h.wait_for_timeout(2500);ok(not await h.evaluate("!!$('#big10')"),'10초 글씨 자동 사라짐')
        await h.wait_for_timeout(8500)
        ok(await h.evaluate("V.phase")=='vote','투표 진입')
        # 투표 10초
        await h.evaluate("__dbg.HS.G.vote.vs.forEach(s=>s.deadline=Date.now()+10600);__dbg.hostHandle(0,{t:'x'})");await c2.wait_for_timeout(800)
        print('b10',await h.evaluate("[!!$('#big10'),V.phase,V.vstage,V.tmode,Math.round(V.tleft)]"),await c2.evaluate("[!!$('#big10'),V.phase,V.vstage,V.tmode,Math.round(V.tleft),SET.big10]"));ok(await h.evaluate("!!$('#big10')") and await c2.evaluate("!!$('#big10')"),'투표 10초 큰 글씨');await c2.screenshot(path=OUT+'vote_10s.png')
        for p in [h]+cs: await p.evaluate("send({t:'vote',id:'none'})")
        await c1.wait_for_timeout(600);await c1.evaluate("XSTEP='form';LASTKEY='';render()");await c1.wait_for_timeout(200)
        ok(await c1.evaluate("document.querySelectorAll('.pr').length===2 && !$('#pr1') && $('#ui').innerText.includes('자신 제외')"),'주술사 예언: 나 자신 제외')
        await c1.screenshot(path=OUT+MODE+'_prophecy.png')
        await c1.evaluate("$('#pr0').value='medium';$('#pr2').value='fool';submitProphecy()");await h.wait_for_timeout(500)
        ok(await h.evaluate("__dbg.HS.G.sorcWin.includes(1)"),'주술사: 나머지 모두 맞히면 승리 판정')
        for p in [h]+cs:
            if await p.evaluate("V.vstage==='vote'&&!V.done&&V.special"): await p.evaluate("send({t:'extra',x:'skip'})")
        await h.wait_for_function("V.phase==='result'",timeout=40000);ok(True,'결과 화면 도달')
        await c1.wait_for_function("V.phase==='result'",timeout=10000);await c1.wait_for_timeout(400)
        ok(await c1.evaluate("!!$('#fw') && !$('.banner').classList.contains('lose') && !$('.banner span').innerText.includes('승리')"),'이긴 사람(주술사): 폭죽 + 노란 테두리 + 승리 반복 없음')
        await c1.screenshot(path=OUT+MODE+'_result_win.png')
        ok(await h.evaluate("!$('#fw') && $('.banner').classList.contains('lose')"),'진 사람: 붉은 테두리, 폭죽 없음')
        await h.screenshot(path=OUT+MODE+'_result_lose.png')
        await h.evaluate("renderResult({...V,gid:9999,res:{...V.res,banner:'시민 팀 패배 (마피아 없음)',winners:[],sorcWin:false}})");await h.wait_for_timeout(300)
        ok(await h.evaluate("$('.banner').innerText.trim()==='시민 팀 패배' && $('.banner').classList.contains('lose')"),'마피아 바닥: 시민 팀 패배만 + 붉은 테두리')
        await h.screenshot(path=OUT+MODE+'_result_civloss.png');await h.evaluate("LASTKEY='';render()")
        await h.click('text=상세 직업 확인');await h.wait_for_timeout(5000);await h.screenshot(path=OUT+'final.png')
        ok('위장' in await h.evaluate("document.querySelector('#ui').innerText"),'정산표 표시')
        ui=await h.evaluate("$('#ui').innerText")
        ok('누가 누구를 찍었나' in ui and '처형 안 함' in ui,'정산표: 누가 누구를 찍었나')
        ok('누적 전적' in ui and '0승 1패' in ui and '승률 0%' in ui,'정산표: 누적 전적(방장 0승 1패)')
        await c1.click('text=상세 직업 확인');await c1.wait_for_timeout(3500)
        ok('1승 0패' in await c1.evaluate("$('#ui').innerText") and '승률 100%' in await c1.evaluate("$('#ui').innerText"),'정산표: 승자 1승 0패 100%')
        await h.evaluate("$('#ui').scrollTop=0");await h.screenshot(path=OUT+MODE+'_final2.png')
        await h.click('text=닫고 테이블 보기');await h.wait_for_timeout(300)
        ok(await h.evaluate("$('#ui').innerText.trim()==='' && !!$('#reopen')"),'정산표: 닫기 → 패널 사라지고 테이블 카드 화면 + 열기 버튼')
        await h.screenshot(path=OUT+MODE+'_final_closed.png')
        await h.click('#reopen');await h.wait_for_timeout(300)
        ok(await h.evaluate("$('#ui').innerText.includes('상세 역할 및 게임 정산표') && !$('#reopen')"),'정산표 다시 열기')
        await h.click('text=투표 결과');await h.wait_for_timeout(300)
        ok(await h.evaluate("$('#ui').innerText.includes('최종 투표 결과') && !$('#fw')"),'정산표 → 최종 투표 결과로 돌아가기(폭죽 없음)')
        await h.click('text=상세 직업 확인');await h.wait_for_timeout(500)
        ok(await h.evaluate("$('#ui').innerText.includes('상세 역할 및 게임 정산표')"),'다시 상세로 (카드 애니메이션 없이 바로)')
        # ---- 말썽쟁이 · 프로파일러 (서버 판정) ----
        r=await h.evaluate("""(()=>{const D=__dbg,HS=D.HS,g=HS.G,o={...g.hold},om={...g.mask},oR=g.roles,out={};
          const T=(hold,mask)=>{g.hold=hold;g.mask=mask||{};return D.actSpec(1)};
          out.floor=T({p0:'medium',p1:'troublemaker',p2:'citizen',f0:'mafia',f1:'fool',f2:'madman'}).fool;
          out.player=T({p0:'fool',p1:'troublemaker',p2:'citizen',f0:'mafia',f1:'police',f2:'madman'}).fool;
          out.none=T({p0:'medium',p1:'troublemaker',p2:'citizen',f0:'mafia',f1:'police',f2:'madman'}).fool;
          // 바보 말썽쟁이: 실제 위치(자신=플레이어)의 반대 = 바닥. 바보가 항상 자기 자신이므로 같은 결과
          const fs=T({p0:'medium',p1:'fool',p2:'citizen',f0:'mafia',f1:'troublemaker',f2:'madman'},{p1:'troublemaker'});out.foolKind=fs.kind;out.foolInfo=fs.fool;const fh=new Set();for(let k=0;k<200;k++){delete g.tmHint;fh.add(D.actSpec(1).fool)}out.foolHints=[...fh].sort();delete g.tmHint;const st=new Set();for(let k=0;k<50;k++)st.add(D.actSpec(1).fool);out.foolStable=st.size;delete g.tmHint;
          g.swap=null;D.resolveAct(1,fs,['p0','f']);out.foolSwap=g.swap;
          // 진짜 말썽쟁이: 종류만 고르고 상대는 무작위 (바닥 / 다른 플레이어)
          const sp=T({p0:'medium',p1:'troublemaker',p2:'citizen',f0:'mafia',f1:'fool',f2:'madman'});const fl=new Set(),pl=new Set();let selfHit=0;
          for(let k=0;k<300;k++){g.swap=null;D.resolveAct(1,sp,['p2','f']);fl.add(g.swap[1]);g.swap=null;D.resolveAct(1,sp,['p2','p']);pl.add(g.swap[1]);if(g.swap[1]==='p2')selfHit++}
          out.fl=[...fl].sort();out.pl=[...pl].sort();out.selfHit=selfHit;
          g.swap=null;const rr=D.resolveAct(1,sp,['p2','f']);out.res=Object.keys(rr).sort().join();g.swap=null;D.resolveAct(1,sp,['none']);out.noSwap=g.swap;
          // 프로파일러: 중립 수
          const prof=(hold,roles,mask)=>{g.hold=hold;g.roles=roles;g.mask=mask||{};const sp=D.actSpec(1),a=new Set();for(let k=0;k<300;k++)a.add(D.resolveAct(1,sp,[]).n);return [sp.kind,[...a].sort()]};
          out.p1=prof({p0:'madman',p1:'profiler',p2:'stalker',f0:'mafia',f1:'sorcerer',f2:'citizen'},['madman','profiler','stalker','mafia','sorcerer','citizen']);
          // 구성 중립 1개 + 플레이어 중 중립 1명, 프로파일러=바보 → 0명
          out.fool1=prof({p0:'madman',p1:'fool',p2:'citizen',f0:'mafia',f1:'police',f2:'medium'},['madman','fool','citizen','mafia','police','medium'],{p1:'profiler'});
          // 구성 중립 2개 + 플레이어 중 중립 1명 → 0 또는 2
          out.fool2=prof({p0:'madman',p1:'fool',p2:'citizen',f0:'stalker',f1:'police',f2:'medium'},['madman','fool','citizen','stalker','police','medium'],{p1:'profiler'});
          g.hold=o;g.mask=om;g.roles=oR;return out})()""")
        print('tm/prof',r)
        ok(r['floor']=='f' and r['player']=='p' and r['none'] is None,'말썽쟁이: 바보 위치(바닥/플레이어/없음)')
        ok(r['foolKind']=='tm' and r['foolHints']==['f','p'] and r['foolStable']==1 and r['foolSwap'] is None,'바보(위장 말썽쟁이): 바보 위치 무작위(바닥/플레이어), 한 판 동안 고정 + 교환 없음')
        ok(r['fl']==['f0','f1','f2'] and r['pl']==['p0','p1'] and r['selfHit']==0,'말썽쟁이: 바닥/다른 플레이어 중 무작위 상대 (자기 자신 제외)')
        ok(r['res']=='a,fool,k,kind' and r['noSwap'] is None,'말썽쟁이: 결과에 상대 카드 정보 없음 / 안 바꾸기')
        ok(r['p1']==['prof',[2]],'프로파일러: 플레이어 중 중립 2명')
        ok(r['fool1']==['prof',[0]],'바보 프로파일러: 구성 중립1·실제1 → 0명만 표시 '+str(r['fool1']))
        ok(r['fool2']==['prof',[0,2]],'바보 프로파일러: 구성 중립2·실제1 → 0 또는 2명 '+str(r['fool2']))
        ok(await h.evaluate("['troublemaker','profiler'].every(k=>CPOOL.includes(k)) && TEAM_CIT.has('profiler')"),'바보 위장 후보에 말썽쟁이·프로파일러 포함')
        # 서버 검증: 잘못된 교환 요청 거부
        r=await h.evaluate("""(()=>{const D=__dbg,HS=D.HS,g=HS.G,res=[];HS.phase='night';g.hold={p0:'medium',p1:'troublemaker',p2:'citizen',f0:'mafia',f1:'fool',f2:'madman'};g.mask={};g.swap=null;
          for(const ids of [['f0','p'],['p0'],['p0','zz'],['p0','p0'],['p0','p']]){g.swap=null;g.ns[1].stage='action';D.hostHandle(1,{t:'pick',ids});res.push(g.ns[1].stage)}
          const sw=g.swap;HS.phase='result';return [res,sw&&sw[0]]})()""")
        print('tm validate',r);ok(r[0]==['action']*4+['result'] and r[1]=='p0','말썽쟁이: 잘못된 교환 요청 거부, 올바른 요청 수락')
        # 말썽쟁이 화면 흐름 (send 가로채기) + 내 밤 정보 칩
        r=await c1.evaluate("""(async()=>{const o=send;let msg=null;send=m=>{msg=m};const w=ms=>new Promise(r=>setTimeout(r,ms)),out=[];
          const SP={kind:'tm',title:'🃏 말썽쟁이',fool:'p',players:[{id:'p0',label:'방장'},{id:'p1',label:'둘 (나)'},{id:'p2',label:'셋'}],items:[]};
          TMS={sp:SP,a:null};tmStep(0);await w(50);out.push($('#ui').innerText.includes('플레이어 중 한 명이'));tap('p2');okPick();await w(50);
          out.push($('#ui').innerText.includes('바닥 카드 중 무작위')&&$('#ui').innerText.includes('다른 플레이어 중 무작위')&&$('#ui').innerText.includes('바꾸지 않기'));
          [...document.querySelectorAll('#ui .btn')].find(b=>b.innerText.includes('바닥 카드 중')).click();out.push(JSON.stringify(msg.ids));
          TMS={sp:SP,a:null};tmStep(0);tap('p0');okPick();[...document.querySelectorAll('#ui .btn')].find(b=>b.innerText.includes('다른 플레이어 중')).click();out.push(JSON.stringify(msg.ids));
          TMS={sp:SP,a:null};tmStep(0);tap('p0');okPick();[...document.querySelectorAll('#ui .btn')].find(b=>b.innerText.includes('뒤로')||b.innerText.includes('다른 플레이어 고르기')).click();await w(50);[...document.querySelectorAll('#ui .btn')].find(b=>b.innerText.includes('바꾸지 않음')).click();out.push(JSON.stringify(msg.ids));
          send=o;return out})()""")
        print('tm ui',r);ok(r[:2]==[True,True] and r[2]=='["p2","f"]' and r[3]=='["p0","p"]' and r[4]=='["none"]','말썽쟁이 화면: 바보 위치 → 플레이어 → 바닥/다른 플레이어(무작위)/안 바꿈')
        r=await h.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),out=[],kn=KNOW,ov=V;V={...ov,phase:"day"};
          KNOW={tm:{fool:'f',a:null,kind:null},prof:2};memoChip();await w(100);out.push($('#mymemo')?$('#mymemo').innerText:'');
          KNOW={tm:{fool:'p',a:'셋',kind:'f'}};memoChip();await w(100);out.push($('#mymemo').innerText);
          KNOW={};memoChip();await w(100);out.push(!$('#mymemo'));KNOW={tm:{fool:'f'},prof:1};memoChip();await w(50);out.push(1);return out})()""")
        print('memo',r);ok('바닥' in r[0] and '2명' in r[0] and '플레이어 중' in r[1] and r[2],'내 밤 정보 칩: 바보 위치·중립 수 상시 표시')
        await h.screenshot(path=OUT+MODE+'_memo_chip.png');await h.evaluate("V=null;$('#mymemo')&&$('#mymemo').remove()")
        r=await h.evaluate("""(()=>{const D=__dbg,HS=D.HS,g=HS.G;g.vote={vs:[{vote:'p1'},{vote:'p1'},{vote:'none'}]};g.hold={p0:'mafia',p1:'citizen',p2:'police',f0:'medium',f1:'fool',f2:'madman'};g.stalkTarget=null;g.sorcWin=[];D.finishVote();
          const v=D.viewFor(0);return {rec:v.rec,votes:v.votes,w:g.result.winners}})()""")
        print('rec',r);ok(r['votes']==['p1','p1','none'] and r['rec'][0]['w']+r['rec'][0]['l']==2 and sum(x['w'] for x in r['rec'])>=2,'누적 전적: 2판째 합산 + 투표 내역 기록 '+str(r['rec']))
        await h.evaluate("HS=__dbg.HS;send({t:'restart'})");await h.wait_for_timeout(500)
        ok(await h.evaluate("__dbg.HS.phase==='lobby' && __dbg.HS.players.every(p=>p.rec&&p.rec.w+p.rec.l===2)"),'계속하기(다시 하기) 후에도 전적 유지')
        await br.close()
    print('FAILS',len(fails),fails)
asyncio.run(main())
