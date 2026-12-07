const tg = window.Telegram?.WebApp;
try { tg?.ready(); tg?.expand(); tg?.setHeaderColor('#d8d8d8'); tg?.setBackgroundColor('#d8d8d8'); } catch {}
const app = document.querySelector('#app');
let questions=[], answers=[], screen='home', index=0, editing=false, sending=false;
const clipsByNomination = new Map([
 [4, [
  {name:'Даниил Конюшевский',src:'videos/01-kony.mp4'},
  {name:'Тимофей Шевченко',src:'videos/02-shevchenko.mp4'},
  {name:'Тимур Юревич',src:'videos/03-timur.mp4'},
  {name:'Даниил Погребнев',src:'videos/04-pogrebnev.mp4'},
  {name:'Марк Статкевич',src:'videos/05-mark-dec07.mp4'},
  {name:'Стас Юревич',src:'videos/06-stas-yurevich.mp4'}
 ]],
 [8, [
  {name:'Станислав Юревич',src:'videos/otkat/01-yurevich.mp4'},
  {name:'Даниил Погребнев',src:'videos/otkat/02-pogrebnev.mp4'},
  {name:'Артем Гуляев',src:'videos/otkat/03-gulyaev.mp4'},
  {name:'Марк Статкевич',src:'videos/otkat/04-statkevich.mp4'}
 ]]
]);
const playbackByNomination = new Map();
for (const [nomination, clips] of clipsByNomination) {
 playbackByNomination.set(nomination, {index:0, finished:false, watched:clips.map(()=>false)});
}
const zavozDescriptions = new Map([
 ['Станислав Юревич', 'Легендарное появление в школе в легинсах'],
 ['Ярослав Мойсишин', 'Резко стал оффником'],
 ['Тимур Юревич', 'Случайно на лестнице послал учителя, думая, что это школьница'],
 ['Статкевич Марк', 'Свиной еблет любавы'],
 ['Тумаш Артем', 'выебан в коч-комнате']
]);
const expandedDescriptions = new Set();
const ballotVersion = 6;
const draftKey = `slay-vote-v${ballotVersion}`;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>String(n).padStart(2,'0');
function save(){try{sessionStorage.setItem(draftKey,JSON.stringify(answers))}catch{}}
function toast(text){const el=document.querySelector('#toast');el.textContent=text;el.style.display='block';setTimeout(()=>el.style.display='none',5000)}
function go(s){screen=s;render();window.scrollTo({top:0,behavior:'instant'})}
function complete(){return questions.every((q,i)=>Number.isInteger(answers[i])&&answers[i]>=0&&answers[i]<q.options.length)}
function renderClips(clips, playback){
 const clipIndex = playback.index;
 const clip = clips[clipIndex];
 app.innerHTML=`<div class="question-top"><span class="eyebrow">НОМИНАЦИЯ ${num(index+1)} / ${num(questions.length)}</span><span class="eyebrow">ВИДЕО ${clipIndex+1} / ${clips.length}</span></div><section class="voting clip-stage"><div class="question-aside"><span class="eyebrow">SLAY / ВЫБОР ГОДА</span><h1>${esc(questions[index].text)}</h1><p class="hint">Посмотрите видео по очереди.<br>Затем выберите номинанта.</p></div><div><p class="clip-name">${esc(clip.name)}</p><video id="nomination-video" class="nomination-video" src="${clip.src}" controls playsinline preload="metadata" aria-label="Видео: ${esc(clip.name)}"></video><p id="clip-status" class="hint" role="status">${playback.watched[clipIndex]?'Видео просмотрено. Можно продолжить.':'Нажмите воспроизведение. После окончания видео станет доступен следующий шаг.'}</p><button class="text-btn" id="retry-video" hidden>Загрузить видео заново</button><div class="controls"><button class="text-btn" id="clip-back">← Назад</button><button class="primary" id="clip-next" ${playback.watched[clipIndex]?'':'disabled'}><span>${clipIndex===clips.length-1?'К вариантам ответа':'Следующее видео'}</span></button></div></div></section>`;
 const video=document.querySelector('#nomination-video');
 const next=document.querySelector('#clip-next');
 video.onended=()=>{playback.watched[clipIndex]=true;next.disabled=false;document.querySelector('#clip-status').textContent='Видео просмотрено. Можно продолжить.'};
 video.onerror=()=>{document.querySelector('#clip-status').textContent='Не удалось загрузить видео. Проверьте подключение и попробуйте снова.';document.querySelector('#retry-video').hidden=false};
 document.querySelector('#retry-video').onclick=()=>{video.load();document.querySelector('#retry-video').hidden=true;document.querySelector('#clip-status').textContent='Нажмите воспроизведение.'};
 document.querySelector('#clip-back').onclick=()=>{if (clipIndex > 0) {
  playback.index--;
  go('vote');
 } else if (editing) {
  editing = false;
  go('review');
 } else {
  index--;
  go('vote');
 }};
 next.onclick=()=>{if (!playback.watched[clipIndex]) return;
 if (clipIndex + 1 < clips.length) playback.index++;
 else playback.finished = true;
 go('vote');};
}
function renderOption(question, name, choice) {
 const selected = answers[index] === choice;
 const button = `<button type="button" class="option ${selected ? 'selected' : ''}" data-choice="${choice}" aria-pressed="${selected}"><span class="index">${num(choice+1)}</span><span class="name">${esc(name)}</span><span class="radio" aria-hidden="true"></span></button>`;
 const description = question.text === 'Завоз Года' && zavozDescriptions.get(name);
 if (!description) return button;

 const expanded = expandedDescriptions.has(choice);
 const descriptionId = `zavoz-description-${choice}`;
 return `<div class="option-with-description">
  <div class="option-heading${selected ? ' selected' : ''}">
   ${button}
   <button type="button" class="description-toggle" data-description="${choice}" aria-label="Пояснение: ${esc(name)}" aria-expanded="${expanded}" aria-controls="${descriptionId}"></button>
  </div>
  <p class="option-description" id="${descriptionId}"${expanded ? '' : ' hidden'}>${esc(description)}</p>
 </div>`;
}

