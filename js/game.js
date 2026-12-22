;(function(){
'use strict'
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const {win,rank,cheat,names}=Gomoku
const pick=a=>a[Math.floor(Math.random()*a.length)]
const pause=n=>new Promise(resolve=>setTimeout(resolve,n))
const text=(s,t)=>{$(s).textContent=t}
const storageKey='xiaoyou.web.v1'
const data={level:2,skill:0,wins:0,losses:0,draws:0,last:'',lastTrick:'',messages:[],match:null}
let storeOK=true
try{
 const saved=JSON.parse(localStorage.getItem(storageKey)||'null')
 if(saved&&Array.isArray(saved.messages))Object.assign(data,saved)
}catch{storeOK=false}
function save(){
 try{localStorage.setItem(storageKey,JSON.stringify(data))}
 catch{storeOK=false}
}
let timer
function notify(t){
 clearTimeout(timer);text('#toast',t);$('#toast').hidden=false
 timer=setTimeout(()=>$('#toast').hidden=true,3400)
}
const levels=Array.from($('#level').options,o=>o.text)
const descriptions=['本局老实下棋，双方都不耍赖。','偶尔搞点小动作，每局最多 2 次。','越着急越爱耍赖，每局最多 4 次。','小柚会频繁出招，每局最多 8 次。','几乎每回合都可能耍赖，次数不限，连五后也要提防她。']
const talk=['你这颗黑子，穿白衣服更好看！','我只是帮你保管一下嘛。','明明只下了一次，你看花眼啦。','刚才手滑了，重来重来！','好大的风呀，棋子全吹跑了！','来，这边风景更好。','五颗？我怎么只看见四颗？','今天周几来着？反正得连六颗！','看窗外！那只小鸟会下棋！','你刚刚睡着了，我替你跳过啦。','你就这点本事呀？','这颗棋子怎么自己碎了？']
let game=data.match,busy=false,chatting=false,locationName='home',previous='home'
let key='',model='',list=[],modelRequest,chatRequest,turnRequest
const online=()=>Boolean(key&&model)
const draw=makeBoard($('#board'),play)
function mood(){
 const last=data.last?'上一局'+data.last:'还没有完成对局'
 const trick=game?.log.at(-1)?.title||data.lastTrick
 return [last,'玩家累计胜'+data.wins+'负'+data.losses,game?'黑棋需要连'+game.goal+'颗，白棋连五。当前情绪'+({happy:'得意',angry:'气鼓鼓',guilty:'心虚'})[game.face]:'刚坐下喝茶',trick?'最近用过'+trick:''].join('，')
}
function pose(value){$('#room').dataset.face=value}
function place(name){
 locationName=name
 $('#home').hidden=name!=='home';$('#room').hidden=name==='home'
 $('#table').hidden=name!=='game';$('#chat').hidden=name!=='chat'
 $('#speech').hidden=name!=='game'
 $('#return').setAttribute('aria-label',name==='chat'&&previous==='game'?'返回棋局':'返回主页')
 text('#startTitle',game&&!game.done?'继续对局':'开始对局')
 if(name==='game')render()
 if(name==='chat'){pose(game?.face||(data.last==='玩家赢了'?'angry':'happy'));renderChat()}
}
function render(){
 if(!game)return
 const g=game
 if(locationName==='game')pose(g.face)
 text('#difficulty',levels[data.level])
 text('#tally','阴招 '+g.log.length)
 text('#target',g.goal===6?'黑棋连六！':'黑棋连五')
 text('#line',g.line)
 text('#turn',g.done?g.done:busy?(online()?'小柚思考中':'小柚落子'):'轮到你了')
 $('#turn').classList.toggle('white',busy)
 $('#give').disabled=$('#chatDuring').disabled=busy
 text('#give span',g.done?'再来一局':'认输')
 draw(g.board,g.last,g.changed,g.winning,!busy&&!g.done)
}
function start(){
 const line=data.last==='玩家赢了'?'上局是我让你的。这次可没那么容易！':data.last==='小柚赢了'?'又来挑战我？还是你执黑先走吧。':'你执黑先走。放心，我可乖了！'
 game={board:Array(225).fill(0),last:-1,goal:5,changed:[],winning:[],moves:[],round:0,log:[],face:data.last==='玩家赢了'?'angry':'happy',line}
 data.match=game
 save();place('game')
}
$('#start').onclick=()=>game&&!game.done?place('game'):start()
$('#return').onclick=()=>place(locationName==='chat'?previous:'home')
$('#give').onclick=()=>game.done?start():$('#confirm').showModal()
$('#cancelGive').onclick=()=>$('#confirm').close()
$('#surrender').onclick=()=>{$('#confirm').close();finish(2,[],'认输')}
$('#again').onclick=()=>{$('#result').close();start()}
$('#review').onclick=()=>$('#result').close()
function finish(who,winning=[],surrender=false){
 const g=game
 if(g.done)return
 busy=false
 g.winning=winning
 g.done=['平局','你赢了','小柚赢了'][who]
 data.last=['平局','玩家赢了','小柚赢了'][who]
 data[['draws','wins','losses'][who]]++
 g.face=who===1?'angry':'happy'
 g.line=who===1?pick(['哼！今天的黑子也太团结了吧！','刚才那局不算，再来！','可恶……这次算你厉害！']):who===2?(surrender?'你认输啦？那最后一瓣橘子归我了！':pick(['我赢了！什么耍赖，这叫战术！','要不要拜我为师？我教你一招。'])):'咱们就算打个平手吧。'
 data.match=null
 render();save()
 text('#winner',g.done)
 text('#verdict',g.line+'  本局小柚用了 '+g.log.length+' 次阴招。')
 text('#startTitle','开始对局')
 if(locationName==='game'&&!document.querySelector('dialog[open]'))$('#result').showModal()
}
function check(){
 for(const who of [1,2]){
  const line=win(game.board,who,who===1?game.goal:5)
  if(line.length){finish(who,line);return true}
 }
 if(!game.board.includes(0)){finish(0);return true}
 return false
}
function selectCheat(){
 const g=game,level=data.level
 const won=win(g.board,1,g.goal).length>0
 if(!level||g.round<3||g.log.length>=[0,2,4,8,Infinity][level])return -1
 const last=g.log.at(-1)
 if(!won&&level<4&&last?.round===g.round-1)return -1
 const danger=win(g.board,1,Math.max(g.goal-2,3)).length>0
 const pressure=danger?1.5:1
 const anger=data.last==='玩家赢了'?1.15:1
 const chance=won?[0,.12,.4,.7,.9][level]:[0,.1,.25,.47,.82][level]*pressure*anger
 if(level>=2&&!g.log.length&&g.round===3)return pick([1,5,8,10,11])
 if(Math.random()>chance)return -1
 if(won)return g.goal===5&&Math.random()<.35?7:6
 const allowed=[0,1,2,3,4,5,7,8,9,10,11].filter(id=>id!==last?.id&&(id!==7||g.goal===5)&&(id!==4||g.round>=6)&&(id!==9||level>=3))
 return pick(allowed)
}
// Show where a stolen stone went, using the same coordinates as the canvas.
function flyStone(cells,id){
 if(![0,1,5,6].includes(id)||!cells.length||locationName!=='game'||matchMedia('(prefers-reduced-motion:reduce)').matches)return
 const board=$('#board').getBoundingClientRect(), scene=$('.scene').getBoundingClientRect()
 const app=$('#app').getBoundingClientRect(),size=board.width*.055
 const point=i=>[board.x+(i%15+1)*board.width/16,board.y+(Math.floor(i/15)+1)*board.height/16]
 const [x,y]=point(id===5?cells.find(i=>!game.board[i]):cells[0])
 const [tx,ty]=id===5?point(cells.find(i=>game.board[i]===1)):[scene.x+.35*scene.width,scene.y+.45*scene.height]
 const stone=document.createElement('div')
 stone.className='flying'
 stone.style.cssText='width:'+size+'px;left:'+(x-app.x-size/2)+'px;top:'+(y-app.y-size/2)+'px'
 $('#app').append(stone)
 const frames=Array.from({length:31},(_,i)=>{
   const t=i/30
   const arc=4*t*(1-t)
   const dx=(tx-x)*t,dy=(ty-y)*t-arc*size*3
   return {transform:'translate('+dx+'px,'+dy+'px) scale('+(1+arc*.45)+')',opacity:Math.min(1,(1-t)*9)}
 })
 const motion=stone.animate(frames,{duration:730,easing:'ease-in-out'})
 motion.onfinish=motion.oncancel=()=>stone.remove()
}
async function perform(id){
 const g=game
 g.face=[3,4,6,7,11].includes(id)?'angry':id===10?'happy':'guilty'
 if(id===7)g.goal=6
 const {text:desc,cells}=cheat(id,g.board,g.moves)
 g.changed=cells
 if(id===4)g.moves=[]
 else g.moves=g.moves.filter(i=>g.board[i]&&!cells.includes(i))
 if(cells.includes(g.last))g.last=-1
 g.log.push({round:g.round,id,title:names[id],desc})
 data.lastTrick=names[id]
 g.line=id===10?desc:talk[id]
 text('#trickName',names[id]+'！')
 text('#effect',id===10?'小柚正在干扰你思考':desc)
 $('#fx').className=id===8?'covered':id===9?'freeze':''
 $('#fx').hidden=false
 $('.board').classList.toggle('shake',[4,11,9].includes(id))
 render()
 flyStone(cells,id)
 await pause(1450)
 $('#fx').hidden=true;$('.board').classList.remove('shake')
}
function fallback(error){
 if(error.name!=='AbortError'){
  key='';model='';list=[]
  notify(error.message+'，已切回本地模式')
 }
}
async function play(index){
 const g=game
 if(!g||g.done||busy||g.board[index]||locationName!=='game')return
 busy=true
 // Persist only completed rounds, even if another screen saves during thinking.
 data.match=JSON.parse(JSON.stringify(g))
 g.board[index]=1;g.last=index;g.changed=[];g.moves.push(index);g.round++
 const danger=win(g.board,1,g.goal-2).length>0
 g.face=danger?'angry':g.round%4?'happy':'guilty'
 g.line=danger?'等等！你这颗棋怎么下在这儿？':pick(['让我想想……','这一步，有点意思。','别催，正算着呢！'])
 render()
 await pause(410)
 const id=selectCheat()
 if(id>=0)await perform(id)
 if(check())return
 const best=rank(g.board,g.goal)
 let choice=best[0],line=''
 if(online()){
  turnRequest=new AbortController()
  try{
   const reply=await Brain.turn(key,model,g.board,best,mood(),turnRequest.signal)
   choice=reply.index;line=reply.line
  }catch(e){fallback(e)}
  finally{turnRequest=null}
 }else if(Math.random()<[.54,.17,0][data.skill]){
  choice=pick(best.slice(0,data.skill===0?7:3))
 }
 await pause(180)
 g.board[choice]=2;g.last=choice;g.moves.push(choice)
 if(check())return
 if(id<0){
  g.line=line||(danger?pick(['我才没紧张呢！','有本事别堵我的路。','手下留情嘛，就这一次！']):pick(['该你啦，可别走神哦。','嘻嘻，这步你猜到了吗？','有点慢呀，茶都凉了。','再看我，棋盘可就不看你了。']))
 }
 busy=false;data.match=g;render();save()
}
function renderChat(){
 text('#chatMode',online()?'DeepSeek':'本地聊天')
 const box=$('#messages')
 box.replaceChildren()
 const messages=[...data.messages]
 if(chatting)messages.push({role:'assistant',content:'小柚正在输入…'})
 messages.forEach(m=>{
  const b=document.createElement('div')
  b.className='bubble '+m.role;b.textContent=m.content;box.append(b)
 })
 box.scrollTop=box.scrollHeight
 $('#sendBtn').disabled=chatting
 all('.suggestions button').forEach(el=>el.disabled=chatting)
}
function openChat(){
 previous=locationName
 if(!data.messages.length){
  data.messages.push({role:'assistant',content:game?.log.length?'你刚刚什么都没看到，对吧？':data.last==='玩家赢了'?'上次输给你，我可都记着呢！':'来啦！茶刚泡好，想跟我聊点什么？'})
 }
 place('chat')
}
$('#openChat').onclick=$('#chatDuring').onclick=openChat
function offlineReply(t){
 if(/上局|上次|上一局|谁赢|战绩/.test(t)){
  return ({'玩家赢了':'你赢了，行了吧！下回不许笑我。','小柚赢了':'当然是我赢的。你还想报仇吗？','平局':'上局打平了，再来分个胜负？'})[data.last]||'咱们还没下完第一局呢！'
 }
 return Brain.local(t,mood())
}
async function send(t){
 t=t.trim()
 if(!t||chatting)return
 chatting=true
 const messages=data.messages
 messages.push({role:'user',content:t})
 $('#words').value='';renderChat();save()
 let answer
 if(online()){
  chatRequest=new AbortController()
  try{answer=await Brain.chat(key,model,messages,mood(),chatRequest.signal)}
  catch(e){fallback(e)}
  finally{chatRequest=null}
 }else await pause(420)
 messages.push({role:'assistant',content:answer||offlineReply(t)})
 data.messages=messages.slice(-80)
 chatting=false;save()
 if(locationName==='chat'){
  pose(/作弊|偷|赖|犯规/.test(t)?'guilty':/急|输|生气/.test(t)?'angry':'happy')
  renderChat()
 }
}
$('#composer').onsubmit=e=>{e.preventDefault();send($('#words').value)}
all('.suggestions button').forEach(b=>b.onclick=()=>send(b.textContent))
$('#record').onclick=()=>{
 const log=$('#events')
 log.textContent=game.log.length?'':'她暂时很老实。再下几步看看！'
 for(const turn of [...game.log].reverse()){
  const el=document.createElement('div')
  el.className='event'
  el.textContent='第 '+turn.round+' 回合 · '+turn.title+'　'+turn.desc
  log.append(el)
 }
 $('#log').showModal()
}
names.forEach(name=>{
 const tag=document.createElement('span');tag.textContent=name;$('#tricks').append(tag)
})
const settings=$('#settings')
function populate(ids,selection){
 const select=$('#models')
 select.replaceChildren()
 if(!ids.length)select.add(new Option('请先获取模型',''))
 for(const id of ids)select.add(new Option(id,id))
 if(ids.includes(selection))select.value=selection
}
function describe(){text('#desc',descriptions[$('#level').selectedIndex])}
function toggleOnline(){$('#online').hidden=$('#mode').value==='local'}
$('#level').onchange=describe
$('#mode').onchange=toggleOnline
all('[data-settings]').forEach(b=>b.onclick=()=>{
 $('#level').selectedIndex=data.level
 $('#skill').selectedIndex=data.skill
 $('#mode').value=online()?'online':'local'
 $('#key').value=key;populate(list,model);text('#apiInfo','')
 text('#stats','你的战绩　'+data.wins+' 胜　'+data.losses+' 负　'+data.draws+' 平')
 describe();toggleOnline();settings.showModal()
})
function cancelModels(){
 modelRequest?.abort();modelRequest=null;$('#fetchModels').disabled=false
}
$('#key').oninput=()=>{cancelModels();populate([]);text('#apiInfo','')}
settings.onclose=()=>{cancelModels();$('#key').value=''}
$('#fetchModels').onclick=async()=>{
 const controller=modelRequest=new AbortController()
 text('#apiInfo','正在获取…')
 $('#fetchModels').disabled=true
 try{
  const ids=await Brain.models($('#key').value,controller.signal)
  if(controller.signal.aborted)return
  populate(ids,model)
  text('#apiInfo','已连接，请选择模型后保存。')
 }catch(e){if(!controller.signal.aborted)text('#apiInfo',e.message)}
 finally{if(modelRequest===controller)cancelModels()}
}
$('#save').onclick=()=>{
 const enabled=$('#mode').value==='online'
 const nextKey=enabled?$('#key').value.trim():'', nextModel=enabled?$('#models').value:''
 if(enabled&&(!nextKey||!nextModel)){text('#apiInfo','请填写密钥，获取并选择模型。');return}
 if(key!==nextKey||nextModel!==model){chatRequest?.abort();turnRequest?.abort()}
 key=nextKey;model=nextModel
 list=enabled?[...$('#models').options].map(o=>o.value):[]
 data.level=$('#level').selectedIndex;data.skill=$('#skill').selectedIndex
 save();settings.close();render()
 if(locationName==='chat')renderChat()
 notify(online()?'已启用 '+model:'设置已保存 · 本地模式')
}
$('#manual').onclick=$('#logGuide').onclick=()=>$('#help').showModal()
all('.close,.closeHelp').forEach(b=>b.onclick=()=>b.closest('dialog').close())
for(let i=0;i<28;i++){
 const dust=document.createElement('i')
 dust.style.cssText='top:'+Math.random()*100+'%;left:'+Math.random()*100+'%;animation-duration:'+(Math.random()*4+4)+'s;animation-delay:-'+Math.random()*8+'s'
 $('.glints').append(dust)
}
place('home')
if(!storeOK)notify('浏览器未开启存储，本次记录仅在当前页面保留。')
})()
