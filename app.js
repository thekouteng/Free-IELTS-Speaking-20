'use strict'
const $=id=>document.getElementById(id),main=$('main'),modal=$('modal')
const icon=n=>'<i class="'+n+'" aria-hidden="true"></i>',num=n=>String(n).padStart(2,'0')
const time=n=>num(Math.floor(n/60))+':'+num(n%60)
const pics='tree clock user-group calendar-days laptop shop sun bag-shopping language cake-candles newspaper car water palette scale-balanced book comments leaf graduation-cap house'.split(' ')
const channel='https://www.youtube.com/@BaoKoutEnglish'
const link='<a class="primary" target="_blank" rel="noopener" href="'+channel+'?sub_confirmation=1">'+icon('video')+'Đăng ký Bảo Kout – English</a>'
const wave='<div class="wave" aria-hidden="true">'+Array.from({length:45},(_,n)=>'<span style="--h:'+(6+Math.sin(Math.PI*n/44)*(25+50*Math.sin(n*2.2)**2))+'%;--d:-'+n*137%680+'ms"></span>').join('')+'</div>'
const button=(id,label,ic='',cl='')=>'<button id="'+id+'" class="'+cl+'">'+(ic?icon(ic):'')+label+'</button>'
const bind=(id,f)=>$(id).onclick=f
let testNo=-1,test,index=0,answers=[],current=null,interval,phase='home',version=0,stopping=false,localOK=true
const completed=new Set()
try{for(let i=0;i<20;i++)if(localStorage.getItem('bk-speaking-v1-'+i)==='yes')completed.add(i)}catch{localOK=false}
function pop(html){
 modal.innerHTML='<button id="close" class="plain close" aria-label="Đóng">'+icon('xmark')+'</button>'+html
 bind('close',()=>modal.close());if(!modal.open)modal.showModal()
}
modal.onclick=e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}}
function profile(){
 pop('<span class="avatar"></span><h2>Bao Kout - English</h2><p>IELTS 8.0<br>Cử nhân Ngôn ngữ Anh</p><p>Mình làm bộ đề này để bạn có thể tự luyện trả lời, nghe lại và biết lần sau cần sửa gì.</p>'+link+'')
}
function reset(){
 version++;session++;clearInterval(interval);mute();closeMic();worker?.terminate();worker=null;jobs.clear();failed=false
 answers.forEach(a=>{if(a?.url)URL.revokeObjectURL(a.url)})
 current=null;answers=[];testNo=-1;phase='home';stopping=false
}
function home(){
 modal.close();reset();scrollTo(0,0)
 main.innerHTML=$('hero').innerHTML+'<div class="bar library"><h2>Chọn đề luyện tập</h2><div class="progress"><progress max="20" value="'+completed.size+'"></progress>'+completed.size+'/20 đã xong</div></div><div class="grid">'+tests.map((t,i)=>{
 const done=completed.has(i)
 return '<button data-test="'+i+'" class="test '+(done?'finished':'')+'"><span class="bar"><span class="row"><span class="tile">'+icon(pics[i])+'</span><small>TEST '+num(i+1)+'</small></span>'+(done?'<span class="done" aria-label="Đã hoàn thành">'+icon('circle-check')+'</span>':icon('arrow-right'))+'</span><strong lang="en">'+t.title+'</strong></button>'
 }).join('')+'</div><div class="bar foot"><p>Đề mô phỏng do Bảo Kout biên soạn. '+(localOK?'Dấu hoàn thành được lưu trên thiết bị này.':'Trình duyệt đã chặn lưu tiến độ.')+'</p><button class="plain" id="info">Giới thiệu & nguồn '+icon('arrow-right')+'</button></div>'
 main.querySelectorAll('[data-test]').forEach(b=>b.onclick=()=>choose(+b.dataset.test));bind('info',profile)
}
function exit(){
 if(phase==='home')return
 if(!current&&!answers.length){home();return}
 pop('<h2>Về trang chủ?</h2><p>Bản ghi và transcript của phiên này sẽ bị xoá. Hãy lưu bài trước khi rời trang.</p><div class="actions">'+button('stay','Ở lại')+button('leave','Về trang chủ','','primary')+'</div>')
 bind('stay',()=>modal.close());bind('leave',home)
}
bind('brand',exit);bind('profile',profile)
window.onbeforeunload=e=>{if(answers.length||current){e.preventDefault();e.returnValue=''}}
function page(html){
 main.innerHTML='<div class="stage"><div class="bar trail">'+button('back','Trang chủ','arrow-left','plain')+'<b>Mock Test '+num(testNo+1)+'</b></div><section class="sheet">'+html+'<div id="alert" role="alert" hidden></div></section></div>'
 bind('back',exit);scrollTo(0,0)
}
function alertBox(s=''){const el=$('alert');if(el){el.hidden=!s;el.textContent=s;el.className='warn'}}
function choose(n){
 testNo=n;test=tests[n];index=0;phase='intro'
 if(!packs.has(n))packs.set(n,import('./audio/test'+(n+1)+'.js').then(m=>m.default).catch(()=>null))
 page('<small>MOCK TEST '+num(n+1)+' · 15 LƯỢT NÓI</small><h2>'+test.title+'</h2><div class="panel">'+wave+'<b id="welcome">Welcome to your speaking test</b></div><p>Cho phép dùng micro khi bấm Ready. Micro bật trong buổi luyện, chỉ phần trả lời được ghi lại.</p><p class="hint">Whisper chạy trên thiết bị, tải khoảng 53 MB lần đầu. Giữ màn hình mở trong lúc luyện. Bản ghi và chữ chỉ giữ trong phiên. Chỉ văn bản được sao chép khi bạn chọn.</p><div class="actions">'+button('replay','Nghe lại','rotate-right')+button('ready','Ready','check','accent')+'</div>')
 const welcome=()=>play(['v0'],()=>{$('welcome').textContent='Are you ready?'},()=>alertBox('Bấm Nghe lại để phát lời chào. Nếu vẫn lỗi, kiểm tra tệp audio.'))
 bind('replay',welcome);welcome()
 bind('ready',async()=>{
 const sid=session;mute();alertBox();$('ready').disabled=$('replay').disabled=true
 try{await microphone()}catch{
 if(sid!==session)return
 closeMic();alertBox('Không mở được micro. Hãy dùng HTTPS hoặc localhost, cho phép micro rồi bấm Ready lại.')
 $('ready').disabled=$('replay').disabled=false;return
 }
 if(sid===session)question(true)
 })
}
function part(i){return i<9?'Part 1':i<11?'Part 2':'Part 3'}
function label(i){return i<9?'Topic '+(Math.floor(i/3)+1)+' · Question '+(i%3+1):i===9?'Long turn':i===10?'Follow-up':'Question '+(i-10)}
function cue(){return '<div class="cue" lang="en"><h3>'+test.cue[0]+'</h3><p>You should say</p><ul>'+test.cue.slice(1,4).map(s=>'<li>'+s+'</li>').join('')+'</ul><strong>'+test.cue[4]+'</strong></div>'}
function frame(middle){
 clearInterval(interval);mute();version++
 page('<div class="bar"><b>'+part(index)+' · '+label(index)+'</b><span>'+(index+1)+' / 15</span></div><progress max="15" value="'+(index+1)+'"></progress><div class="panel" id="panel">'+middle+'</div><div id="status" class="status" role="status"></div><div id="tools" class="actions"></div><div id="take" class="listenback"></div>')
}
const statusMsg=s=>{$('status').textContent=s}
function enableReveal(){
 if(!$('words'))return
 const label=()=>$('words').hidden?icon('eye')+'Hiện câu hỏi':icon('eye-slash')+'Ẩn câu hỏi'
 if(!$('reveal'))$('tools').insertAdjacentHTML('afterbegin',button('reveal',label()))
 bind('reveal',()=>{$('words').hidden=!$('words').hidden;$('reveal').innerHTML=label()})
}
function question(first=false){
 if(index===9){pen();return}
 phase='question';frame(wave+'<h2 id="words" hidden lang="en">'+test.qs[index]+'</h2>')
 $('tools').innerHTML=button('replay','Nghe lại','rotate-right')+button('reveal','Hiện câu hỏi','eye')+button('record','Ghi âm','microphone','accent')
 enableReveal()
 const ask=keys=>{
 alertBox();statusMsg('Đang nghe câu hỏi');$('record').disabled=true
 play(keys,()=>{statusMsg('Đến lượt bạn');$('record').disabled=false},()=>{alertBox('Không phát được audio. Bấm Nghe lại hoặc Hiện câu hỏi.');$('record').disabled=false})
 }
 bind('record',begin);bind('replay',()=>ask([index]))
 ask([...(first?['v1']:index===11?['v4']:[]),index])
}
function pen(){
 phase='pen';frame('<small>PART 2</small><h2>Do you have a pen and some paper?</h2><p>1 phút chuẩn bị · 2 phút trình bày</p>')
 $('tools').innerHTML=button('replay','Nghe lại','rotate-right')+button('yes','Yes, I have','check','accent')
 const introduction=()=>play(['v2'],null,()=>alertBox('Bạn có thể đọc hướng dẫn trên màn hình.'))
 bind('replay',introduction);introduction()
 bind('yes',prepare)
}
function countdown(n,done){
 const until=performance.now()+n*1000
 $('clock').textContent=time(n)
 clearInterval(interval)
 interval=setInterval(()=>{
 const left=Math.max(0,Math.ceil((until-performance.now())/1000))
 $('clock').textContent=time(left)
 if(!left){clearInterval(interval);done()}
 },150)
}
function prepare(){
 phase='preparing';frame(cue())
 const present=()=>{
 clearInterval(interval);mute()
 $('tools').innerHTML=button('replay','Nghe lại đề','rotate-right')
 bind('replay',present);statusMsg('Đang nghe đề bài')
 play([9],()=>{
 $('status').innerHTML='Chuẩn bị · <span class="clock" id="clock"></span><div class="muted">Hết giờ, micro tự ghi sau hiệu lệnh.</div>'
 $('tools').innerHTML=button('early','Bắt đầu sớm','microphone','accent')
 bind('early',turn);countdown(60,turn)
 },()=>{alertBox('Không phát được đề. Bạn có thể bắt đầu sau khi đọc thẻ.');$('tools').insertAdjacentHTML('beforeend',button('early','Bắt đầu'));bind('early',turn)})
 }
 present()
}
function turn(){
 clearInterval(interval);$('tools').innerHTML='';statusMsg('Chuẩn bị nói…')
 play(['ding','v3'],begin,()=>{statusMsg('Bấm để bắt đầu 2 phút');$('tools').innerHTML=button('go','Ghi âm','microphone','accent');bind('go',begin)})
}
async function begin(){
 if(current||stopping)return
 const v=++version;mute();alertBox()
 $('take').innerHTML='';$('tools').innerHTML='';statusMsg('Đang mở micro…')
 try{await microphone();if(ctx.state!=='running')throw Error()}catch{
 if(v!==version)return
 statusMsg('Kiểm tra quyền micro rồi thử lại.');$('tools').innerHTML=button('go','Thử lại','microphone');bind('go',begin);return
 }
 if(v!==version)return
 current={samples:[],offset:0,peak:0,num:0,phase:0,total:0,text:'',edited:false,pending:0}
 phase='record';$('status').innerHTML='<div class="meter"><div id="level"></div></div><span id="live">Chuẩn bị…</span>'
 $('tools').innerHTML=button('stop','Dừng','stop','stopbtn');$('stop').disabled=true;enableReveal()
 bind('stop',()=>stopRecording())
 setTimeout(()=>{
 if(v!==version||!current||stopping)return
 $('stop').disabled=false
 $('live').innerHTML='<span class="rec">Đang ghi · Nói ngay</span> <span class="clock rec" id="clock">00:00</span>'
 if(index===9)countdown(120,()=>stopRecording())
 else{const start=performance.now();interval=setInterval(()=>{$('clock').textContent=time(Math.floor((performance.now()-start)/1000))},250)}
 },420)
}
async function stopRecording(interrupted=false){
 if(!current||stopping)return
 const v=version;stopping=true;clearInterval(interval);$('stop').disabled=true;statusMsg('Đang lưu…')
 await new Promise(r=>setTimeout(r,520))
 if(v!==version)return
 const a=current;current=null;stopping=false;phase='saved'
 if(a.samples.length>=6500&&a.peak>.0002){
 dispatch(a,true);a.url=wav(a)
 if(answers[index])URL.revokeObjectURL(answers[index].url)
 answers[index]=a
 if(interrupted||a.peak<.01)alertBox('Âm lượng nhỏ hoặc micro bị ngắt. Hãy nghe lại trước khi tiếp tục.')
 }else alertBox('Chưa thu được tiếng. Hãy kiểm tra micro và ghi lại.'+(answers[index]?' Bản trước vẫn còn.':''))
 const saved=answers[index]
 $('take').innerHTML=saved?'<audio controls playsinline src="'+saved.url+'"></audio>':''
 $('tools').innerHTML=button('replay','Nghe đề','volume-high')+button('again','Ghi lại','rotate-right')+(saved?button('next',index===14?'Hoàn tất':'Tiếp theo','arrow-right','accent'):'')
 bind('replay',()=>play([index],null,()=>alertBox('Không phát được câu hỏi.')))
 enableReveal();bind('again',begin)
 if(saved){
 $('take').querySelector('audio').onplay=()=>{audioToken++;if(playing){playing.stop();playing=null}document.body.classList.remove('talking')}
 bind('next',()=>{mute();if(index===14)finish();else{index++;question()}})
 }
 refreshText()
}
function refreshText(){
 if(phase==='saved'){
 const a=answers[index];statusMsg(!a?'Chưa có bản ghi':a.pending?'Đã lưu · Đang chuyển thành chữ':a.text?'Đã lưu bản ghi và transcript':'Đã lưu âm thanh · Kiểm tra chữ ở cuối bài')
 }
 if(phase!=='review')return
 let pending=0,empty=0
 answers.forEach((a,i)=>{
 const field=$('answer'+i)
 if(!a.edited&&field.value!==a.text)field.value=a.text
 if(a.pending&&!a.edited)pending++
 else if(!a.text.trim())empty++
 $('info'+i).textContent=a.edited?'Đã chỉnh':a.pending?'Đang chép lời…':a.issue||!a.text?'Cần kiểm tra':'Bản chép tự động'
 })
 $('summary').textContent=(pending?'Đang chép lời '+pending+' câu. ':'')+(empty?empty+' câu thiếu chữ. ':'')+(pending||empty?'Nghe lại và điền phần còn thiếu.':'Kiểm tra tên riêng, số và từ nghe nhầm trước khi sao chép.')
 $('copy').disabled=!!pending
}
function finish(){
 phase='review';closeMic();completed.add(testNo)
 try{localStorage.setItem('bk-speaking-v1-'+testNo,'yes')}catch{localOK=false}
 page('<small>MOCK TEST '+num(testNo+1)+' · 15/15</small><h2>Hoàn thành bài nói</h2><p id="summary"></p><div class="actions">'+button('copy','Sao chép bài & prompt','copy','accent')+'</div><p class="hint">Dán vào ChatGPT cá nhân để yêu cầu chấm và xuất PDF. Chỉ gửi câu hỏi, thời lượng, transcript và hướng dẫn chấm. Không gửi âm thanh.</p><div id="copied" role="status"></div>'+button('return','Về trang chủ','arrow-left','plain'))
 if(!localOK)alertBox('Trình duyệt không lưu được dấu hoàn thành.')
 bind('return',exit);bind('copy',copyReport)
 const list=document.createElement('div');list.className='stage review'
 list.innerHTML='<h2>Nghe lại và chỉnh lời</h2><p class="hint">Chỉ sửa những chỗ máy chép sai. Giữ nguyên cách nói và lỗi thật của bạn. Tải lại trang sẽ xoá bài.</p>'+answers.map((a,i)=>'<article><div class="bar"><small>'+part(i).toUpperCase()+' · '+num(i+1)+' / 15</small>'+button('ask'+i,'Nghe đề','volume-high','plain')+'</div>'+(i===9?cue():'<h3 lang="en">'+test.qs[i]+'</h3>')+'<audio controls preload="metadata" src="'+a.url+'"></audio><label for="answer'+i+'"><span id="info'+i+'"></span> · '+a.seconds+'s</label><textarea lang="en" spellcheck="false" id="answer'+i+'" rows="'+(i===9?8:3)+'" placeholder="Nghe bản ghi và nhập lời bạn đã nói…"></textarea></article>').join('')+'<div class="row bottom">'+button('up','Về phần sao chép','copy')+'</div>'
 main.append(list)
 bind('up',()=>scrollTo(0,0))
 answers.forEach((a,i)=>{
 bind('ask'+i,()=>play([i],null,()=>alertBox('Không phát được đề.')))
 $('answer'+i).oninput=e=>{a.text=e.target.value;a.edited=true;$('copied').textContent='';refreshText()}
 })
 list.querySelectorAll('audio').forEach(el=>el.onplay=()=>{
 ++audioToken;if(playing){playing.stop();playing=null}
 document.querySelectorAll('audio').forEach(other=>{if(other!==el)other.pause()})
 })
 refreshText()
 play(['v5'])
 pop('<span class="avatar"></span><h2>Bạn đã hoàn thành Test '+num(testNo+1)+'!</h2><p>Đăng ký kênh để luyện nói và học thêm cách diễn đạt tự nhiên cùng thầy Bảo.</p>'+link+'<div>'+button('review','Xem lại bài của mình','headphones','plain')+'</div>')
 bind('review',()=>modal.close())
}
async function copyReport(){
 const prompt=makeReport(testNo,test,answers)
 try{await navigator.clipboard.writeText(prompt)}catch{
 const field=document.createElement('textarea');field.value=prompt;document.body.append(field);field.select()
 let ok=false;try{ok=document.execCommand('copy')}catch{}field.remove()
 if(!ok){pop('<h2>Sao chép thủ công</h2><p>Trình duyệt chặn khay nhớ tạm. Chọn tất cả và sao chép.</p><textarea id="manual" rows="9" readonly></textarea>');$('manual').value=prompt;$('manual').select();return}
 }
 $('copied').innerHTML='Đã sao chép 15 lượt trả lời. <a href="https://chatgpt.com/" target="_blank" rel="noopener">Mở ChatGPT</a>'
}
home()
