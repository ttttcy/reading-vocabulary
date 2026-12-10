'use strict';

const $ = id => document.getElementById(id);
const groupSize = 8, chapterSize = 10;
const groups = Array.from({length: Math.ceil(VOCAB.length / groupSize)}, (_, i) =>
  VOCAB.slice(i * groupSize, (i + 1) * groupSize));
const chapters = Math.ceil(groups.length / chapterSize);
const progressKey = 'reading-vocabulary.v1.passed';
const roundKey = 'reading-vocabulary.v1.round';
let passed = 0, round = null, chapter = 0;
let composing = false, compositionEnd = -Infinity;
let activeSlot=0, editSlot=null;

function readPassed() {
  try {
    const value = Number(localStorage.getItem(progressKey));
    return Number.isInteger(value) && value >= 0 && value <= groups.length ? value : 0;
  } catch {
    $('save-note').textContent = '当前浏览器无法保存进度。';
    return 0;
  }
}
function savePassed(count) {
  passed = Math.max(count, passed, readPassed());
  try { localStorage.setItem(progressKey, String(passed)); }
  catch { $('save-note').textContent = '当前浏览器无法保存进度。'; }
  updateCount();
}
function updateCount() {
  $('count').textContent = passed + ' / ' + groups.length + ' 组已通过';
}
const num = n => String(n).padStart(2, '0');
function shuffled(size, previous = []) {
  const order = Array.from({length:size}, (_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (size > 1 && order.every((id, i) => id === previous[i])) order.push(order.shift());
  return order;
}
function showDirectory() {
  round = null;
  $('home').hidden = false;
  $('practice').hidden = true;
  document.body.classList.remove('practising');
  updateCount();
  $('total').textContent = VOCAB.length + ' 词 · ' + chapters + ' 大组';
  const next = savedRound()?.index ?? (passed === groups.length ? 0 : passed);
  $('resume-title').textContent = '第 ' + num(next + 1) + ' 小组';
  $('resume-meta').textContent = groups[next].length + ' 题 · 全对过关';
  $('start').textContent = passed === groups.length ? '复习词汇 →' : passed || savedRound() ? '继续练习 →' : '开始练习 →';
  $('total-progress').style.width = (passed / groups.length * 100) + '%';
  $('chapter').value = String(chapter);
  drawCards();
  window.scrollTo(0,0);
}
function drawCards() {
  const cards = [];
  for (let i = chapter * chapterSize; i < Math.min((chapter + 1) * chapterSize, groups.length); i++) {
    const button = document.createElement('button');
    button.disabled = i > passed;
    button.className = 'card' + (i === passed ? ' current' : '');
    const title = document.createElement('strong'), state = document.createElement('small');
    title.textContent = '第 ' + num(i + 1) + ' 小组';
    state.textContent = groups[i].length + ' 词 · ' + (i < passed ? '已通过' : i === passed ? '可练习' : '待解锁');
    button.append(title, state);
    button.onclick = () => startGroup(i);
    cards.push(button);
  }
  $('cards').replaceChildren(...cards);
}

const parts = {'n.':'名词','v.':'动词','adj.':'形容词','adv.':'副词','prep.':'介词','pron.':'代词','conj.':'连词','num.':'数词','art.':'冠词','int.':'感叹词'};
const abbreviation = part => part.slice(0,-1);
const aliases = [
  '住宿 住宿处 住处 住宿设施','入口 入口处','通道 通路','获取 获得 取得 得到','使用权 使用权限','调整 调节 调整一下',
  '审美 美学','美感 审美感 审美情趣','年龄 年纪 岁数','变老 衰老 老去','侵略性 有侵略性 具有侵略性 攻击性 有攻击性 富有攻击性',
  '好斗 喜欢争斗','业余爱好者 业余选手','方法 办法 方式','障碍 障碍物 阻碍','接近 靠近','适应 适应环境','抽象 非具体',
  '反应 回应 反响','影响 作用于','适合 合适 适宜','改变 变化 转变','改编 改写','环境 周围环境','给予 给予某人 提供给',
  '发现 发觉 察觉','保护 防护','保持 维持 保有','保存 保留 留存','迅速 快速 很快','逐渐 渐渐 逐步','通常 一般 通常情况',
  '证明 证实','确定 确认','分析 剖析','统计 统计数据','生产 制造 产出','预测 预报 预判','特性 特征 特点 特质',
  '目标 目的','资源 资材','原因 起因 缘由','结果 后果','差异 差别 不同之处','有害 有害处 有危害性','增加 增多 增长',
  '减少 减小 降低','丰富 丰富多样','精确 准确 精准','复杂 繁复','普通 一般 寻常','罕见 少见 稀有','显著 明显',
  '重要 重大 要紧','潜在 潜藏','可能性 可能','持续 连续 持续不断','开始 开端 起始','变化 改变 转变','结束 终结','收益 收入 进账',
  '农产品 农作物产品 农副产品','费用 花费 开支','利润 盈利 赢利','疾病 病症 疾患','生病 患病','治疗 医治','疲劳 疲惫',
  '激励 鼓励 激发动力','动机 动因','限制 限定','丰富 充足 充裕','发展 发育','生存 存活 活下来','栖息地 生境',
  '物种 物种类别','繁殖 繁育','灭绝 绝种','气候 气候条件','保护区 自然保护区','观点 看法 见解','信念 信仰',
  '容易 易于','困难 艰难','行为 举止','实施 实行 施行 执行','重要性 重要程度','美丽 漂亮','才能 才干 才能本领',
  '拒绝 回绝','寻找 寻求','建议 提议','祖先 祖辈 先祖','农业 耕作业','技术 技艺','污染 沾污','房屋 房子',
  '协作 合作','研究 探究','运输 运送 输送','饥饿 饥饿感','劳动 劳作','使用 利用 运用','理解 领会 懂得','管理 治理'
].map(line=>line.split(' '));
function normalizeMeaning(value, part='') {
  let text=value.normalize('NFKC').trim().replace(/^(?:意思是|释义为|指的是|表示的是)/u,'')
    .replace(/[\p{P}\p{Z}\s]/gu,'');
  if (text.length>2 && !text.endsWith('目的')) text=text.replace(/的$/u,'');
  if (part==='adv.' && text.length>2) text=text.replace(/地$/u,'');
  return text;
}
function matchesMeaning(draft, senses, part='') {
  if (!senses || !draft.trim() || !/\p{Script=Han}/u.test(draft)) return false;
  const accepted=new Set();
  for (const sense of senses.flatMap(sense=>sense.split('／'))) {
    for (const version of [sense,sense.replace(/[（(][^）)]*[）)]/gu,''),sense.replace(/[（()）]/gu,'')]) {
      const key=normalizeMeaning(version,part);
      if (key) accepted.add(key);
    }
  }
  const variants = new Set(accepted);
  for (const list of aliases) if (list.some(t=>accepted.has(t))) for(const t of list) variants.add(t);
  const key=normalizeMeaning(draft,part);
  if (variants.has(key)) return true;
  const answers=draft.split(/[、；;，,／/]/u).map(answer=>normalizeMeaning(answer,part)).filter(Boolean);
  return answers.length>0 && answers.every(answer=>variants.has(answer));
}

function savedRound() {
  try {
    const item=JSON.parse(localStorage.getItem(roundKey));
    if (!item || !Number.isInteger(item.index) || item.index<0 || item.index>passed || !groups[item.index]) return null;
    const n=groups[item.index].length;
    if (!Array.isArray(item.order) || item.order.length!==n || new Set(item.order).size!==n ||
        !item.order.every(i=>Number.isInteger(i) && i>=0 && i<n) || !Number.isInteger(item.pos) || item.pos<0 || item.pos>=n ||
        typeof item.failed!=='boolean' || typeof item.graded!=='boolean') return null;
    const word=groups[item.index][item.order[item.pos]], count=Object.keys(word.pos).length;
    if (!Array.isArray(item.answers)) {
      if (!item.drafts || typeof item.drafts!=='object' || Array.isArray(item.drafts)) return null;
      const old=Object.entries(item.drafts);
      item.answers=Array.from({length:item.graded ? Math.max(old.length,count) : count},(_,i)=>{
        const [part,value]=old[i]??['',''];
        // Older saves used a string per part, or separate drafts for its different senses.
        const text=Array.isArray(value) ? value.find(v=>matchesMeaning(v,word.pos[part],part)) ?? value.find(v=>v.trim()) ?? '' : value;
        return {part,text};
      });
      delete item.drafts;
    }
    if (item.answers.length<count || (!item.graded && item.answers.length!==count) || !item.answers.every(a=>a && (a.part==='' || Object.hasOwn(parts,a.part)) && typeof a.text==='string')) return null;
    const selected=item.answers.map(a=>a.part).filter(Boolean);
    if(new Set(selected).size!==selected.length) return null;
    return item;
  } catch { return null; }
}
function saveRound() {
  try {
    if (round) localStorage.setItem(roundKey,JSON.stringify(round));
    else localStorage.removeItem(roundKey);
  } catch { $('save-note').textContent='当前浏览器无法保存进度。'; }
}
function startGroup(index, previous=[]) {
  if (!groups[index] || index>passed) return;
  const saved=previous.length ? null : savedRound();
  round=saved?.index===index ? saved : {index,order:shuffled(groups[index].length,previous),pos:0,failed:false,graded:false};
  chapter=Math.floor(index/chapterSize);
  $('practice').hidden=false;
  $('home').hidden=true;
  document.body.classList.add('practising');
  renderWord();
  saveRound();
}
function entry() { return groups[round.index][round.order[round.pos]]; }
function renderInputs() {
  const count=Object.keys(entry().pos).length;
  const ready=round.answers.every(answer=>answer.part);
  // A focused native text field keeps the mobile keyboard open while the next word's parts are chosen.
  const keyboardField=!ready && matchMedia('(any-pointer:coarse)').matches && fields.contains(document.activeElement)
    ? fields.querySelector('input') : null;
  if(keyboardField && keyboardField!==document.activeElement) keyboardField.focus({preventScroll:true});
  while(fields.children.length>count) fields.lastElementChild.remove();
  for(const button of $('parts').children) button.setAttribute('aria-pressed',String(round.answers.some(a=>a.part===button.value)));
  $('part-count').textContent='选 '+count+' 个';
  while(fields.children.length<count) {
    const index=fields.children.length, row=document.createElement('label'), input=document.createElement('input');
    row.className='meaning-row';
    input.className='meaning'; input.type='text'; input.lang='zh-CN'; input.autocomplete='off'; input.maxLength=160;
    input.dataset.slot=index;
    input.onfocus=()=>{activeSlot=index; editSlot=null;};
    input.onclick=()=>{if(input.getAttribute('aria-disabled')==='false') editSlot=index;};
    row.append(document.createElement('span'),input);
    fields.append(row);
  }
  Array.from(fields.children).forEach((row,index)=>{
    const [caption,input]=row.children, {part,text}=round.answers[index];
    caption.textContent=part ? abbreviation(part)+' · 释义' : '释义'+(count>1?' '+(index+1):'');
    input.dataset.part=part; input.disabled=!ready && input!==keyboardField;
    input.setAttribute('aria-disabled',String(!ready));
    if(input.value!==text) input.value=text;
    input.placeholder=ready ? '中文释义' : '先选词性';
  });
  updateReturnKeys();
}
function updateReturnKeys() {
  const inputs=fields.querySelectorAll('input');
  inputs.forEach((input,i)=>{input.enterKeyHint=!round.graded && i+1<inputs.length?'next':'go';});
}
function renderWord() {
  const item=entry();
  round.answers ??= Object.keys(item.pos).map(()=>({part:'',text:''}));
  activeSlot=0; editSlot=null;
  $('word').textContent=item.word; $('ipa').textContent=item.ipa; $('theme').textContent=item.theme;
  $('example-en').textContent=item.en; $('example-zh').textContent=item.zh; $('translation').open=false;
  $('group-label').textContent='第 '+(chapter+1)+' 大组 / 第 '+num(round.index+1)+' 小组';
  $('position').textContent=(round.pos+1)+' / '+round.order.length;
  $('dots').replaceChildren(...round.order.map((_,i)=>{
    const dot=document.createElement('i'); dot.className=i===round.pos?'active':i<round.pos?'seen':''; return dot;
  }));
  for(const button of $('parts').children) {
    button.className=''; button.disabled=false;
  }
  for(const input of fields.querySelectorAll('input.wrong, input[aria-invalid]')) {
    input.classList.remove('wrong'); input.removeAttribute('aria-invalid');
  }
  renderInputs();
  $('hint').textContent=''; $('feedback').hidden=true; $('submit').textContent='提交答案 ↵';
  composing=false; compositionEnd=-Infinity;
  if(round.graded) renderFeedback();
  if(fields.contains(document.activeElement)) syncKeyboardLayout();
  else {
    $('word').focus({preventScroll:true});
    practice.querySelector('.example').scrollIntoView({block:'nearest'});
  }
}
function checkAnswers() {
  const marks={};
  for(const [part,senses] of Object.entries(entry().pos)) {
    marks[part]=matchesMeaning(round.answers.find(a=>a.part===part)?.text??'',senses,part);
  }
  const correct=round.answers.length===Object.keys(marks).length && Object.values(marks).every(Boolean);
  return {marks,correct};
}
function renderFeedback({marks,correct}=checkAnswers()) {
  const expected=entry().pos;
  for (const button of $('parts').children) {
    button.disabled=true;
    if(Object.hasOwn(expected,button.value)) button.classList.add('good');
    else if(round.answers.some(a=>a.part===button.value)) button.classList.add('bad');
  }
  for (const input of fields.querySelectorAll('input')) {
    const valid=marks[input.dataset.part] ?? false;
    input.classList.toggle('wrong',!valid);
    input.setAttribute('aria-invalid',String(!valid));
  }
  $('result-text').textContent=correct?'答对':'答错';
  $('result-text').classList.toggle('err',!correct);
  $('reference').replaceChildren(...Object.entries(expected).map(([part,senses])=>{
    const options=senses.flatMap(sense=>sense.split('／'));
    const draft=round.answers.find(a=>a.part===part)?.text??'';
    const reference=options.find(option=>normalizeMeaning(option,part)===normalizeMeaning(draft,part)) ??
      options.find(option=>matchesMeaning(draft,[option],part)) ?? options[0];
    const line=document.createElement('p'); line.textContent=abbreviation(part)+' · '+reference;
    if(!marks[part]) line.className='err';
    return line;
  }));
  $('feedback').hidden=false; $('hint').textContent='';
  updateReturnKeys();
  const last=round.pos===round.order.length-1;
  $('submit').textContent=(!last?'下一词':round.failed?'重练本组':round.index+1<groups.length?'进入下一组':'完成练习')+' ↵';
}
function act(fromInput=null) {
  if (!round || composing || performance.now()-compositionEnd<65) return;
  if (!round.graded) {
    const inputs=[...$('meanings').querySelectorAll('input')];
    const next=inputs.indexOf(fromInput)+1;
    if(next>0 && next<inputs.length && !inputs[next].disabled) {focusMeaning(inputs[next]); return;}
    const missingPart=round.answers.findIndex(answer=>!answer.part);
    if(missingPart>=0) {
      $('hint').textContent=round.answers.some(a=>a.part) ? '请选择下一个词性。' : '请选择词性。';
      editSlot=missingPart;
      if(!fields.contains(document.activeElement)) $('parts').querySelector('button[aria-pressed=false]').focus();
      return;
    }
    const empty=inputs.find(el=>!el.value.trim());
    if(empty) { $('hint').textContent='请填写'+empty.labels[0].textContent+'。'; focusMeaning(empty); return; }
    for(const input of inputs) round.answers[input.dataset.slot].text=input.value.trim();
    const result=checkAnswers();
    round.graded=true; round.failed ||= !result.correct;
    if(!round.failed && round.pos===round.order.length-1 && round.index===passed) savePassed(passed+1);
    renderFeedback(result);
    const viewport=window.visualViewport;
    const visibleBottom=viewport ? viewport.offsetTop+viewport.height : window.innerHeight;
    const overflow=$('feedback').getBoundingClientRect().bottom-visibleBottom;
    if(overflow>0) window.scrollBy(0,overflow+12);
    saveRound(); return;
  }
  if(round.pos+1<round.order.length) {
    round.pos++; round.graded=false; delete round.answers; renderWord(); saveRound(); return;
  }
  const {index,failed,order}=round;
  if(failed) { startGroup(index,order); return; }
  round=null; saveRound();
  if(index+1<groups.length) startGroup(index+1);
  else showDirectory();
}
function changePart(index,part) {
  if (!round || round.graded) return;
  const answers=round.answers, slot=answers[index];
  const wasReady=answers.every(answer=>answer.part);
  const other=part ? answers.findIndex(a=>a.part===part) : -1;
  if(other>=0 && other!==index) answers[other].part=slot.part;
  slot.part=part;
  activeSlot=index; editSlot=null;
  $('hint').textContent='';
  renderInputs();
  const target=fields.children[wasReady ? index : 0].querySelector('input');
  if(target.getAttribute('aria-disabled')==='false') focusMeaning(target);
  saveRound();
}
for (const [part,title] of Object.entries(parts)) {
  const button=document.createElement('button');
  button.type='button'; button.value=part; button.textContent=abbreviation(part); button.title=title; button.setAttribute('aria-pressed','false');
  button.onclick=()=>{
    if (!round || round.graded) return;
    const selected=round.answers.findIndex(a=>a.part===part);
    const empty=round.answers.findIndex(a=>!a.part);
    const index=editSlot ?? (selected>=0 ? selected : empty>=0 ? empty : activeSlot);
    changePart(index,selected===index ? '' : part);
  };
  $('parts').append(button);
}
const fields=$('meanings');
const practice=$('practice'), promptBar=practice.querySelector('.prompt');
const viewport=window.visualViewport;
function focusMeaning(input) {
  const alreadyFocused=document.activeElement===input;
  input.focus({preventScroll:getComputedStyle(promptBar).position==='sticky'});
  if(alreadyFocused) syncKeyboardLayout();
}
$('answer-form').addEventListener('pointerdown',event=>{
  if(event.button===0 && event.target.closest('button') && fields.contains(document.activeElement)) event.preventDefault();
});
function syncKeyboardLayout(event) {
  if (!round || getComputedStyle(promptBar).position!=='sticky') return;
  const top=viewport?.offsetTop ?? 0, height=viewport?.height ?? window.innerHeight;
  practice.style.setProperty('--visible-top',top+'px');
  practice.style.setProperty('--keyboard-space',Math.max(0,window.innerHeight-height)+'px');
  const input=document.activeElement;
  // Let the learner scroll freely. Only bring a field into view on focus or a keyboard resize.
  if (event?.type==='scroll' || round.graded || !input.matches('.meaning:focus') || (viewport && viewport.scale!==1)) return;
  // Keep all meanings together if they fit, so Return can change rows without scrolling.
  const selecting=input.getAttribute('aria-disabled')==='true';
  const rows=(selecting ? $('parts') : fields).getBoundingClientRect(), header=promptBar.offsetHeight;
  const box=selecting || rows.height+header+20<=height ? rows : input.getBoundingClientRect();
  const above=box.top-(top+header)-8;
  const below=box.bottom-(top+height)+12;
  if (below>0) window.scrollBy(0,below);
  else if (above<0) window.scrollBy(0,above);
}
fields.addEventListener('focusin',syncKeyboardLayout);
(viewport ?? window).addEventListener('resize',syncKeyboardLayout);
viewport?.addEventListener('scroll',syncKeyboardLayout);
fields.addEventListener('compositionstart',()=>{composing=true;});
fields.addEventListener('compositionend',()=>{composing=false; compositionEnd=performance.now();});
fields.oninput=({target})=>{
  if(!round || target.tagName!=='INPUT') return;
  const answer=round.answers[target.dataset.slot];
  if(round.graded || target.getAttribute('aria-disabled')==='true') target.value=answer.text;
  else { answer.text=target.value; saveRound(); }
};
fields.onbeforeinput=e=>{
  if(e.target.getAttribute('aria-disabled')==='true') {e.preventDefault(); return;}
  if(e.isComposing || composing) return;
  if (e.inputType==='insertLineBreak' || e.inputType==='insertParagraph') {e.preventDefault(); act(e.target);}
  else if (round?.graded) e.preventDefault();
};
document.addEventListener('keydown', e=>{
  if (!round || e.key!=='Enter' || e.isComposing || composing || e.keyCode===229) return;
  if (!(e.target.matches('input.meaning') || (round.graded && e.target===$('word')))) return;
  e.preventDefault(); if(!e.repeat) act(e.target);
});
$('answer-form').onsubmit=e=>{e.preventDefault(); act();};
$('chapter').replaceChildren(...Array.from({length:chapters},(_,i)=>new Option('第 '+(i+1)+' 大组',String(i))));
$('chapter').onchange=e=>{chapter=Number(e.target.value); drawCards();};
$('brand').onclick=e=>{e.preventDefault(); showDirectory();};
$('back').onclick=showDirectory;
$('start').onclick=()=>startGroup(savedRound()?.index ?? (passed===groups.length?0:passed));
window.addEventListener('storage',e=>{
  if(e.key!==progressKey) return;
  passed=Math.max(passed,readPassed()); updateCount(); if(!round) showDirectory();
});
passed=readPassed();
chapter=Math.min(chapters-1,Math.floor((savedRound()?.index ?? passed)/chapterSize));
showDirectory();
