const $ = id => document.getElementById(id);
const state = {src:null,dst:null,files:[],filtered:[],index:0,auto:true,recorder:null,stream:null,chunks:[],recordTimer:null,recordStarted:0,recordLimit:0,modalTarget:null,modalPath:"",busy:false};
const audio = $('audioPlayer');

// Układ mobilny można włączyć ręcznie także na komputerze (np. do testowania).
const phoneMode = $('phoneMode');
const toggleFiles = $('toggleFiles');
function setPhoneMode(enabled){
 document.body.classList.toggle('mobile-mode', enabled);
 phoneMode?.setAttribute('aria-pressed', String(enabled));
 if(phoneMode) phoneMode.textContent = enabled ? '🖥 Tryb komputerowy' : '📱 Tryb telefonu';
 if(toggleFiles) toggleFiles.hidden = !enabled && window.matchMedia('(min-width: 701px)').matches;
 try{localStorage.setItem('oggPhoneMode', enabled ? '1' : '0')}catch(e){}
}
let savedPhoneMode = window.matchMedia('(max-width: 700px)').matches;
try{const saved=localStorage.getItem('oggPhoneMode');if(saved!==null)savedPhoneMode=saved==='1'}catch(e){}
setPhoneMode(savedPhoneMode);
phoneMode?.addEventListener('click',()=>setPhoneMode(!document.body.classList.contains('mobile-mode')));
toggleFiles?.addEventListener('click',()=>{
 const collapsed=document.body.classList.toggle('files-collapsed');
 toggleFiles.textContent=collapsed?'Pokaż listę':'Zwiń listę';
 toggleFiles.setAttribute('aria-expanded',String(!collapsed));
});

