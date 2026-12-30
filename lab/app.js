const lessons = [
 ['下一個 Token 預測','Next Token Prediction','調整溫度，觀察模型如何為下一個 Token 分配機率。'],
 ['貪婪搜尋','Greedy Search','每一步都挑機率最高的 Token，追蹤整句話的機率。'],
 ['束搜尋','Beam Search','保留多條候選序列，觀察後來的分數如何改變排名。'],
 ['思維鏈','Chain of Thought','把一道應用題拆成可驗算的中間步驟。'],
 ['思維樹','Tree of Thoughts','同時提出多種做法，依照評分保留值得探索的路徑。'],
 ['蒙地卡羅樹搜尋','MCTS','重複模擬，觀察搜尋如何平衡探索與利用。'],
 ['推理即規劃','RAP','在世界模型中預測行動後果，再決定下一步。']
]
const paths=[
'M4 18v-4m5 4V6m5 12V9m5 9V3','M3 12h18m-5-5 5 5-5 5','M3 12h6l6-7h6M9 12l6 7h6M9 12h12',
'M8 9l-3 3a5 5 0 007 7l3-3M9 8l3-3a5 5 0 017 7l-3 3M9 15l6-6',
'M10 3h4v4h-4zM12 7v5H5v4m7-4h7v4M3 16h4v4H3zM17 16h4v4h-4z',
'M5 8a8 8 0 0115 3M5 3v5h5M19 16a8 8 0 01-15-3m15 8v-5h-5','M4 21V3m0 1q4-2 8 0t8 0v10q-4 2-8 0t-8 0',
'M3 5h18v14H3zM7 9l3 3-3 3m6 0h4','M3 6h5m4 0h9M3 17h10m4 0h4M8 4h4v4H8zM13 15h4v4h-4z',
'M9 17c0-4-4-4-4-9a7 7 0 0114 0c0 5-4 5-4 9zM10 21h4']
const icon=i=>'<svg viewBox="0 0 24 24"><path d="'+paths[i]+'"/></svg>'
const $=s=>document.querySelector(s)
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const visible=s=>esc(s).replaceAll(' ','␣').replaceAll('\n','↵')
const button=(name,action,cls='',disabled=false)=>`<button class="${cls}" onclick="${action}" ${disabled?'disabled':''}>${name}</button>`
const bar=n=>`<div class="rail"><div class="fill" style="width:${n}%"></div></div>`
const panel=(title,body,i=7,extra='')=>`<article><div class="flex"><h2>${icon(i)}${title}</h2>${extra}</div>${body}</article>`
const range=(title,key,val,min,max,unit=1)=>`<label class="flex">${title}<span class="value">${unit===1?val:(val/unit).toFixed(1)}</span><input type="range" aria-label="${title}" min="${min}" max="${max}" value="${val}" onchange="finishAdjust(this)" oninput="adjust(this,'${key}')"></label>`
const done=new Set()
let stage=0,promptId=0,state
function start(i){
 stage=i
 state={temp:10,width:2,depth:0,key:'',qty:4,target:17,c:14,history:[],root:node(2),message:''}
 render()
 $('nav .active').scrollIntoView({block:'nearest',inline:'center'})
 window.scrollTo(0,0)
}
function changed(){done.add(stage);render()}
function finishAdjust(input){
 const idx=[...document.querySelectorAll("input")].indexOf(input)
 changed()
 document.querySelectorAll("input")[idx].focus({preventScroll:true})
}
function adjust(input,key){
 state[key]=+input.value
 if(key==='target'||key==='qty'){state.history=[];state.depth=0;state.message='';state.root=node(2)}
 input.previousElementSibling.textContent=['temp','c'].includes(key)?(state[key]/10).toFixed(1):state[key]
 // Update results without detaching the active slider during a drag.
 const [body,control]=stage<3?decode():reason()
 $('.grid>div').innerHTML=body
 const content=document.createElement('div')
 content.innerHTML=control
 const panel=input.closest('article')
 for(const selector of ['.wide','.rule','article > small']){
  const from=content.querySelectorAll(selector==='article > small'?':scope > small':selector)
  panel.querySelectorAll(selector).forEach((el,i)=>el.replaceWith(from[i]))
 }
}
function render(){
 const [cn,en,intro]=lessons[stage]
 $('nav').innerHTML=lessons.map(([a,b],i)=>(i===0?'<label>基礎解碼</label>':i===3?'<label>進階推理</label>':'')+
 button(icon(i)+'<span>'+a+'<small>'+b+'</small></span><i>'+(done.has(i)?'✓':'0'+(i+1))+'</i>','start('+i+')',stage===i?'active':'')).join('')
 $('.progress').innerHTML='<div class="flex"><small>體驗進度</small><b>'+done.size+' / 7</b></div>'+bar(done.size/7*100)
 $('#crumb').innerHTML='<span class="muted">LLM 推理實驗室　 /　 </span>'+(stage<3?'基礎解碼':'進階推理')
 const [body,control,hint]=stage<3?decode():reason()
 $('#page').innerHTML=`<div class="flex"><div class="tag">STAGE 0${stage+1} / 07</div><span class="badge">${stage<3?'SmolLM2-135M · 離線預測':'規則模擬 · 教學用'}</span></div>
 <h1>${cn}<span>${en}</span></h1><p>${intro}</p>
 <div class="grid"><div>${body}</div><div>${panel('實驗控制',control,8,button('↺ 重設','start(stage)','plain'))}
 <article class="note"><h2>${icon(9)}觀察重點</h2><p>${hint}</p></article></div></div>
 <footer>${button('←　上一關','start(stage-1)','plain',!stage)}${stage<6?button('下一關　'+lessons[stage+1][0]+'　→','start(stage+1)'):button('回到第一關　↗','start(0)')}</footer>`
}
function decode(){
 const [tokens,tree]=samples[promptId], s=state
 const info=k=>[...k].map((r,i)=>tree[k.slice(0,i)][r])
 const score=k=>info(k).reduce((a,x)=>a+x[2][s.temp-2],0)
 let beam=[''],previous=[]
 for(let d=0;d<s.depth;d++){
  previous=beam.flatMap(k=>tree[k]?['0','1','2'].map(r=>k+r):[k]).sort((a,b)=>score(b)-score(a))
  beam=previous.slice(0,s.width)
 }
 const key=stage===2?beam[0]:s.key
 const select='<select aria-label="範例提示" onchange="promptId=+this.value;start(stage)">'+samples.map(([ts],i)=>`<option value="${i}" ${i===promptId?'selected':''}>${esc(ts.join(''))}</option>`).join('')+'</select>'
 const chips=tokens.map(t=>'<span>'+visible(t)+'</span>').join('')+info(key).map(x=>'<span class="added">'+visible(x[0])+'</span>').join('')
 const candidates=tree[key]
 let body=panel(stage===2?'領先序列':'輸入序列','<div class="tokens">'+chips+(candidates?'<span class="blank">?</span>':'')+'</div>',7,select)
 let control=range('溫度 Temperature','temp',s.temp,2,20,10)+'<div class="flex"><small>集中</small><small>分散</small></div>'
 let hint=['把溫度從 1.0 降到 0.5，第一名的機率如何變化？溫度會改變機率差距，卻不會改變排名。','調整溫度再重試。貪婪搜尋只看排名，即使機率變化，選到的詞仍相同。局部最佳未必是整句最佳。','比較寬度 1 和 3。每輪對每條路徑展開前 3 名，依累計對數機率保留全體前 K 條。分數越接近 0 越好。'][stage]
 if(stage===2){
  control+=range('保留路徑數 K','width',s.width,1,3)
  body+=panel('搜尋路徑 · 第 '+s.depth+' 步',previous.length?previous.map((k,i)=>`<div class="branch" style="opacity:${i<s.width?1:.58}"><div class="flex"><b>${i<s.width?'保留':'剪枝'}　${info(k).map(x=>visible(x[0])).join(' → ')}</b><code>${score(k).toFixed(3)}</code></div></div>`).join(''):'<p class="rule">按「展開一層」比較第一批候選路徑。</p>',2)
 }else if(candidates){
  let total=0
  const rows=candidates.map(([t,end,logs],i)=>{
   const p=Math.exp(logs[s.temp-2])*100
   total+=p
   return button('<small>0'+(i+1)+'</small><span>'+visible(t)+'</span>'+bar(p)+'<strong>'+p.toFixed(2)+'%</strong>','pick('+i+')','row',i>=(stage?1:3))
  }).join('')
  body+=panel('下一個 Token 的機率','<div class="rows">'+rows+'</div><div class="flex rule"><small>'+(stage?'只選第一名':'點選前三名之一續寫')+'</small><small>其餘詞彙　'+(100-total).toFixed(2)+'%</small></div>',0,'<small>TOP 6</small>')
 }else body+=panel('本次生成結束','<div class="branch">'+esc(tokens.join('')+info(key).map(x=>x[0]).join(''))+'</div>')
 const depth=stage===2?s.depth:key.length
 control+='<div class="flex rule">生成步數 <b>'+depth+' / 5</b></div>'
 if(stage===1)control+='<small>累計對數機率　'+score(key).toFixed(3)+'</small>'
 control+=button(['加入第一名','選取最高機率','展開一層'][stage]+'　→',stage===2?'state.depth++;changed()':'pick(0)','primary wide',stage===2?!beam.some(k=>tree[k]):!candidates)
 control+=button('↶　退回一步',stage===2?'state.depth--;render()':'state.key=state.key.slice(0,-1);render()','wide',!depth)
 return [body,control,hint]
}
function pick(i){state.key+=i;changed()}
const ops=['＋ 3','× 2','－ 1']
const step=(x,i)=>[x+3,x*2,x-1][i]
const node=x=>({x,n:0,w:0,kids:[]})
const reward=x=>1/(1+Math.abs(state.target-x))
function simulate(count){
 const s=state
 for(let i=0;i<count;i++){
  const path=[s.root], moves=[]
  let cur=s.root
  while(path.length<=4){
   const ucb=k=>k.w/k.n+s.c/10*Math.sqrt(Math.log(cur.n)/k.n)
   const expand=cur.kids.length<3
   if(expand)cur.kids.push(node(step(cur.x,cur.kids.length)))
   let child=expand?cur.kids.at(-1):cur.kids.reduce((a,b)=>ucb(a)>=ucb(b)?a:b)
   moves.push(ops[cur.kids.indexOf(child)])
   path.push(child)
   cur=child
   if(expand)break
  }
  let x=cur.x
  const route=path.map(k=>k.x)
  while(route.length<5){
   const r=Math.floor(Math.random()*3)
   moves.push(ops[r])
   x=step(x,r)
   route.push(x)
  }
  for(const k of path){k.n++;k.w+=reward(x)}
  s.message=route.map((v,j)=>j?' '+moves[j-1]+' → '+v:v).join('　')+'<br>回傳獎勵 '+reward(x).toFixed(3)+'，更新 '+path.length+' 個樹節點。'
 }
 changed()
}
function plan(x,left){
 if(!left)return {score:reward(x),route:[]}
 return ops.map((_,i)=>{
  const y=step(x,i),next=plan(y,left-1)
  return {score:next.score,route:[y,...next.route]}
 }).sort((a,b)=>b.score-a.score)[0]
}
function thought(){
 const s=state,q=s.qty
 const steps=[['原本有多少顆？',q+' × 6',q*6],['送人後剩多少顆？',q*6+' − 3',q*6-3],['每人分到多少顆？',(q*6-3)+' ÷ 3',2*q-1]]
 let body=panel('拆解題目',`<p class="rule">有 ${q} 盒蘋果，每盒 6 顆。送給老師 3 顆，再將剩下的平分給 3 位同學，每人能分到幾顆？</p>`,3)
 let content=steps.slice(0,s.depth).map(([title,expr,val])=>'<div class="branch">'+title+'　<b>'+expr+' = '+val+'</b></div>').join('')
 if(s.depth<3){
  const [title,expr,val]=steps[s.depth]
  content+='<div class="rule">'+title+'　'+expr+' = ?</div><div class="action">'+[val-1,val,val+2].sort((a,b)=>(a*7%11)-(b*7%11)).map(v=>button(v+' 顆',v===val?"state.depth++;state.message='';changed()":"state.message='再試一次，先算 '+("+JSON.stringify(expr).replaceAll('"',"'")+") ;render()")).join('')+'</div><b>'+s.message+'</b>'
 }else content+='<b>完成！每人分到 '+(2*q-1)+' 顆。</b>'
 return [body+panel('逐步驗算 · '+s.depth+' / 3',content,3),range('盒數','qty',q,2,9)+button('提示下一步','state.message=\'總數用乘法，送出用減法，平分用除法。\';render()','wide',s.depth===3),'這是手寫的解題示範。每個中間答案都會成為下一步的輸入。想想如果先平分再扣掉 3 顆，結果會差多少？']
}
function branches(x,labels){
 const card=(pos,value)=>`<rect x="${pos-63}" y="76" width="126" height="39" rx="10" fill="#e2f6ef"/><text x="${pos}" y="101">${value}</text>`
 return `<svg class="tree" role="img" aria-label="從 ${x} 展開的三個候選" viewBox="0 0 480 125">
 <path stroke="#83bfb6" d="M240 39V57H80V76M240 57H400V76M240 57V76"/>
 <rect x="203" y="4" width="74" height="36" rx="10" fill="#007e70"/>
 <text x="240" y="28" style="fill:white">${x}</text>
 ${labels.map((v,i)=>card(80+160*i,v)).join('')}</svg>`
}
function reason(){
 if(stage===3)return thought()
 const s=state,d=s.history.length,x=s.history.at(-1)?.x??2
 let body=panel('四步數字挑戰','<div class="flow"><span class="node">起點 2</span> → 每步選 ＋3、×2 或 −1 → <span class="node">目標 '+s.target+'</span></div><small>恰好操作四次，終點越接近目標分數越高。調整目標會重啟實驗。</small>',6)
 let control=range('目標數字','target',s.target,10,22),hint
 if(stage===5){
  control+=range('探索係數 C','c',s.c,0,30,10)+button('模擬 1 次','simulate(1)','primary wide')+button('模擬 50 次','simulate(50)','wide')
  const rows=branches(2,ops.map((o,i)=>step(2,i)+' · '+(s.root.kids[i]?.n||0)+' 次'))+ops.map((o,i)=>{
   const k=s.root.kids[i]||node(step(2,i))
   return `<div class="branch"><div class="flex"><b>2 ${o} → ${k.x}</b><small>造訪 ${k.n} 次　平均獎勵 ${k.n?(k.w/k.n).toFixed(3):'—'}</small></div>${bar(100*k.n/(s.root.n||1))}</div>`
  }).join('')
  body+=panel('第一層造訪分布 · '+s.root.n+' 次',rows+'<div class="rule">最近一次模擬</div><small>'+(s.message||'先展開一個節點，隨機走完剩餘步數。')+'</small>',5)
  hint='選擇 → 擴展 → 隨機模擬 → 回傳。獎勵為 1 ÷（1 ＋ 終點距離）。UCT 會在平均獎勵上加探索分數。C 越大，越願意嘗試造訪較少的分支。調整 C 後會沿用歷史。'
 }else{
  const tot=stage===4
  if(tot)control+=range('每層保留數','width',s.width,1,3)
  const route='<div class="flow"><span class="node">2</span>'+s.history.map(v=>' → '+ops[v.i]+' → <span class="node">'+v.x+'</span>').join('')+'</div>'
  let rows=''
  if(d===4)rows='<b>終點 '+x+'，'+(x===s.target?'命中目標！':'距離目標 '+Math.abs(x-s.target))+'</b>'
  else{
   const options=ops.map((o,i)=>{
    const y=step(x,i)
    const best=tot?{route:[],score:reward(y)}:plan(y,3-d)
    return {i,x:y,score:best.score,route:best.route}
   }).sort((a,b)=>b.score-a.score)
   rows=branches(x,ops.map((o,i)=>o+' → '+step(x,i)))+options.map((v,j)=>{
    const cut=tot&&j>=s.width
    return `<div class="branch"><div class="flex"><b>${x} ${ops[v.i]} → ${v.x}</b>${button(cut?'剪枝':tot?'展開此枝':'執行','move('+v.i+')','',cut)}</div><small>${tot?'目前距離 '+Math.abs(v.x-s.target):'預測路徑 '+[v.x,...v.route].join(' → ')}　·　評分 ${v.score.toFixed(3)}</small></div>`
   }).join('')
  }
  body+=panel((tot?'選擇分支':'預測與執行')+' · '+d+' / 4',route+rows,stage)
  control+=button('↶　退回一步','state.history.pop();render()','wide',!d)
  hint=tot?'你負責選擇要展開的節點。各分支用 1 ÷（1 ＋ 當前距離）評分。試著只留一枝，再回溯看看有沒有更好的終點。':'世界模型用算術規則預測下一狀態，規劃器窮舉剩餘步數，以最佳終點的獎勵評分。每次只執行一個動作再規劃。這裡簡化了 RAP 的語言模型和搜尋過程。'
 }
 return [body,control,hint]
}
function move(i){state.history.push({i,x:step(state.history.at(-1)?.x??2,i)});changed()}
start(0)
