'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const STORE = 'musclegeme-v2';
  const poseArtwork = ['images/pose-emerald-slim-v5.png', 'images/pose-crimson-asian-v6.png', 'images/pose-platinum-asian-v6.png'];
  const catalog = Object.freeze(window.ML_CATALOG || []);
  const validIds = new Set(catalog.map(g => g.id));
  const state = { favorites: new Set(), best: {}, save: false, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
  try {
    const raw = localStorage.getItem(STORE);
    const saved = raw && raw.length < 30000 ? JSON.parse(raw) : null;
    if (saved && saved.version === 2 && saved.save === true) {
      state.save = true;
      state.reduced = typeof saved.reduced === 'boolean' ? saved.reduced : state.reduced;
      state.favorites = new Set(Array.isArray(saved.favorites) ? saved.favorites.filter(id => validIds.has(id)) : []);
      for (const mode of ['timing', 'memory', 'sequence']) {
        const score = saved.best?.[mode];
        if (Number.isInteger(score) && score >= 0 && score <= 10000) state.best[mode] = score;
      }
    }
  } catch { /* Storage is optional, including private mode and malformed data. */ }
  function save() {
    if (!state.save) return;
    try { localStorage.setItem(STORE, JSON.stringify({version: 2, save: true, reduced: state.reduced, favorites: [...state.favorites], best: state.best})); }
    catch {
      state.save = false;
      $('save-setting').checked = false;
      $('settings-status').textContent = '保存できませんでした。今回の変更はこのページを閉じるまで有効です。';
      return false;
    }
    return true;
  }
  document.body.classList.toggle('reduced-motion', state.reduced);
  $('save-setting').checked = state.save;
  $('motion-setting').checked = state.reduced;
  function node(tag, text, cls) { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (cls) el.className = cls; return el; }
  const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
  function destination(game, direct = false) {
    if (!/^[A-Za-z0-9_-]+$/.test(game.folder) || game.entry !== 'index.html') throw new Error('Invalid local game');
    const entry = direct ? 'play.html' : game.entry;
    if (location.protocol === 'file:') return '../'+game.folder+'/'+entry;
    // Only repository-generated paths/hosts; URL/hash/search input cannot become a destination.
    if (local) return `${location.protocol}//${game.folder.toLowerCase()}.localhost:${location.port}/${entry}`;
    const u = new URL(game.url);
    if (u.protocol !== 'https:' || !/^[a-z0-9-]+\.vercel\.app$/.test(u.hostname)) throw new Error('Invalid game destination');
    return direct ? new URL('play.html',u).href : u.href;
  }
  const features = [
    ['muscle-locker-match', 'LOCKER', 'MATCH', '光るダンベルを3つタップ。次のギアを先読みして、7枠のトレーが埋まる前に消し切ろう。','ダブルバイセップス'],
    ['muscle-rhythm', 'MUSCLE', 'RHYTHM', '流れてくるノートをリズムに合わせてタップ。どこまでコンボをつなげられる？','ラットスプレッド'],
    ['muscle-water-sort','WATER','SORT','チューブの中のシェイクを色別に仕分けよう。空のチューブの使い方がカギ。','サイドチェスト']
  ];
  function feature(i) {
    const [id,first,last,pitch,pose] = features[i];
    const game = catalog.find(g => g.id === id);
    if (!game) return;
    const art = poseArtwork[i];
    for (const el of [$('hero-character'),$('studio-character')]) {
      el.src = art;
      el.alt = pose + 'のポーズを決める架空の成人女性';
    }
    $('edition').textContent = 'FEATURED　 /　0' + (i+1);
    $('hero-title').replaceChildren(first+' ',node('i',last));
    $('pick-title').textContent = game.title;
    $('pitch').textContent = pitch;
    $('featured').href = destination(game, true);
    document.querySelectorAll('[data-pose]').forEach((b,j) => b.setAttribute('aria-pressed', String(i===j)));
  }
  document.querySelectorAll('[data-pose]').forEach((b,i) => b.addEventListener('click', () => feature(i)));
  feature(0);
  if (location.protocol === 'file:') {
    const links = new Map(catalog.map(g => [new URL(g.url).hostname, g]));
    for (const a of document.querySelectorAll('#static-index a')) {
      const game = links.get(a.hostname);
      if (game) a.href = destination(game);
    }
  }
  let category = 'すべて', onlyFavorites = false, visible = 16;
  const categories = ['すべて', ...new Set(catalog.map(g => g.category))];
  const filterButtons = categories.map(cat => {
    const b = node('button', cat, 'filter'); b.setAttribute('aria-pressed', String(cat === category));
    b.addEventListener('click', () => { category = cat; visible = 16; render(); }); $('filters').append(b); return b;
  });
  function filtered() {
    const query = $('search').value.trim().slice(0,100).toLocaleLowerCase();
    return catalog.filter(g => (!onlyFavorites || state.favorites.has(g.id)) && (category === 'すべて' || g.category === category) && (!query || (g.title+' '+g.desc_ja+' '+g.genre+' '+g.folder.replaceAll('-',' ')).toLocaleLowerCase().includes(query)));
  }
  function render() {
    const matches = filtered(); $('games').replaceChildren();
    filterButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(categories[i] === category)));
    $('favorites').setAttribute('aria-pressed', String(onlyFavorites));
    $('result-count').textContent = `${matches.length}作品${onlyFavorites ? 'のお気に入り' : ''} · ${Math.min(matches.length, visible)}作品を表示`;
    $('empty').hidden = matches.length !== 0; $('more').hidden = matches.length <= visible;
    for (const g of matches.slice(0, visible)) {
      const card = node('article', undefined, 'catalog-card'); const a = node('a'); a.href = destination(g);
      const art = node('div', undefined, 'catalog-thumb'); const portrait = node('img'); portrait.src = 'covers/'+g.folder+'.svg';
      portrait.onerror = () => { portrait.onerror=null; portrait.src = g.img; };
      portrait.alt = ''; portrait.loading = 'lazy'; portrait.width = 360; portrait.height = 208; art.append(portrait); art.dataset.color = String(g.color); art.setAttribute('aria-hidden', 'true');
      const body = node('div', undefined, 'catalog-body'); body.append(node('small', g.category), node('h3', g.title), node('p', g.desc_ja)); a.append(art, body);
      const favorite = node('button', state.favorites.has(g.id) ? '♥' : '♡', 'favorite');
      favorite.setAttribute('aria-label', `${g.title}をお気に入り${state.favorites.has(g.id) ? 'から外す' : 'に追加'}`);
      favorite.setAttribute('aria-pressed', String(state.favorites.has(g.id)));
      favorite.addEventListener('click', () => {
        if (state.favorites.has(g.id)) state.favorites.delete(g.id); else state.favorites.add(g.id); save();
        if (onlyFavorites) { render(); $('favorites').focus(); }
        else { favorite.textContent = state.favorites.has(g.id) ? '♥' : '♡'; favorite.setAttribute('aria-pressed', String(state.favorites.has(g.id))); favorite.setAttribute('aria-label', `${g.title}をお気に入り${state.favorites.has(g.id) ? 'から外す' : 'に追加'}`); }
      }); card.append(a, favorite); $('games').append(card);
    }
  }
  $('total').textContent = `${catalog.length} 作品 ＋ ポーズゲーム3種`;
  $('search').addEventListener('input', () => {visible = 16; render();});
  $('favorites').addEventListener('click', () => { onlyFavorites = !onlyFavorites; visible = 16; render(); });
  $('more').addEventListener('click', () => {visible += 16; render();});
  $('random').addEventListener('click', () => {const options = filtered(); if (options.length) location.assign(destination(options[Math.floor(Math.random()*options.length)]));});
  render();
  for (const id of ['settings-button','privacy-button']) $(id).addEventListener('click', () => $('settings-dialog').showModal());
  $('close-settings').addEventListener('click', () => $('settings-dialog').close());
  $('save-setting').addEventListener('change', e => {
    state.save = e.target.checked;
    if (state.save) {
      if (save()) $('settings-status').textContent = '保存をオンにしました。';
    } else if (forget()) $('settings-status').textContent = '保存をオフにして、保存済みデータを消しました。';
  });
  $('motion-setting').addEventListener('change', e => {state.reduced = e.target.checked; document.body.classList.toggle('reduced-motion', state.reduced); save();});
  function forget() {
    try { localStorage.removeItem(STORE); return true; }
    catch { $('settings-status').textContent='保存済みデータを削除できませんでした。ブラウザの設定を確認してください。'; return false; }
  }
  $('clear-data').addEventListener('click', () => {
    if (!forget()) return;
    state.favorites.clear(); state.best = {}; state.save = false;
    $('save-setting').checked = false; render();
    $('settings-status').textContent = 'お気に入りと記録を消しました。';
  });

  window.initStudio({$,node,state,save});
})();
