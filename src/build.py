# 온라인 버전 조립: three.js + PeerJS를 내장한 단일 html 생성
import sys,os
# 사용법: python3 build.py [출력파일]  (기본: 저장소 루트의 index.html)
base=os.path.dirname(os.path.abspath(__file__))+'/'
out=sys.argv[1] if len(sys.argv)>1 else base+'../index.html'
old=open(base+'base.html',encoding='utf-8').read()
i=old.index('/* ================= 게임 설정 ================= */')
head=old[:i]
# 설정의 글자 크기(--fz)가 모든 글씨에 적용되도록 px 글꼴 크기를 calc로 변환 (캔버스 카드 그림은 해당 없음)
import re
def fz(t):
    t=re.sub(r'font-size:(\d+(?:\.\d+)?)px',r'font-size:calc(\1px*var(--fz,1))',t)
    return re.sub(r'font:(\d{3}) (\d+(?:\.\d+)?)px',r'font:\1 calc(\2px*var(--fz,1))',t)
head=fz(head)
three=open(base+'lib/three.min.js',encoding='utf-8').read()
peerjs=open(base+'lib/peerjs.min.js',encoding='utf-8').read()
tag='<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
head=head.replace(tag,'<script>'+three+'</script>\n<script>'+peerjs+'</script>')
head=head.replace("const a=2*Math.PI*i/G.N;","const a=2*Math.PI*((i-G.me+G.N)%G.N)/G.N;")
css=""".in{padding:12px;border-radius:12px;border:1px solid rgba(232,196,106,.35);background:rgba(255,255,255,.07);color:#fff;font:500 17px 'Noto Sans KR',sans-serif;width:100%;user-select:text;-webkit-user-select:text}
.vt{text-align:center;font-weight:700;color:var(--gold);margin:0 0 6px}
.codebox{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;border-radius:14px;background:rgba(232,196,106,.14);border:1px solid var(--gold);margin:6px 0}
.codebox b{font:400 35px 'Black Han Sans',sans-serif;letter-spacing:6px;color:#fff3cf}
.note{padding:8px 10px;margin:6px 0;border-radius:10px;background:rgba(255,80,100,.12);border:1px solid rgba(255,107,129,.5);font-size:14px;line-height:1.55}
#chatlog{max-height:110px;overflow-y:auto;padding:6px 8px;border-radius:10px;background:rgba(0,0,0,.28);font-size:14px;touch-action:pan-y}
#reopen{position:fixed;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);width:auto;margin:0;padding:12px 22px;z-index:6}
.chrow{display:flex;gap:6px;overflow-x:auto;margin:0 0 6px;padding-bottom:2px;touch-action:pan-x}.chb{flex:none;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.07);color:#fff;border-radius:99px;padding:5px 11px;font-size:13px;font-weight:700}.chb.on{background:var(--gold);color:#241a05;border-color:var(--gold)}.chb.dmb.on{background:#b9a2ff;border-color:#b9a2ff}.cb{display:inline-block;min-width:16px;margin-left:4px;padding:0 4px;border-radius:99px;background:#ff3b4e;color:#fff;font-size:11px;line-height:16px;text-align:center}.cm.dm b{color:#c8b6ff}
.cm{margin:2px 0;word-break:break-all}.cm b{color:var(--gold);margin-right:4px}
.banner{text-align:center;margin:10px 0 4px;padding:12px 8px;border-radius:14px;border:1px solid var(--gold);background:linear-gradient(180deg,rgba(232,196,106,.22),rgba(232,196,106,.06));font:400 17px 'Black Han Sans',sans-serif;letter-spacing:1px}
.banner>span{display:block;margin-top:6px;font-size:23px}.banner>span span{display:inline}
.banner.lose>span{margin-top:0}
.stp button:disabled{opacity:.3}
.res em{display:inline}
#npick{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;background:#121829;border:1px solid var(--gold);border-radius:16px;padding:14px;width:min(92vw,360px);max-height:80vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.6)}
#npick .nref{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:14px;margin:0 0 8px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.06)}#npick .nref img{width:30px;height:45px;border-radius:4px;cursor:pointer}
#mymemo{position:fixed;top:calc(max(10px,env(safe-area-inset-top)) + 42px);left:0;right:0;display:flex;justify-content:center;gap:6px;flex-wrap:wrap;pointer-events:none;z-index:5}#mymemo span{background:rgba(232,196,106,.18);border:1px solid rgba(232,196,106,.55);padding:3px 11px;border-radius:99px;font-size:13px;backdrop-filter:blur(3px)}
.mynote{padding:8px 10px;margin:6px 0;border-radius:10px;background:rgba(232,196,106,.1);border:1px solid rgba(232,196,106,.45);font-size:14px;line-height:1.55}
#npick .chip img{width:20px;height:30px;vertical-align:middle;margin-right:4px;border-radius:3px}
.lb .nt{display:block;text-align:center;margin-top:2px}.lb .nt img{width:16px;height:24px;margin:0 1px;border-radius:2px;vertical-align:middle}
#extbox{margin:6px 0}
.dtop{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 10px;align-items:center}
.dtxt{flex:1 1 150px;min-width:0;font-size:14px;line-height:1.5}.dtxt p{margin:2px 0 6px}
.side{position:fixed;top:calc(max(10px,env(safe-area-inset-top)) + 46px);z-index:20;pointer-events:auto;transition:transform .28s ease}
.side .sb{background:var(--glass);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(232,196,106,.38);overflow-y:auto;overflow-x:hidden;touch-action:pan-y;padding:12px;overscroll-behavior:contain}
.lp{left:0;width:min(360px,calc(50vw - 6px))}.lp.fold{width:auto}
.lp .sb{border-left:0;border-radius:0 18px 18px 0;max-height:calc(100vh - 70px);max-height:calc(100dvh - 70px - env(safe-area-inset-top) - env(safe-area-inset-bottom))}
.lp.fold .sb{padding:10px 8px}
.lp.fold .lfull,.lp:not(.fold) .lmini{display:none}
.lmini{display:flex;flex-direction:column;align-items:center;gap:6px;width:100px;cursor:pointer}
.mdeck{font-size:14px;line-height:1.45;text-align:center;word-break:keep-all}
.hb{flex:none;padding:6px 10px;border-radius:99px;border:1px solid rgba(232,196,106,.5);background:rgba(5,8,20,.85);color:var(--gold);font:600 13px 'Noto Sans KR',sans-serif;white-space:nowrap}
.lhead{display:flex;align-items:center;gap:6px;margin-bottom:10px}
.tabs{display:flex;gap:4px;flex:1;min-width:0}
button.tab{flex:1;min-width:0;padding:7px 2px;border-radius:10px;border:1px solid rgba(232,196,106,.35);background:rgba(255,255,255,.06);color:#ddd;font:600 14px 'Noto Sans KR',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
button.tab.on{background:var(--gold);color:#241800;border-color:var(--gold)}
.rp{right:0;bottom:calc(10px + env(safe-area-inset-bottom));width:min(360px,calc(50vw - 6px))}
.rp.fold{transform:translateX(100%)}
.rp .sb{height:100%;display:flex;flex-direction:column;border-right:0;border-radius:18px 0 0 18px}
.rp:not(.fold) .rh{display:none}
.rh{position:absolute;left:-46px;top:38%;width:46px;height:66px;padding:0;border-radius:14px 0 0 14px;border:1px solid var(--gold);border-right:0;background:rgba(10,14,32,.92);color:#fff;font-size:23px;display:flex;align-items:center;justify-content:center;box-shadow:-4px 4px 14px rgba(0,0,0,.4)}
.rh .unr{margin:0;position:absolute;top:-8px;left:-8px;min-width:22px;height:22px;padding:0 5px;border-radius:99px;background:#ff4d6d;color:#fff;font:700 13px/22px 'Noto Sans KR',sans-serif;text-align:center}
.rhead{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;color:var(--gold);font-size:16px}
.rp #chatlog{flex:1;max-height:none;min-height:60px}
.cinrow{display:flex;gap:6px;margin-top:8px}.cinrow .in{flex:1;min-width:0;padding:10px}
.cinrow .btn{margin-top:0;width:auto;padding:10px 12px;flex:none}
#big10{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;pointer-events:none;font-family:'Black Han Sans',sans-serif;font-size:min(46vw,62vh);line-height:1;letter-spacing:-.02em;white-space:nowrap;color:#ff5a6a;background:radial-gradient(ellipse at center,rgba(40,0,8,.55),rgba(0,0,0,0) 70%);text-shadow:0 0 40px rgba(255,40,70,.85),0 8px 30px #000;animation:b10 2.5s ease forwards}
@keyframes b10{0%{opacity:0;transform:scale(1.5)}15%{opacity:1;transform:scale(1)}75%{opacity:1}100%{opacity:0;transform:scale(.92)}}
.joinrow{display:flex;gap:8px;margin-top:10px;align-items:center}
.joinrow .in{flex:1 1 auto;min-width:0;height:48px;padding:0 14px;letter-spacing:2px}
.joinrow .btn{flex:0 0 44%;width:auto;margin:0;height:48px;padding:0 8px}
#setp{position:fixed;inset:0;z-index:66;display:flex;align-items:center;justify-content:center;background:rgba(3,5,12,.78)}
#setp .mbox{width:min(94vw,440px);max-height:86vh;overflow-y:auto;background:#121829;border:1px solid var(--gold);border-radius:16px;padding:14px 14px 12px;box-shadow:0 10px 40px rgba(0,0,0,.6);touch-action:pan-y}
#setp h2{margin:0 0 2px}#setp h3{margin:16px 0 4px;font-size:16px;color:var(--gold)}
.mx{position:sticky;top:0;float:right;z-index:1;padding:4px 12px;border-radius:99px;border:1px solid rgba(232,196,106,.5);background:#121829;color:var(--gold);font:600 14px 'Noto Sans KR',sans-serif}
.slab{margin:10px 0 5px;font-size:15px}.slab small,.srow small{display:block;color:#99a;font-size:12px;font-weight:400}
.seg{display:flex;gap:4px;padding:3px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(232,196,106,.25)}
.seg button{flex:1;min-width:0;padding:8px 2px;border:0;border-radius:9px;background:none;color:#ccd;font:600 14px 'Noto Sans KR',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.seg button.on{background:var(--gold);color:#241800}
.srow{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 2px;border-bottom:1px solid rgba(255,255,255,.07);font-size:15px;cursor:pointer}
.tg{flex:none;position:relative;width:46px;height:26px;border-radius:99px;background:#3a4058;transition:background .2s}
.tg::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .2s}
.tg.on{background:#d9b04f}.tg.on::after{left:23px}
.rng{width:100%;accent-color:#e8c46a}
.mr{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid rgba(255,255,255,.08);font-size:14px;line-height:1.5}
.mr img{width:48px;height:72px;border-radius:6px;flex:none;cursor:zoom-in}.mr.off{opacity:.45}
.unr{display:inline-block;min-width:20px;height:20px;padding:0 5px;margin-left:4px;border-radius:99px;background:#ff4d6d;color:#fff;font:700 12px/20px 'Noto Sans KR',sans-serif;text-align:center;vertical-align:middle}.unr:empty{display:none}
.hb .unr{position:absolute;top:-8px;right:-6px;margin:0}
.panel.dayp{max-height:64vh;padding-top:12px;padding-bottom:calc(12px + env(safe-area-inset-bottom))}
.dayp .dtop{flex-wrap:nowrap;justify-content:flex-start;cursor:pointer}
.dayp .dtop .hb{position:relative;align-self:flex-start}
.dayp.fold .lfull{display:none}
.dayp .fa::before{content:'▼ 접기'}.dayp.fold .fa::before{content:'▲ 펼치기'}
.dayp .tabs{margin:10px 0 8px}
.dayp #chatlog{height:min(28vh,220px);max-height:none}
body.tab .lb .nt img{width:21px;height:31px}
.banner.lose{border-color:#ff5a6a;background:linear-gradient(180deg,rgba(255,80,100,.24),rgba(255,80,100,.06))}
#fw{position:fixed;inset:0;width:100vw;height:100vh;z-index:75;pointer-events:none}
#flash{position:fixed;inset:0;z-index:30;pointer-events:none;animation:fla 1.3s ease-out forwards}
@keyframes fla{0%{opacity:0}12%{opacity:1}100%{opacity:0}}
#zoom{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;background:rgba(3,5,12,.82);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
#zoom canvas{width:min(78vw,52vh);height:auto;border-radius:18px;box-shadow:0 18px 60px rgba(0,0,0,.7)}
#zoom p{position:absolute;bottom:28px;left:0;right:0;text-align:center;color:#ccd;font-size:14px}
#toast{position:fixed;left:50%;top:70px;transform:translateX(-50%);max-width:90vw;padding:8px 16px;border-radius:99px;background:rgba(0,0,0,.85);border:1px solid var(--gold);font-size:14px;opacity:0;transition:opacity .3s;pointer-events:none;word-break:break-all}
</style>"""
head=head.replace('</style>',fz(css),1)
old_tap="if(hit&&PK){const id=hit.object.userData.cid;if(PK.items.some(i=>i.id===id))tap(id)}"
assert old_tap in head
head=head.replace(old_tap,"const id=hit?hit.object.userData.cid:(window.nearCard&&nearCard(e.clientX,e.clientY));if(id){if(PK&&PK.items.some(i=>i.id===id))tap(id);else if(window.cardTap)cardTap(id)}else if(window.revTap)revTap()")
head=head.replace('<div id="ui"></div>','<div id="ui"></div>\n<div id="toast"></div>')
head=head.replace('<title>한밤중의 마피아 3D</title>','<title>한밤중의 마피아 3D 온라인</title>')
head=head.replace('한밤중의 마피아 3D 카드 에디션. 3D 테이블 위에 놓인 일러스트 카드로 즐기는 한 기기 돌려가며 하는 마피아(소셜 추리) 게임입니다.','한밤중의 마피아 3D 온라인. 방 코드로 가족·친구가 각자 폰으로 접속해 함께 즐기는 3D 카드 마피아(소셜 추리) 게임입니다.')
new=head+fz(open(base+'online_part.js',encoding='utf-8').read())+'</script>\n</body>\n</html>\n'
open(out,'w',encoding='utf-8').write(new)
print('built',len(new))
