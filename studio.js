'use strict';
window.initStudio = function({$, node, state, save}) {
  const poses = [
    ['両腕アップ', 'M31 35 19 22 10 8 M49 35 61 22 70 8'],
    ['ダブルポーズ', 'M31 34 12 37 16 17 M49 34 68 37 64 17'],
    ['上へ伸びる', 'M31 35 27 19 33 5 M49 35 53 19 47 5'],
    ['横に伸びる', 'M31 35 15 47 6 61 M49 35 60 18 76 10'],
    ['ひじを開く', 'M31 35 9 26 28 18 M49 35 71 26 52 18'],
    ['リラックス', 'M31 35 23 48 21 64 M49 35 57 48 59 64']
  ];
  // Each pose is drawn in the same 80-unit coordinate system.
  function portrait(i) {
    const art = node('span', undefined, 'pose-symbol pose-' + i);
    art.setAttribute('aria-hidden', 'true');
    art.innerHTML = '<svg viewBox="0 0 80 74" fill="currentColor">' +
      '<path d="' + poses[i][1] + '" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="40" cy="18" r="9"/><circle cx="45" cy="9" r="4"/>' +
      '<path d="M28 32Q40 27 52 32L48 54 53 69H27L32 54Z"/>' +
      '<path d="M30 43Q40 48 50 43L48 50H32Z" fill="#10152a"/></svg>';
    return art;
  }
  function face(b, i) {
    b.replaceChildren(portrait(i),node('span',poses[i][0],'pose-name'));
    b.setAttribute('aria-label', poses[i][0]);
    b.classList.add('revealed');
  }
  function conceal(i) {
    const b = buttons[i];
    b.classList.remove('revealed');
    b.replaceChildren(node('span',String(i+1).padStart(2,'0'),'back-number'));
    b.setAttribute('aria-label', 'カード' + (i+1) + 'をめくる');
  }
  function report(text) {
    const feedback = $('feedback');
    feedback.textContent = text;
    if (!state.reduced && feedback.animate) {
      feedback.animate([{transform:'translateY(4px)',opacity:.55},{transform:'none',opacity:1}],{duration:160});
    }
  }
  const advice = {
    timing: 'マーカーが中央に来たらタップ。緑で60点、真ん中なら100点！ スペースキーでも遊べます。',
    memory: '2枚ずつめくって同じポーズを6組見つけよう。少ない手数でそろえるとボーナス！',
    sequence: '光ったポーズを順番にタップ。1つずつ増える5ステージ。間違えたら同じ順番に再挑戦！'
  };
  let hits = [];
  const names = {timing: 'ポーズキャッチ', memory: 'ポーズペア', sequence: 'ポーズメモリー'};
  let mode = 'timing', playing = false, paused = false, score = 0, round = 0, elapsed = 0, lastTime = 0, animation = 0, timers = new Set(), generation = 0;
  let sequence = [], inputIndex = 0, accepting = false, buttons = [], cards = [], flipped = [], matches = 0, moves = 0, locked = false, canvas, marker = 0;
  function later(fn, ms) { const epoch = generation; const id = setTimeout(() => {timers.delete(id); if (generation === epoch && $('game-dialog').open) fn();}, ms); timers.add(id); }
  function cleanup() { generation++; for(const id of timers) clearTimeout(id); timers.clear(); cancelAnimationFrame(animation); playing = false; accepting = false; }
  function updateStats() { $('round').textContent = mode === 'timing' ? `${round} / 12 ポーズ` : mode === 'memory' ? `${matches} / 6 ペア · ${moves} 手` : `${round} / 5 ステージ`; $('score').textContent = `${score} pt`; }
  function openGame(next) {
    cleanup(); mode = next; score = round = moves = matches = elapsed = 0; paused = false;
    $('game-title').textContent = names[mode];
    $('instructions').textContent = advice[mode];
    const demo = node('div',undefined,'pose-lineup');
    poses.slice(0,mode === 'memory' ? 6 : 4).forEach((_,i)=>demo.append(portrait(i)));
    $('game-board').replaceChildren(demo);
    $('feedback').textContent = state.best[mode] ? '最高記録 '+state.best[mode]+' pt' : '準備ができたらスタート！';
    $('coach-message').textContent = 'ポーズに、力を込めて。';
    $('start-game').hidden = false; $('start-game').textContent = 'スタート'; $('pause-game').hidden = true;
    updateStats();
    if (!$('game-dialog').open) $('game-dialog').showModal();
    $('game-dialog').scrollTop = 0;
    $('start-game').focus({preventScroll:true});
  }
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => openGame(b.dataset.mode)));
  $('close-game').addEventListener('click', () => $('game-dialog').close());
  $('game-dialog').addEventListener('close', cleanup);
  $('game-dialog').addEventListener('cancel', cleanup);
  function finish() {
    cleanup();
    $('pause-game').hidden = true;
    $('start-game').hidden = false;
    $('start-game').textContent = 'もう一度遊ぶ';
    const previous = state.best[mode] || 0;
    state.best[mode] = Math.max(previous,score);
    save();
    const title = previous && score > previous ? 'NEW RECORD' : 'FINISH';
    const detail = mode==='timing' ? '中央に命中　'+hits.filter(h=>h.gain===100).length+' / 12 回'
      : mode==='memory' ? moves + '手で全6ペア達成　手数ボーナス +' + Math.max(0,30-moves)*10 + ' pt'
      : '全5ステージ達成！';
    const card = node('div',undefined,'result-card');
    card.append(node('span',title),node('strong',score+' pt'),node('p',detail),
      node('small','最高記録 '+state.best[mode]+' pt'+(state.save ? '' : '（このページのみ）')));
    const next = {timing:'memory',memory:'sequence',sequence:'timing'}[mode];
    const go = node('button','次は'+names[next]+'を遊ぶ →','studio-next');
    go.addEventListener('click',()=>openGame(next));
    card.append(go);
    $('game-board').replaceChildren(card);
    $('feedback').textContent = '';
    $('coach-message').textContent = 'おつかれさま！';
    updateStats();
    $('start-game').focus({preventScroll:true});
  }
  function shuffle(list) {const a = [...list]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function start() {
    cleanup(); playing = true; paused = false; score = round = elapsed = moves = matches = 0; locked = false; flipped = [];
    $('game-board').replaceChildren(); $('feedback').textContent = '楽しんでいこう！'; $('start-game').hidden = true; $('pause-game').hidden = mode !== 'timing'; $('pause-game').textContent = '一時停止';
    if (mode === 'timing') {
      hits=[]; marker=0; canvas = node('canvas', undefined, 'track'); canvas.width = 720; canvas.height = 170; canvas.tabIndex = 0; canvas.setAttribute('role', 'button'); canvas.setAttribute('aria-label', '緑のゾーンでポーズを決める。スペースまたはエンター');
      canvas.addEventListener('pointerdown', e => {if(e.button===0) tap();});
      canvas.addEventListener('keydown', e => {if([' ', 'Enter'].includes(e.key)){e.preventDefault();if(!e.repeat)tap();}});
      $('game-board').append(canvas); lastTime = performance.now(); animation = requestAnimationFrame(frame); canvas.focus();
    } else if (mode === 'memory') {
      const board = node('div', undefined, 'memory-board'); cards = shuffle([...poses.keys(), ...poses.keys()]);
      buttons = cards.map((_,i)=>{
        const b = node('button',undefined,'pose-card');
        b.addEventListener('click',()=>flip(i));
        board.append(b);
        return b;
      });
      buttons.forEach((_,i)=>conceal(i));
      $('game-board').append(board);
      buttons[0].focus({preventScroll:true});
    } else {
      round = 1; sequence = []; createSequenceBoard(); nextSequence();
    }
    updateStats();
  }
  function frame(now) {
    if (!playing || paused || mode !== 'timing') return;
    elapsed += Math.max(0, Math.min(now-lastTime, 100));
    lastTime = now;
    marker = (Math.sin(elapsed / 520 - Math.PI/2)+1)/2;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#10162b';
    ctx.fillRect(0,0,720,170);
    ctx.fillStyle = '#343d62';
    ctx.fillRect(40,54,640,60);
    ctx.fillStyle = '#5c8542';
    ctx.fillRect(264,54,192,60);
    ctx.fillStyle = '#c4fb57';
    ctx.fillRect(312,54,96,60);
    ctx.font = '900 25px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('PERFECT',360,38);
    ctx.fillStyle = '#c9c1fa';
    ctx.fillText('10',140,38);
    ctx.fillText('10',580,38);
    for (let j=0;j<=32;j++) {
      ctx.fillStyle = j===16 ? '#10162b' : '#10162b70';
      ctx.fillRect(39+j*20,54,3,j%4 ? 8 : 17);
    }
    for (let j=0;j<12;j++) {
      ctx.fillStyle = ({100:'#c4fb57',60:'#ad9bfa',10:'#fa967d'})[hits[j]?.gain] || '#354061';
      ctx.fillRect(41+j*54,140,45,10);
    }
    if (hits.length) {
      ctx.fillStyle = '#faf6de';
      ctx.fillRect(38+hits.at(-1).x*640,115,5,13);
    }
    ctx.beginPath();
    ctx.arc(40+marker*640,84,20,0,Math.PI*2);
    ctx.fillStyle='#fff8e9';
    ctx.fill();
    ctx.lineWidth=6;
    ctx.strokeStyle='#100e1f';
    ctx.stroke();
    animation=requestAnimationFrame(frame);
  }
  function tap() {
    if (!playing || mode !== 'timing' || paused || locked) return;
    const distance = Math.abs(marker-.5);
    const gain = distance <= .075 ? 100 : distance <= .15 ? 60 : 10;
    score += gain;
    hits.push({gain,x:marker});
    round++;
    locked = true;
    later(() => {locked = false;}, 220);
    report((gain===100 ? 'PERFECT！' : gain===60 ? 'GOOD！' : marker<.5 ? '中央より左' : '中央より右')+'　+'+gain+' pt');
    $('coach-message').textContent = poses[(round-1)%poses.length][0];
    updateStats();
    if(round===12) finish();
  }
  $('pause-game').addEventListener('click', () => {
    if(!playing || mode !== 'timing')return; paused=!paused; $('pause-game').textContent=paused?'再開':'一時停止';
    if(paused){cancelAnimationFrame(animation);$('feedback').textContent='休憩中。再開すると続きを遊べます。';}else{lastTime=performance.now();animation=requestAnimationFrame(frame);$('feedback').textContent='続けよう！';canvas.focus();}
  });
  document.addEventListener('visibilitychange', () => {if(document.hidden && playing && !paused && mode==='timing') $('pause-game').click();});
  function flip(i) {
    if (!playing || mode !== 'memory' || locked || buttons[i].disabled || flipped.includes(i)) return;
    face(buttons[i],cards[i]);
    flipped.push(i);
    if (flipped.length<2) return;
    moves++;
    const [a,b]=flipped;
    if (cards[a]===cards[b]) {
      const restoreFocus=flipped.some(j=>document.activeElement===buttons[j]);
      for (const j of flipped) {
        buttons[j].disabled=true;
        buttons[j].classList.add('matched');
      }
      if (restoreFocus) buttons.find(b=>!b.disabled)?.focus({preventScroll:true});
      flipped=[];
      matches++;
      score+=100;
      report(poses[cards[a]][0]+' がペア！　+100 pt');
      if (matches===6) {
        score+=Math.max(0,30-moves)*10;
        later(finish,650);
      }
    } else {
      locked=true;
      report('場所を覚えて、次のペアを探そう');
      later(()=>{flipped.forEach(conceal);flipped=[];locked=false;},900);
    }
    updateStats();
  }
  function createSequenceBoard() {
    const board=node('div',undefined,'sequence-board');
    buttons=poses.slice(0,4).map((p,i)=>{
      const b=node('button',undefined,'pose-card');
      face(b,i);
      b.addEventListener('click',()=>sequenceTap(i));
      board.append(b);
      return b;
    });
    $('game-board').append(board);
  }
  function nextSequence(replay=false) {
    accepting=false;inputIndex=0;buttons.forEach(b=>b.disabled=true);
    if(!replay) sequence.push(Math.floor(Math.random()*4));
    $('feedback').textContent='順番を覚えよう。';
    sequence.forEach((v,i)=>{later(()=>{buttons[v].classList.add('lit');$('coach-message').textContent=`${i+1}：${poses[v][0]}`;},500+i*900);later(()=>buttons[v].classList.remove('lit'),1100+i*900);});
    later(()=>{accepting=true;buttons.forEach(b=>b.disabled=false);$('feedback').textContent='同じ順に押してみよう。';buttons[0].focus({preventScroll:true});},500+sequence.length*900);
  }
  function sequenceTap(i){
    if(!playing||mode!=='sequence'||!accepting)return;
    if(i!==sequence[inputIndex]){$('feedback').textContent='もう一度、同じ順番を見てみよう。';accepting=false;later(()=>nextSequence(true),850);return;}
    buttons[i].classList.add('lit');
    later(()=>buttons[i].classList.remove('lit'),200);
    inputIndex++;
    report(inputIndex+' / '+sequence.length+'　正解！');
    if(inputIndex===sequence.length){accepting=false;score+=round*100;updateStats();if(round===5){later(finish,500);}else{$('feedback').textContent='正解！次は少し長くなるよ。';later(()=>{round++;updateStats();nextSequence();},850);}}
  }
  $('start-game').addEventListener('click', start);
};