function setStatus(message, bad=false){$('status').textContent=message;$('status').style.color=bad?'#ff8585':'var(--muted)'}
function current(){return state.filtered[state.index]||null}
function collapseMobileFileList(){
 if(document.body.classList.contains('mobile-mode') || window.matchMedia('(max-width: 700px)').matches){
  document.body.classList.add('files-collapsed');
  if(toggleFiles){toggleFiles.hidden=false;toggleFiles.textContent='Pokaż listę';toggleFiles.setAttribute('aria-expanded','false')}
 }
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function formatTime(s){if(!Number.isFinite(s))return '–';return `${s.toFixed(2)} s`}
function apiAudio(kind,path){return `/api/audio?src=${encodeURIComponent(state.src)}&dst=${encodeURIComponent(state.dst)}&kind=${kind}&path=${encodeURIComponent(path)}`}

async function loadFiles(keepPath=null){
 if(!state.src||!state.dst)return;
 try{
  const r=await fetch(`/api/files?src=${encodeURIComponent(state.src)}&dst=${encodeURIComponent(state.dst)}`);const data=await r.json();if(!r.ok)throw new Error(data.detail||'Błąd listy plików');
  state.files=data.files;applyFilter(keepPath);$('progressPanel').classList.remove('hidden');$('progressText').textContent=`${data.done} / ${data.total} (${data.percent.toFixed(0)}%)`;$('progressFill').style.width=`${data.percent}%`;
 }catch(e){setStatus(e.message,true)}
}
function applyFilter(keepPath=null){
 const q=$('search').value.trim().toLowerCase();state.filtered=state.files.filter(f=>!q||f.path.toLowerCase().includes(q));
 let idx=keepPath?state.filtered.findIndex(f=>f.path===keepPath):-1;if(idx<0)idx=Math.min(state.index,Math.max(0,state.filtered.length-1));state.index=idx;
 renderList();if(state.filtered.length)selectIndex(state.index,false);else clearSelected();
}
function renderList(){
 $('listTitle').textContent=`Pliki OGG (${state.filtered.length}/${state.files.length})`;
 const list=$('fileList');list.innerHTML='';
 if(!state.filtered.length){list.innerHTML='<div class="empty">Brak plików pasujących do wyszukiwania.</div>';return}
 state.filtered.forEach((f,i)=>{const b=document.createElement('button');b.className='file-item'+(f.recorded?' done':'')+(i===state.index?' selected':'');b.innerHTML=`<span class="${f.recorded?'check':''}">${f.recorded?'✓':'♪'}</span><span class="filename" title="${escapeHtml(f.path)}">${escapeHtml(f.path)}</span><span class="muted">${f.duration?f.duration.toFixed(1)+'s':''}</span>`;b.onclick=()=>selectIndex(i,true);list.appendChild(b)});
}
function clearSelected(){$('fileCounter').textContent='Plik 0 z 0';$('fileName').textContent='Nie wybrano pliku';$('fileInfo').textContent='Czas: –';$('recordedBadge').textContent='Nieznany status';$('recordedBadge').className='badge muted-badge';drawWave(null)}
async function selectIndex(i,redraw=true){if(!state.filtered.length)return;state.index=Math.max(0,Math.min(i,state.filtered.length-1));const f=current();collapseMobileFileList();$('fileCounter').textContent=`Plik ${state.index+1} z ${state.filtered.length}`;$('fileName').textContent=f.path;$('fileInfo').textContent=`Czas oryginału: ${formatTime(f.duration)}`;$('durationInfo').textContent=`${state.auto?'Auto':'Oryginał'}: ${f.duration?f.duration.toFixed(1):'–'} s`;
 if(state.auto&&f.duration){$('duration').value=f.duration.toFixed(1)}
 $('duration').disabled=state.auto;$('recordedBadge').textContent=f.recorded?'✓ Nagrany':'Nie nagrano';$('recordedBadge').className='badge '+(f.recorded?'done-badge':'muted-badge');$('deleteRecorded').disabled=!f.recorded||state.busy;renderList();
 try{const response=await fetch(apiAudio('source',f.path));if(!response.ok)throw new Error('Nie można pobrać pliku źródłowego');const blob=await response.blob();const ctx=new (window.AudioContext||window.webkitAudioContext)();const buf=await ctx.decodeAudioData(await blob.arrayBuffer());drawWave(buf);ctx.close()}catch(e){drawWave(null);setStatus('Nie udało się wyświetlić waveformu: '+e.message,true)}
}
function drawWave(buffer){const c=$('waveform'),ctx=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight,dpr=window.devicePixelRatio||1;c.width=w*dpr;c.height=h*dpr;ctx.scale(dpr,dpr);ctx.fillStyle='#111720';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#00df86';ctx.lineWidth=1;ctx.beginPath();if(buffer){const data=buffer.getChannelData(0),step=Math.max(1,Math.floor(data.length/w)),mid=h/2;for(let x=0;x<w;x++){let min=1,max=-1;for(let j=0;j<step&&x*step+j<data.length;j++){const v=data[x*step+j];min=Math.min(min,v);max=Math.max(max,v)}ctx.moveTo(x,mid+min*mid*.9);ctx.lineTo(x,mid+max*mid*.9)}}else{ctx.moveTo(0,h/2);ctx.lineTo(w,h/2)}ctx.stroke();ctx.strokeStyle='#35404d';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke()}
window.addEventListener('resize',()=>{if(current())selectIndex(state.index,false)});

async function play(kind){const f=current();if(!f)return;if(kind==='recorded'&&!f.recorded){setStatus('Nie ma jeszcze nagrania dla tego pliku.',true);return}audio.pause();audio.src=apiAudio(kind,f.path);try{await audio.play();setStatus(kind==='source'?'Odtwarzanie oryginału…':'Odtwarzanie nagrania…')}catch(e){setStatus('Nie udało się odtworzyć pliku: '+e.message,true)}}
$('playSource').onclick=()=>play('source');$('playRecorded').onclick=()=>play('recorded');$('stopPlayback').onclick=()=>{audio.pause();audio.currentTime=0;setStatus('Odtwarzanie zatrzymane.')};
$('deleteRecorded').onclick=async()=>{
 const f=current();if(!f?.recorded||state.busy)return;
 if(!confirm(`Czy na pewno usunąć Twoje nagranie\n${f.path}?\n\nOryginalny plik źródłowy pozostanie bez zmian.`))return;
 $('deleteRecorded').disabled=true;
 try{
  audio.pause();audio.removeAttribute('src');audio.load();
  const url=`/api/recording?src=${encodeURIComponent(state.src)}&dst=${encodeURIComponent(state.dst)}&path=${encodeURIComponent(f.path)}`;
  const r=await fetch(url,{method:'DELETE'});const data=await r.json();if(!r.ok)throw new Error(data.detail||'Nie udało się usunąć nagrania');
  setStatus(`Usunięto Twoje nagranie: ${f.path}`);await loadFiles(f.path);
 }catch(e){setStatus('Błąd usuwania: '+e.message,true);$('deleteRecorded').disabled=!current()?.recorded}
};
$('autoBtn').onclick=()=>{state.auto=!state.auto;$('autoBtn').classList.toggle('active',state.auto);$('autoBtn').textContent=state.auto?'🔁 Auto':'🔁 Ręczny';$('duration').disabled=state.auto;const f=current();if(state.auto&&f?.duration)$('duration').value=f.duration.toFixed(1);$('durationInfo').textContent=f?`${state.auto?'Auto':'Ręczny'}: ${(state.auto?f.duration:Number($('duration').value)).toFixed(1)} s`:''};
$('duration').oninput=()=>{if(!state.auto)$('durationInfo').textContent=`Ręczny: ${Number($('duration').value||0).toFixed(1)} s`};

async function startRecording(){
 const f=current();if(!f)return;if(state.busy)return;
 if(!state.dst){setStatus('Najpierw wybierz folder docelowy.',true);return}
 let duration=state.auto?Number(f.duration):Number($('duration').value);if(!Number.isFinite(duration)||duration<=0){setStatus('Podaj poprawny czas nagrywania.',true);return}
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){setStatus('Ta przeglądarka nie obsługuje nagrywania audio.',true);return}
 try{
  state.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
  const types=['audio/ogg;codecs=opus','audio/webm;codecs=opus','audio/ogg','audio/webm'];const mime=types.find(t=>MediaRecorder.isTypeSupported(t));
  state.recorder=new MediaRecorder(state.stream,mime?{mimeType:mime}:undefined);state.chunks=[];state.recordLimit=duration;state.recordStarted=Date.now();state.busy=true;$('deleteRecorded').disabled=true;
  state.recorder.ondataavailable=e=>{if(e.data&&e.data.size)state.chunks.push(e.data)};
  state.recorder.onstop=()=>finishRecording(f);
  state.recorder.start(250);$('recordBtn').textContent='⏹ ZATRZYMAJ';$('recordBtn').classList.remove('red');$('recordBtn').classList.add('secondary');setStatus('Nagrywanie…');updateRecordProgress();state.recordTimer=setInterval(()=>{const elapsed=(Date.now()-state.recordStarted)/1000;if(elapsed>=duration)stopRecording();else updateRecordProgress()},100);
 }catch(e){cleanupMic();state.busy=false;setStatus('Nie udało się uruchomić mikrofonu: '+e.message,true)}
}
function updateRecordProgress(){const elapsed=(Date.now()-state.recordStarted)/1000;const p=Math.min(100,elapsed/state.recordLimit*100);$('recordFill').style.width=p+'%';$('recordStatus').textContent=`Nagrywanie: ${elapsed.toFixed(1)} / ${state.recordLimit.toFixed(1)} s`}
function stopRecording(){if(state.recorder&&state.recorder.state!=='inactive')state.recorder.stop();if(state.recordTimer)clearInterval(state.recordTimer);state.recordTimer=null}
function cleanupMic(){if(state.stream)state.stream.getTracks().forEach(t=>t.stop());state.stream=null}
async function finishRecording(file){
 if(state.recordTimer)clearInterval(state.recordTimer);state.recordTimer=null;cleanupMic();
 $('recordBtn').disabled=true;$('recordBtn').textContent='Wysyłanie…';
 try{
  const f=file;const mime=state.recorder?.mimeType||state.chunks[0]?.type||'audio/webm';const ext=mime.includes('ogg')?'.ogg':'.webm';const blob=new Blob(state.chunks,{type:mime});if(!blob.size)throw new Error('Nagranie jest puste');
  const form=new FormData();form.append('src',state.src);form.append('dst',state.dst);form.append('path',f.path);form.append('audio',blob,`recording${ext}`);
  const r=await fetch('/api/record',{method:'POST',body:form});const data=await r.json();if(!r.ok)throw new Error(data.detail||'Błąd zapisu');
  setStatus(`Zapisano nagranie: ${f.path}`);$('recordFill').style.width='100%';$('recordStatus').textContent='Zapisano';await loadFiles(f.path);
 }catch(e){setStatus('Błąd zapisu nagrania: '+e.message,true)}finally{state.busy=false;$('deleteRecorded').disabled=!current()?.recorded;$('recordBtn').disabled=false;$('recordBtn').textContent='🎙 NAGRAJ';$('recordBtn').classList.add('red');$('recordBtn').classList.remove('secondary')}
}
$('recordBtn').onclick=()=>state.busy?stopRecording():startRecording();
$('prev').onclick=()=>selectIndex(state.index-1);$('next').onclick=()=>selectIndex(state.index+1);
$('search').oninput=()=>applyFilter();$('clearSearch').onclick=()=>{$('search').value='';applyFilter()};$('refresh').onclick=()=>loadFiles(current()?.path);

function openFolderPicker(target){state.modalTarget=target;state.modalPath='';$('modalTitle').textContent=target==='src'?'Wybierz folder źródłowy na serwerze':'Wybierz folder docelowy na serwerze';$('folderModal').classList.remove('hidden');browseFolder('')}
async function browseFolder(path){try{const r=await fetch('/api/browse?path='+encodeURIComponent(path));const data=await r.json();if(!r.ok)throw new Error(data.detail||'Błąd przeglądania');state.modalPath=data.current;$('currentFolder').textContent='/'+data.current;$('folderList').innerHTML='';const crumbs=[{name:'Serwer',path:''},...data.current.split('/').filter(Boolean).map((part,i,arr)=>({name:part,path:arr.slice(0,i+1).join('/')}))];$('breadcrumbs').innerHTML='';crumbs.forEach(c=>{const b=document.createElement('button');b.textContent=c.name;b.onclick=()=>browseFolder(c.path);$('breadcrumbs').appendChild(b)});if(data.parent!==null){const up=document.createElement('button');up.className='folder-row';up.textContent='⬆ .. (folder wyżej)';up.onclick=()=>browseFolder(data.parent);$('folderList').appendChild(up)}data.directories.forEach(d=>{const b=document.createElement('button');b.className='folder-row';b.innerHTML=`📁 ${escapeHtml(d.name)}`;b.onclick=()=>browseFolder(d.path);$('folderList').appendChild(b)});if(!data.directories.length)$('folderList').innerHTML+='<div class="empty">Brak podfolderów.</div>'}catch(e){setStatus(e.message,true)}}
$('chooseSrc').onclick=()=>openFolderPicker('src');$('chooseDst').onclick=()=>openFolderPicker('dst');$('closeModal').onclick=()=>$('folderModal').classList.add('hidden');$('selectFolder').onclick=async()=>{if(state.modalTarget==='src'){state.src=state.modalPath;$('srcPath').textContent='/'+state.src}else{state.dst=state.modalPath;$('dstPath').textContent='/'+state.dst}$('folderModal').classList.add('hidden');if(state.src&&state.dst){await loadFiles();setStatus(`Załadowano foldery. Znaleziono ${state.files.length} plików OGG.`)}};

(async()=>{try{const r=await fetch('/api/config');const d=await r.json();$('serverBadge').textContent=`Serwer: ${d.root_name}`;if(!d.ffmpeg)setStatus('Uwaga: na serwerze nie wykryto FFmpeg. Do nagrywania w Chrome/Chromium wymagany jest FFmpeg; Firefox może wysyłać OGG bez konwersji.',true)}catch(e){$('serverBadge').textContent='Brak połączenia z serwerem'}})();