function toggleDescription(button) {
 const choice = Number(button.dataset.description);
 const expanded = !expandedDescriptions.has(choice);
 if (expanded) expandedDescriptions.add(choice);
 else expandedDescriptions.delete(choice);
 button.setAttribute('aria-expanded', String(expanded));
 document.getElementById(button.getAttribute('aria-controls')).hidden = !expanded;
}

function render(){
 document.querySelector('#nomination-video')?.pause?.();
 const playback = playbackByNomination.get(index);
 if (screen === 'vote' && playback && !playback.finished) {
  renderClips(clipsByNomination.get(index), playback);
  return;
 }

 if(screen==='home'){
 app.innerHTML=`<section class="hero"><div class="hero-side"><span class="year">2026</span><p>Люди, моменты и фразы,<br>которые сделали этот год.</p></div><div class="hero-sculpture" aria-hidden="true"><img src="assets/form-sculpture.png" alt="" width="1024" height="1536" fetchpriority="high"></div><div class="hero-sculpture hero-sculpture-front" aria-hidden="true"><img src="assets/form-sculpture.png" alt="" width="1024" height="1536"></div><div class="hero-copy"><h1>ГОЛОСО<wbr>ВАНИЕ</h1><p class="intro">Белла Порч - Братан Коч</p><button class="primary" id="begin"><span>${answers.some(Number.isInteger)?'Продолжить голосование':'Начать Голосование'}</span></button><p class="privacy">После отправки организатор получит ваши ответы, имя и Telegram ID. Один выбор в каждой номинации.</p></div></section><section class="directory" aria-label="Номинации">${questions.map((q,i)=>`<div class="tile"><span>${num(i+1)}</span><strong>${esc(q.text)}</strong></div>`).join('')}</section>`;
 document.querySelector('#begin').onclick=()=>{index=answers.findIndex(a=>!Number.isInteger(a));if(index<0||index>=questions.length)index=0;go(complete()?'review':'vote')};
 }else if(screen==='vote'){
 const q=questions[index];
 app.innerHTML=`<div class="question-top"><span class="eyebrow">НОМИНАЦИЯ ${num(index+1)} / ${num(questions.length)}</span><div class="progress" aria-label="Вопрос ${index+1} из ${questions.length}">${questions.map((_,i)=>`<i class="${i<=index?'done':''}"></i>`).join('')}</div></div><section class="voting"><div class="question-aside"><div class="number">${num(index+1)}</div><span class="eyebrow">SLAY / ВЫБОР ГОДА</span><h1>${esc(q.text)}</h1><p class="hint">Один голос. Один номинант.<br>Выберите свой вариант.</p></div><div><div class="options" role="group" aria-label="${esc(q.text)}">${q.options.map((name, choice) => renderOption(q, name, choice)).join('')}</div><div class="controls"><button class="text-btn" id="back">← Назад</button><button class="primary" id="next" ${!Number.isInteger(answers[index])?'disabled':''}><span>${editing?'Сохранить выбор':index===questions.length-1?'Проверить ответы':'Следующая номинация'}</span></button></div></div></section>`;
 document.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{const y=window.scrollY;answers[index]=Number(b.dataset.choice);save();try{tg?.HapticFeedback?.selectionChanged()}catch{}render();window.scrollTo(0,y)});
 document.querySelectorAll('[data-description]').forEach(button => {
  button.onclick = () => toggleDescription(button);
 });
 document.querySelector('#back').onclick=()=>{if(editing){editing=false;go('review')}else if(index){index--;go('vote')}else go('home')};
 document.querySelector('#next').onclick=()=>{if(editing){editing=false;go('review')}else if(index===questions.length-1)go('review');else{index++;go('vote')}};
 }else if(screen==='review'){
 app.innerHTML=`<section class="review"><span class="eyebrow">ФИНАЛЬНЫЙ ШТРИХ / ${num(questions.length)} ИЗ ${num(questions.length)}</span><h1 class="review-title">Ваш голос.<br>Ваши номинанты.</h1><p class="hint">Проверьте выбор перед отправкой.</p><div class="review-list">${questions.map((q,i)=>`<div class="review-row"><span class="n">${num(i+1)}</span><div><small>${esc(q.text)}</small><strong>${esc(q.options[answers[i]]??'Не выбран')}</strong></div><button class="text-btn" data-edit="${i}">Изменить</button></div>`).join('')}</div><p class="privacy">Ваши ответы, имя и Telegram ID будут отправлены организатору голосования.</p><button id="submit" class="primary" ${!complete()||sending?'disabled':''}><span>${sending?'Передаём в Telegram…':'Отправить мой голос'}</span></button><p class="preview-note">${tg&&tg.platform!=='unknown'?'После отправки приложение закроется. Бот подтвердит получение в чате.':'Вы в режиме просмотра. Для отправки откройте приложение через кнопку «Открыть голосование» в боте.'}</p></section>`;
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{index=Number(b.dataset.edit);editing=true;go('vote')});
 document.querySelector('#submit').onclick=()=>{if(!complete())return;if(!tg||tg.platform==='unknown'){toast('Откройте @slay2026vote_bot и нажмите «Открыть голосование».');return}try{sending=true;render();tg.sendData(JSON.stringify({version:ballotVersion,answers}));setTimeout(()=>{sending=false;render()},6000)}catch{sending=false;render();toast('Не удалось передать голос. Попробуйте ещё раз через бота.')}};
 }
}
document.querySelector('.brand').onclick=e=>{e.preventDefault();editing=false;go('home')};
fetch(`questions.v${ballotVersion}.json`).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{questions=data;answers=Array(questions.length).fill(null);try{const draft=JSON.parse(sessionStorage.getItem(draftKey) ?? sessionStorage.getItem('slay-vote-v5') ?? sessionStorage.getItem('slay-vote-v4'));if(Array.isArray(draft))questions.forEach((q,i)=>{if(Number.isInteger(draft[i])&&draft[i]>=0&&draft[i]<q.options.length)answers[i]=draft[i]})}catch{}render()}).catch(()=>{app.innerHTML='<section class="empty"><h1>Нет связи.</h1><p>Не удалось загрузить номинации. Проверьте подключение и откройте приложение снова.</p><button class="primary" onclick="location.reload()">Попробовать ещё раз</button></section>'});
