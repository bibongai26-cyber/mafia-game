# 온라인 버전 조립: three.js + PeerJS를 내장한 단일 html 생성
import sys,os
# 사용법: python3 build.py [출력파일]  (기본: 저장소 루트의 index.html)
base=os.path.dirname(os.path.abspath(__file__))+'/'
out=sys.argv[1] if len(sys.argv)>1 else base+'../index.html'
old=open(base+'base.html',encoding='utf-8').read()
i=old.index('/* ================= 게임 설정 ================= */')
head=old[:i]
three=open(base+'lib/three.min.js',encoding='utf-8').read()
peerjs=open(base+'lib/peerjs.min.js',encoding='utf-8').read()
tag='<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
head=head.replace(tag,'<script>'+three+'</script>\n<script>'+peerjs+'</script>')
head=head.replace("const a=2*Math.PI*i/G.N;","const a=2*Math.PI*((i-G.me+G.N)%G.N)/G.N;")
css=""".in{padding:12px;border-radius:12px;border:1px solid rgba(232,196,106,.35);background:rgba(255,255,255,.07);color:#fff;font:500 16px 'Noto Sans KR',sans-serif;width:100%;user-select:text;-webkit-user-select:text}
.vt{text-align:center;font-weight:700;color:var(--gold);margin:0 0 6px}
.codebox{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;border-radius:14px;background:rgba(232,196,106,.14);border:1px solid var(--gold);margin:6px 0}
.codebox b{font:400 34px 'Black Han Sans',sans-serif;letter-spacing:6px;color:#fff3cf}
.note{padding:8px 10px;margin:6px 0;border-radius:10px;background:rgba(255,80,100,.12);border:1px solid rgba(255,107,129,.5);font-size:13px;line-height:1.55}
#chatlog{max-height:110px;overflow-y:auto;padding:6px 8px;border-radius:10px;background:rgba(0,0,0,.28);font-size:13px;touch-action:pan-y}
.cm{margin:2px 0;word-break:break-all}.cm b{color:var(--gold);margin-right:4px}
.banner{text-align:center;margin:10px 0 4px;padding:12px 8px;border-radius:14px;border:1px solid var(--gold);background:linear-gradient(180deg,rgba(232,196,106,.22),rgba(232,196,106,.06));font:400 16px 'Black Han Sans',sans-serif;letter-spacing:1px}
.banner span{display:block;margin-top:6px;font-size:22px}
.stp button:disabled{opacity:.3}
.res em{display:inline}
#npick{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;background:#121829;border:1px solid var(--gold);border-radius:16px;padding:14px;width:min(92vw,360px);max-height:80vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.6)}
#npick .chip img{width:20px;height:30px;vertical-align:middle;margin-right:4px;border-radius:3px}
.lb .nt{display:block;text-align:center;margin-top:2px}.lb .nt img{width:16px;height:24px;margin:0 1px;border-radius:2px;vertical-align:middle}
#extbox{margin:6px 0}
.panel.dayp{max-height:52vh;position:relative}.panel.dayp.fold>*:not(.dtop){display:none}
.dtop{display:flex;gap:10px;align-items:center}.dtop svg{flex:none}
.dtxt{flex:1;min-width:0;font-size:13px;line-height:1.55}.dtxt p{margin:1px 0}
.foldb{flex:none;align-self:flex-start;padding:6px 10px;border-radius:99px;border:1px solid rgba(232,196,106,.5);background:rgba(5,8,20,.85);color:var(--gold);font:600 12px 'Noto Sans KR',sans-serif}
#zoom{position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:rgba(3,5,12,.82);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
#zoom canvas{width:min(78vw,52vh);height:auto;border-radius:18px;box-shadow:0 18px 60px rgba(0,0,0,.7)}
#zoom p{position:absolute;bottom:28px;left:0;right:0;text-align:center;color:#ccd;font-size:13px}
#toast{position:fixed;left:50%;top:70px;transform:translateX(-50%);max-width:90vw;padding:8px 16px;border-radius:99px;background:rgba(0,0,0,.85);border:1px solid var(--gold);font-size:13px;opacity:0;transition:opacity .3s;pointer-events:none;word-break:break-all}
</style>"""
head=head.replace('</style>',css,1)
old_tap="if(hit&&PK){const id=hit.object.userData.cid;if(PK.items.some(i=>i.id===id))tap(id)}"
assert old_tap in head
head=head.replace(old_tap,"if(hit){const id=hit.object.userData.cid;if(PK&&PK.items.some(i=>i.id===id))tap(id);else if(window.cardTap)cardTap(id)}")
head=head.replace('<div id="ui"></div>','<div id="ui"></div>\n<div id="toast"></div>')
head=head.replace('<title>한밤중의 마피아 3D</title>','<title>한밤중의 마피아 3D 온라인</title>')
head=head.replace('한밤중의 마피아 3D 카드 에디션. 3D 테이블 위에 놓인 일러스트 카드로 즐기는 한 기기 돌려가며 하는 마피아(소셜 추리) 게임입니다.','한밤중의 마피아 3D 온라인. 방 코드로 가족·친구가 각자 폰으로 접속해 함께 즐기는 3D 카드 마피아(소셜 추리) 게임입니다.')
new=head+open(base+'online_part.js',encoding='utf-8').read()+'</script>\n</body>\n</html>\n'
open(out,'w',encoding='utf-8').write(new)
print('built',len(new))
