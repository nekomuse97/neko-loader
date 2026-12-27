// neko 加载器插件 v1（扩展插件形态）：后续脚本/插件都走这里，热更新平移到插件。
// 装一次：扩展页填 https://github.com/nekomuse97/neko-loader 安装；面板贴只读 token。
// 导入一次：面板贴只读 token 存酒馆服务器（extensionSettings 随 settings.json），电脑贴一次手机自动读；启动拉私有仓库最新脚本运行，失败回退本地缓存。
// v2：立即更新/勾选启用都免刷新立即生效——清旧子脚本的定时器/观察器/监听/注入节点后重跑新版。
// v3：启动立即注册 QR「热更新」不等拉取；宿主函数每次现取、缺失有上限重试，脚本关再开按钮不丢。
// v4：token 改存酒馆服务器侧跨设备同步，localStorage 旧 token 自动迁移上服务器。
// v5：不自动查清单（无定时/切前台/开面板检查）；面板手动点「拉新插件」才拉清单，列未装插件一键安装。烤bug：拉取超时、清单校验、字段转义、防连点、mock 只认本机、重跑拦截代次。
// v1.1：面板/徽章/提示强制横排（防窄屏挤成竖排对联）；字号跟随酒馆 --mainFontSize；状态点改纯字符 ● 不用 emoji；自更新分支改 master（原 main 拉不到）。
// v1.2：首开零拉取（只跑本地缓存，点「立即更新」才拉 GitHub）；面板非全屏可拖可调、右上角 −×、点外部必关、关闭不用汉字；字体名补全 HuiWenMingChao 等写法（仍只是指定字体名，设备/主题没加载汇文明朝体时回退酒馆字体，不冒充已内置）。
(() => {
  const LOADER_VER = '插件v1.2';
  const REPO = 'nekomuse97/tavern-helper-scripts';
  const BRANCH = 'main';
  const CFG_KEY = 'neko_loader_cfg_v1';
  const CACHE_KEY = 'neko_loader_cache_v1';
  const RESULT_KEY = 'neko_loader_last_result_v1';
  const host = window;
  const doc = host.document;
  const store = (() => { try { return host.localStorage; } catch (e) { return localStorage; } })();
  const cfg = (() => { try { return JSON.parse(store.getItem(CFG_KEY) || '{}'); } catch (e) { return {}; } })();
  cfg.disabled = Array.isArray(cfg.disabled) ? cfg.disabled : [];
  // v4 服务器侧持久化：extensionSettings 随酒馆 settings.json 存服务器，换设备登录同一酒馆即可读到 token。
  const SERVER_KEY = 'neko_loader_v4';
  const stCtx = () => { try { return host.SillyTavern.getContext(); } catch (e) { return null; } };
  let serverReady = false;
  function syncCfgToServer() {
    try {
      const c = stCtx(); if (!c || !c.extensionSettings) return false;
      c.extensionSettings[SERVER_KEY] = { token: cfg.token || '', disabled: cfg.disabled, updatedAt: cfg.updatedAt || Date.now() };
      serverReady = true;
      if (c.saveSettingsDebounced) c.saveSettingsDebounced();
      return true;
    } catch (e) { return false; }
  }
  // 服务器配置与本地合并：服务器有 token 以服务器为准（手机读电脑贴的）；服务器没有、本地有则迁移上去。
  function mergeServerCfg() {
    try {
      const c = stCtx(); if (!c || !c.extensionSettings) return false;
      serverReady = true;
      const srv = c.extensionSettings[SERVER_KEY];
      if (srv && srv.token) {
        if (cfg.token !== srv.token || JSON.stringify(cfg.disabled) !== JSON.stringify(srv.disabled || [])) {
          cfg.token = srv.token;
          if (Array.isArray(srv.disabled)) cfg.disabled = srv.disabled;
          cfg.updatedAt = srv.updatedAt || cfg.updatedAt;
          try { store.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
        }
      } else if (cfg.token) {
        syncCfgToServer(); // 旧版 localStorage token 自动迁移到服务器
      }
      return true;
    } catch (e) { return false; }
  }
  const saveCfg = () => {
    cfg.updatedAt = Date.now();
    try { store.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
    syncCfgToServer();
  };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // 横排+字体守卫：样式由 JS 注入（自更新只拉 index.js 也生效，不靠 style.css）。
  // 汇文明朝体优先（酒馆主题已加载/系统装了就用），字号跟酒馆 --mainFontSize。
  function ensureStyle() {
    if (doc.getElementById('neko-loader-style')) return;
    const st = doc.createElement('style');
    st.id = 'neko-loader-style';
    st.textContent = [
      '#neko-loader-panel,#neko-loader-toast,#neko-loader-badge,#neko-loader-settings{font-family:"汇文明朝体","HuiWenMingChao","HuiWen MingChao","Huiwen Mingchao","汇文 明朝体",var(--mainFontFamily,serif),serif!important;font-size:var(--mainFontSize,15px)!important;line-height:1.5;writing-mode:horizontal-tb!important;text-orientation:mixed!important;direction:ltr}',
      '#neko-loader-panel *,#neko-loader-toast *,#neko-loader-settings *{writing-mode:horizontal-tb!important;text-orientation:mixed!important;direction:ltr;font-family:inherit;box-sizing:border-box}',
      '#neko-loader-panel .neko-loader-card{width:100%;min-width:260px;max-width:calc(100vw - 16px)}',
      '#neko-loader-panel .neko-loader-row{display:flex!important;flex-direction:row!important;flex-wrap:wrap!important;align-items:center;gap:8px;width:100%}',
      '#neko-loader-panel .neko-loader-script{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center;gap:8px;flex:1 1 210px;min-width:0;padding:6px 0;white-space:normal;word-break:normal;overflow-wrap:anywhere;cursor:pointer}',
      '#neko-loader-panel .neko-loader-script input[type=checkbox]{flex:0 0 auto;width:auto;margin:0}',
      '#neko-loader-panel .neko-loader-script b{flex:0 0 auto;white-space:nowrap}',
      '#neko-loader-panel button,#neko-loader-toast button{white-space:nowrap;flex:1 1 118px;min-width:0;min-height:40px;cursor:pointer}',
      '#neko-loader-panel input[type=password]{width:100%}',
      '#neko-loader-badge{white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis;width:auto;max-width:calc(100vw - 20px)}',
      '#neko-loader-toast{white-space:normal;word-break:normal;overflow-wrap:anywhere;text-align:left}',
      '#neko-loader-panel .neko-loader-plugin{display:flex!important;flex-direction:row!important;flex-wrap:wrap!important;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;width:100%}',
      '#neko-loader-panel .neko-loader-plugin>span{min-width:0;overflow-wrap:anywhere}',
      '#neko-loader-panel .neko-loader-plugin button{flex:0 0 auto}',
    ].join('\n');
    (doc.head || doc.documentElement).appendChild(st);
  }
  async function fetchTimeout(url, opts = {}, ms = 15000) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try { return await fetch(url, { ...opts, signal: ctl.signal }); }
    catch (e) { throw new Error(e && e.name === 'AbortError' ? '请求超时（' + Math.round(ms/1000) + '秒）' : (e.message || String(e))); }
    finally { clearTimeout(t); }
  }
  function toast(msg, type) {
    try {
      ensureStyle();
      doc.getElementById('neko-loader-toast')?.remove();
      const el = doc.createElement('div');
      el.id = 'neko-loader-toast';
      const fail = type === 'error';
      el.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;max-width:min(92vw,460px);padding:10px 14px;border-radius:4px;box-sizing:border-box;background:var(--SmartThemeBlurTintColor,#222);color:var(--SmartThemeBodyColor,#eee);border:1px solid ' + (fail ? '#e05252' : 'hsl(from var(--SmartThemeQuoteColor,#e18a24) h 50% 68%)') + ';box-shadow:0 0 6px rgba(0,0,0,.45);line-height:1.5';
      el.textContent = '热更新加载器 ' + LOADER_VER + '：' + msg;
      if (fail) { // 失败常驻到手动关，人不在电脑前回来也能看到
        const x = doc.createElement('button');
        x.textContent = '×'; x.title = '关闭'; x.setAttribute('aria-label','关闭');
        x.style.cssText = 'margin-left:10px;padding:2px 10px;border-radius:4px;background:transparent;color:inherit;cursor:pointer;border:1px solid #e05252';
        x.onclick = () => el.remove();
        el.appendChild(x);
      } else setTimeout(() => el.remove(), 9000);
      doc.body.appendChild(el);
    } catch (e) { console.log('[loader]', msg); }
  }
  // 入口状态徽章常亮：绿=上次成功，红=失败，黄=有新版；点开面板。面板顶部另有常驻上次拉取结果。
  let updateAvailable = '';
  function renderStatusBadge() {
    try {
      ensureStyle();
      let el = doc.getElementById('neko-loader-badge');
      if (!el) {
        el = doc.createElement('button');
        el.id = 'neko-loader-badge';
        // 不用 bottom 锚定：酒馆里有脚本给 html 加 transform，fixed 的包含块变成 html 盒子，bottom 会把徽章顶到屏外上方（真酒馆 390 实测 top=-42.5）；改 top:100dvh+上移自身高度，两种环境都贴右下。
        el.style.cssText = 'position:fixed;right:10px;top:calc(100dvh - 10px);transform:translateY(-100%);max-width:calc(100vw - 20px);white-space:nowrap;z-index:2147483646;padding:4px 10px;border-radius:4px;box-sizing:border-box;background:var(--SmartThemeBlurTintColor,#222);color:var(--SmartThemeBodyColor,#eee);border:1px solid hsl(from var(--SmartThemeQuoteColor,#e18a24) h 50% 68%);box-shadow:0 0 4px rgba(0,0,0,.4);cursor:pointer';
        el.onclick = () => openPanel();
        doc.body.appendChild(el);
      }
      let ok = null, manifest = '';
      try { const r = JSON.parse(store.getItem(RESULT_KEY) || 'null'); if (r) { ok = r.ok; manifest = r.manifest || ''; } } catch (e) {}
      if (updateAvailable) el.textContent = '● 热更新有新版 ' + updateAvailable + '，点立即更新';
      else if (ok === true) el.textContent = '● 热更新 ' + (manifest || '已拉取');
      else if (ok === false) el.textContent = '● 热更新失败，点开看';
      else el.textContent = '○ 热更新';
    } catch (e) {}
  }
  // 上次拉取结果常驻本地：不在电脑前错过 toast，关面板再开还能看到成败/时间/清单版
  function recordResult(ok, detail, manifestUpdated) {
    const r = { ok: !!ok, detail: String(detail || ''), manifest: manifestUpdated || '', at: Date.now() };
    try { store.setItem(RESULT_KEY, JSON.stringify(r)); } catch (e) {}
    renderStatusBadge();
    return r;
  }
  function lastResultText() {
    try {
      const r = JSON.parse(store.getItem(RESULT_KEY) || 'null');
      if (!r) return '上次拉取：暂无记录';
      const t = new Date(r.at).toLocaleString('zh-CN', { hour12: false });
      return '上次拉取：' + t + ' · ' + (r.ok ? '成功' : '失败') + (r.manifest ? ' · 清单 ' + r.manifest : '') + (r.detail ? ' · ' + r.detail : '');
    } catch (e) { return '上次拉取：暂无记录'; }
  }

  // ---- 资源追踪：子脚本运行期间登记定时器/观察器/监听，重跑前统一清掉 ----
  const tracked = { intervals: new Set(), timeouts: new Set(), observers: new Set(), listeners: [] };
  let intercepting = false;
  function wrapTimers(win) {
    const si = win.setInterval.bind(win), st = win.setTimeout.bind(win);
    const ci = win.clearInterval.bind(win), ct = win.clearTimeout.bind(win);
    win.setInterval = (...a) => { const id = si(...a); if (intercepting) tracked.intervals.add([win, id]); return id; };
    win.setTimeout = (...a) => { const id = st(...a); if (intercepting) tracked.timeouts.add([win, id]); return id; };
    win.clearInterval = (id) => { tracked.intervals.forEach(x => { if (x[1] === id) tracked.intervals.delete(x); }); return ci(id); };
    win.clearTimeout = (id) => { tracked.timeouts.forEach(x => { if (x[1] === id) tracked.timeouts.delete(x); }); return ct(id); };
  }
  function wrapObserver(win) {
    const Orig = win.MutationObserver;
    if (!Orig || Orig.__nekoWrapped) return;
    class Wrapped extends Orig {
      constructor(cb) { super(cb); if (intercepting) tracked.observers.add(this); }
    }
    Wrapped.__nekoWrapped = true;
    win.MutationObserver = Wrapped;
  }
  function wrapListeners(target) {
    if (!target || target.__nekoWrapped) return;
    const add = target.addEventListener.bind(target), remove = target.removeEventListener.bind(target);
    target.addEventListener = (type, fn, opts) => { if (intercepting && fn) tracked.listeners.push([target, type, fn, opts]); return add(type, fn, opts); };
    target.removeEventListener = (type, fn, opts) => {
      for (let i = tracked.listeners.length - 1; i >= 0; i--) { const l = tracked.listeners[i]; if (l[0] === target && l[1] === type && l[2] === fn) tracked.listeners.splice(i, 1); }
      return remove(type, fn, opts);
    };
    try { target.__nekoWrapped = true; } catch (e) {}
  }
  [window, host].forEach(w => { try { wrapTimers(w); wrapObserver(w); wrapListeners(w); } catch (e) {} });
  try { wrapListeners(doc); } catch (e) {}

  // 子脚本注入节点的已知清理名单（禁用/重跑时移除，防旧版残留）
  const CLEAN_SELECTORS = [
    '#fd-panel-adapt-style', '#neko-del-guard-banner', '#neko-del-guard-confirm',
    '#neko-music-dock', '#neko-music-v3-style', '#neko-music-memory-player',
    '#neko-personality-label-style', '.neko-personality-label', '.neko-personality-label-row',
    '#neko-unified-edge-style', '#pvp_balance_bar', '#pvp_countdown', '#pvp_countdown_badge',
    '#neko-ext-groups-style', '.neko-ext-groups-wrap', '#neko-cloud-log-panel', '#neko-script-pager-bar', '.neko-script-pager-bar', '#neko-table-rescue-panel',
  ];
  function teardown() {
    tracked.intervals.forEach(([w, id]) => { try { w.clearInterval(id); } catch (e) {} });
    tracked.timeouts.forEach(([w, id]) => { try { w.clearTimeout(id); } catch (e) {} });
    tracked.observers.forEach(o => { try { o.disconnect(); } catch (e) {} });
    tracked.listeners.forEach(([t, type, fn, opts]) => { try { t.removeEventListener(type, fn, opts); } catch (e) {} });
    tracked.intervals.clear(); tracked.timeouts.clear(); tracked.observers.clear(); tracked.listeners.length = 0;
    CLEAN_SELECTORS.forEach(sel => doc.querySelectorAll(sel).forEach(el => el.remove()));
    collectedButtons.length = 0;
    Object.keys(buttonHandlers).forEach(k => delete buttonHandlers[k]);
  }

  // ---- 按钮合并：子脚本同 iframe 运行，replaceScriptButtons 互相覆盖，拦截合并 ----
  // v3：宿主函数不在求值瞬间捕获死——每次注册现取，关再开时注入时序变了也能补上；
  // 启动立即注册「热更新」不等拉取，缺失时有上限重试（非常驻）。
  const collectedButtons = [];
  const buttonHandlers = {};
  const registeredNames = new Set();
  const origFns = { replace: null, eventOn: null, getButtonEvent: null };
  let registerRetryTimer = null;
  let registerRetries = 0;
  function freshHostFn(name, key) {
    for (const w of [window, host]) {
      try {
        const fn = w[name];
        if (typeof fn === 'function' && !fn.__nekoLoaderWrapper) { origFns[key] = fn; return fn; }
      } catch (e) {}
    }
    return origFns[key];
  }
  function installInterceptors() {
    const origReplace = freshHostFn('replaceScriptButtons', 'replace');
    if (origReplace && !(window.replaceScriptButtons && window.replaceScriptButtons.__nekoLoaderWrapper)) {
      const wrapper = (btns) => {
        if (!intercepting) return (freshHostFn('replaceScriptButtons', 'replace') || origReplace)(btns);
        (btns || []).forEach(b => { if (b && b.name && !collectedButtons.some(x => x.name === b.name)) collectedButtons.push({ name: b.name, visible: b.visible !== false }); });
        registerButtons();
      };
      wrapper.__nekoLoaderWrapper = true;
      try { window.replaceScriptButtons = wrapper; } catch (e) {}
    }
    const origGetButtonEvent = freshHostFn('getButtonEvent', 'getButtonEvent');
    if (origGetButtonEvent && !(window.getButtonEvent && window.getButtonEvent.__nekoLoaderWrapper)) {
      const wrapper = (name) => intercepting ? '__neko_btn__' + name : (freshHostFn('getButtonEvent', 'getButtonEvent') || origGetButtonEvent)(name);
      wrapper.__nekoLoaderWrapper = true;
      try { window.getButtonEvent = wrapper; } catch (e) {}
    }
    const origEventOn = freshHostFn('eventOn', 'eventOn');
    if (origEventOn && !(window.eventOn && window.eventOn.__nekoLoaderWrapper)) {
      const wrapper = (ev, fn) => {
        if (intercepting && typeof ev === 'string' && ev.startsWith('__neko_btn__')) {
          const name = ev.slice('__neko_btn__'.length);
          (buttonHandlers[name] = buttonHandlers[name] || []).push(fn);
          return;
        }
        return (freshHostFn('eventOn', 'eventOn') || origEventOn)(ev, fn);
      };
      wrapper.__nekoLoaderWrapper = true;
      try { window.eventOn = wrapper; } catch (e) {}
    }
    return origFns;
  }
  // 插件形态给子脚本补按钮 API 垫片（酒馆助手不在时也不崩）
  if (typeof window.replaceScriptButtons !== 'function') window.replaceScriptButtons = (btns) => { (btns||[]).forEach(b=>{ if(b&&b.name&&!collectedButtons.some(x=>x.name===b.name)) collectedButtons.push({name:b.name,visible:b.visible!==false}); }); };
  if (typeof window.getButtonEvent !== 'function') window.getButtonEvent = (name) => '__neko_btn__' + name;
  if (typeof window.eventOn !== 'function') window.eventOn = (ev, fn) => { if (typeof ev==='string' && ev.startsWith('__neko_btn__')) { const n=ev.slice(12); (buttonHandlers[n]=buttonHandlers[n]||[]).push(fn); } };
  [window.replaceScriptButtons, window.getButtonEvent, window.eventOn].forEach(f=>{ try{ f.__nekoLoaderWrapper = true; }catch(e){} });
  function registerButtons() {
    installInterceptors();
    const { replace: origReplace, eventOn: origEventOn, getButtonEvent: origGetButtonEvent } = origFns;
    if (!origReplace || !origEventOn || !origGetButtonEvent) {
      // 插件形态无酒馆助手按钮 API：子脚本按钮收集到加载器面板里点（见 openPanel 脚本按钮区），不重试不常驻
      renderStatusBadge();
      return true;
    }
    registerRetries = 0;
    // 每次都全量重注册按钮表（守卫只防重复派发绑定，不防按钮表刷新）
    origReplace([{ name: '热更新', visible: true }, ...collectedButtons.filter(b => b.name !== '热更新')]);
    const ensure = (name, dispatch) => {
      if (registeredNames.has(name)) return;
      registeredNames.add(name);
      origEventOn(origGetButtonEvent(name), dispatch);
    };
    ensure('热更新', () => openPanel());
    collectedButtons.forEach(({ name }) => {
      if (name !== '热更新') ensure(name, (...args) => (buttonHandlers[name] || []).forEach(fn => { try { fn(...args); } catch (e) { console.error('[loader] button', name, e); } }));
    });
    return true;
  }

  // ---- 拉取 ----
  async function fetchRepoFile(path) {
    const mock = store.getItem('neko_loader_mock_base');
    if (mock && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(mock)) {
      const r = await fetchTimeout(mock.replace(/\/$/, '') + '/' + path, { cache: 'no-store' });
      if (!r.ok) throw new Error('mock ' + r.status);
      return await r.text();
    }
    if (!cfg.token) throw new Error('未填 token');
    const r = await fetchTimeout('https://api.github.com/repos/' + REPO + '/contents/' + path + '?ref=' + BRANCH, {
      headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github.raw+json' },
      cache: 'no-store',
    });
    if (!r.ok) throw new Error('GitHub ' + r.status);
    return await r.text();
  }
  async function fetchAll() {
    const manifest = JSON.parse(await fetchRepoFile('manifest.json'));
    if (!manifest || !Array.isArray(manifest.scripts)) throw new Error('清单格式不对（缺 scripts）');
    manifest.scripts = manifest.scripts.filter(x => x && x.slug && x.file);
    if (!manifest.scripts.length) throw new Error('清单里没有脚本');
    const codes = {};
    for (const s of manifest.scripts) codes[s.slug] = await fetchRepoFile(s.file);
    const pack = { manifest, codes, fetchedAt: Date.now() };
    updateAvailable = '';
    try { store.setItem(CACHE_KEY, JSON.stringify(pack)); } catch (e) { console.warn('[loader] cache save fail', e); }
    return pack;
  }
  function readCache() {
    try { const p = JSON.parse(store.getItem(CACHE_KEY) || 'null'); return p && p.manifest && p.codes ? p : null; } catch (e) { return null; }
  }

  let currentPack = null;
  let loadSource = '';
  let hasRun = false;
  let runGen = 0;
  function runPack(pack) {
    if (hasRun) teardown();
    hasRun = true;
    currentPack = pack;
    intercepting = true;
    const results = [];
    for (const s of pack.manifest.scripts) {
      if (cfg.disabled.includes(s.slug)) { results.push(s.name + ' 已禁用跳过'); continue; }
      try { (0, eval)(pack.codes[s.slug]); results.push(s.name + ' ' + s.version + ' OK'); }
      catch (e) { console.error('[loader]', s.slug, e); results.push(s.name + ' ' + s.version + ' 失败:' + (e && e.message)); }
    }
    // 子脚本异步登记按钮/定时器的一小段时间仍算子脚本资源，延迟关拦截
    const gen = ++runGen;
    setTimeout(() => { if (gen === runGen) { intercepting = false; registerButtons(); } }, 1500);
    registerButtons();
    host.__nekoLoader = { version: LOADER_VER, source: loadSource, manifest: pack.manifest, results };
    return results;
  }

  // ---- 面板 ----
  function openPanel() {
    ensureStyle();
    // v5 手动拉：开面板不自动查清单
    doc.getElementById('neko-loader-panel')?.remove();
    const wrap = doc.createElement('div');
    wrap.id = 'neko-loader-panel';
    // v1.2 非全屏浮窗：居中偏上、宽度随屏、可拖（标题栏）可调（右下角），不占满顶部挡热更新
    wrap.style.cssText = 'position:fixed;left:50%;top:6dvh;transform:translateX(-50%);width:min(560px,calc(100vw - 16px));max-height:88dvh;z-index:2147483000;box-sizing:border-box';
    const glow = 'border:1px solid hsl(from var(--SmartThemeQuoteColor,#e18a24) h 50% 68%);box-shadow:0 0 6px hsl(from var(--SmartThemeQuoteColor,#e18a24) h 45% 82%)';
    const rows = (currentPack?.manifest?.scripts || []).map(s =>
      '<label class="neko-loader-script"><input type="checkbox" data-slug="' + esc(s.slug) + '"' + (cfg.disabled.includes(s.slug) ? '' : ' checked') + '> ' + esc(s.name) + ' <b>' + esc(s.version) + '</b></label>').join('');
    wrap.innerHTML = '<div class="neko-loader-card" style="background:var(--SmartThemeBlurTintColor,#222);color:var(--SmartThemeBodyColor,#eee);' + glow + ';border-radius:4px;width:100%;max-height:88dvh;overflow:auto;resize:both;padding:12px 16px 16px;box-sizing:border-box">'
      + '<div id="neko-loader-head" style="display:flex;align-items:center;gap:8px;margin-bottom:8px;cursor:move;touch-action:none"><div style="font-weight:700;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">脚本热更新加载器 ' + LOADER_VER + '</div>'
      + '<button id="neko-loader-min" title="最小化" aria-label="最小化" style="flex:0 0 auto;width:36px;height:36px;padding:0;border-radius:4px;background:transparent;color:inherit;cursor:pointer;' + glow + '">−</button>'
      + '<button id="neko-loader-close" title="关闭" aria-label="关闭" style="flex:0 0 auto;width:36px;height:36px;padding:0;border-radius:4px;background:transparent;color:inherit;cursor:pointer;' + glow + '">×</button></div>'
      + '<div style="opacity:.85;margin-bottom:6px">来源：' + (loadSource || '未加载') + (currentPack ? ' · 清单 ' + currentPack.manifest.updated : '') + '</div>'
      + '<div id="neko-loader-update-banner" style="display:' + (updateAvailable ? '' : 'none') + ';margin-bottom:10px;padding:6px 8px;border:1px solid #d8a723;border-radius:4px">● 有新版清单 ' + esc(updateAvailable) + '，点「立即更新」</div>'
      + '<div id="neko-loader-last-result" style="opacity:.95;margin-bottom:10px;padding:6px 8px;border:1px solid hsl(from var(--SmartThemeQuoteColor,#e18a24) h 50% 68%);border-radius:4px">' + esc(lastResultText()) + '</div>'
      + '<div style="margin-bottom:6px">只读 token（存酒馆服务器随账号同步，电脑贴一次手机自动读；务必只勾本仓库 Contents 只读，云酒馆站方能看到 settings）</div>'
      + '<input id="neko-loader-token" type="password" placeholder="github_pat_..." value="' + (cfg.token ? '••••••••' : '') + '" style="width:100%;box-sizing:border-box;padding:10px;border-radius:4px;background:transparent;color:inherit;' + glow + '">'
      + '<div style="margin:12px 0 4px">脚本（勾选启用，立即生效不用刷新）</div>' + (rows ? '<div class="neko-loader-row">' + rows + '</div>' : '<div>暂无清单，先填 token 点立即更新</div>')
      + '<div id="neko-loader-status" style="min-height:20px;margin:10px 0;opacity:.9"></div>'
      + '<div class="neko-loader-row">'
      + '<button id="neko-loader-save" style="padding:10px 14px;border-radius:4px;background:transparent;color:inherit;cursor:pointer;' + glow + '">保存 token</button>'
      + '<button id="neko-loader-update" style="padding:10px 14px;border-radius:4px;background:transparent;color:inherit;cursor:pointer;' + glow + '">立即更新</button>'
      + '<button id="neko-loader-plugins" style="padding:10px 14px;border-radius:4px;background:transparent;color:inherit;cursor:pointer;' + glow + '">手动拉新插件</button>'
      + '</div>'
      + (collectedButtons.length ? '<div style="margin-top:12px"><div style="font-weight:700;margin-bottom:6px">脚本按钮</div><div class="neko-loader-row">' + collectedButtons.map(b=>'<button data-script-btn="'+esc(b.name)+'" style="padding:8px 12px;border-radius:4px;background:transparent;color:inherit;cursor:pointer;'+glow+'">'+esc(b.name)+'</button>').join('') + '</div></div>' : '')
      + '<div class="neko-loader-row" style="margin-top:12px"><button id="neko-loader-self-update" style="padding:10px 14px;border-radius:4px;background:transparent;color:inherit;cursor:pointer;' + glow + '">热更新加载器插件</button></div>'
      + '<div id="neko-loader-plugin-list" style="margin-top:12px"></div></div>';
    doc.body.appendChild(wrap);
    const status = wrap.querySelector('#neko-loader-status');
    const closePanel = () => { doc.removeEventListener('pointerdown', outsideClose, true); wrap.remove(); };
    const outsideClose = e => {
      if (wrap.contains(e.target)) return;
      if (e.target.closest && e.target.closest('#neko-loader-badge,#neko-loader-open')) return;
      closePanel();
    };
    wrap.querySelector('#neko-loader-close').onclick = closePanel;
    wrap.querySelector('#neko-loader-min').onclick = () => { closePanel(); renderStatusBadge(); };
    // 点外部必关：捕获阶段监听，面板渲染错位/盖住顶部时也关得掉；延一拍挂防开面板同一次点击误关
    setTimeout(() => doc.addEventListener('pointerdown', outsideClose, true), 0);
    // 标题栏拖动（指针事件，手机电脑通用）；拖动后去掉居中 transform 改 left/top 定位并夹在屏内
    const head = wrap.querySelector('#neko-loader-head');
    head.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      const r = wrap.getBoundingClientRect();
      wrap.style.transform = 'none'; wrap.style.left = r.left + 'px'; wrap.style.top = r.top + 'px';
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      const move = ev => {
        wrap.style.left = Math.min(Math.max(0, ev.clientX - dx), Math.max(0, innerWidth - 80)) + 'px';
        wrap.style.top = Math.min(Math.max(0, ev.clientY - dy), Math.max(0, innerHeight - 60)) + 'px';
      };
      const up = () => { doc.removeEventListener('pointermove', move); doc.removeEventListener('pointerup', up); };
      doc.addEventListener('pointermove', move); doc.addEventListener('pointerup', up);
    });
    wrap.querySelectorAll('input[data-slug]').forEach(cb => cb.onchange = () => {
      cfg.disabled = [...wrap.querySelectorAll('input[data-slug]:not(:checked)')].map(x => x.dataset.slug);
      saveCfg();
      if (currentPack) { runPack(currentPack); status.textContent = '已立即生效（不用刷新）'; }
    });
    const readToken = () => {
      const v = wrap.querySelector('#neko-loader-token').value.trim();
      if (v && !v.startsWith('••')) { cfg.token = v; saveCfg(); }
      return cfg.token;
    };
    let busy = false;
    const doUpdate = async () => {
      if (busy) return; busy = true;
      readToken();
      status.textContent = '拉取中…';
      try {
        const pack = await fetchAll();
        loadSource = '仓库最新';
        runPack(pack);
        recordResult(true, pack.manifest.scripts.length + ' 个脚本，已立即生效', pack.manifest.updated);
        status.textContent = '已更新清单 ' + pack.manifest.updated + '（' + pack.manifest.scripts.length + ' 个脚本），已立即生效不用刷新';
        toast('拉取成功 · 清单 ' + pack.manifest.updated + '（' + pack.manifest.scripts.length + ' 个脚本）已立即生效', 'success');
        setTimeout(() => { if (doc.body.contains(wrap)) openPanel(); }, 800);
      } catch (e) {
        recordResult(false, e.message + '（旧版照常运行）', currentPack?.manifest?.updated || '');
        status.textContent = '拉取失败：' + e.message + '（旧版照常运行）';
        toast('拉取失败：' + e.message + '（旧版照常运行）', 'error');
      } finally { busy = false; }
    };
    wrap.querySelector('#neko-loader-save').onclick = () => {
      readToken();
      status.textContent = cfg.token ? 'token 已存酒馆服务器（跨设备同步），拉取中…' : '还没填 token';
      if (cfg.token) doUpdate();
    };
    wrap.querySelector('#neko-loader-update').onclick = doUpdate;
    wrap.querySelectorAll('button[data-script-btn]').forEach(btn => btn.onclick = () => { (buttonHandlers[btn.dataset.scriptBtn]||[]).forEach(fn=>{try{fn()}catch(e){console.error('[loader] button',e)}}); });
    wrap.querySelector('#neko-loader-self-update').onclick = async (ev) => {
      const btn = ev.currentTarget; if (btn.disabled) return; btn.disabled = true; btn.textContent = '拉取中…';
      try {
        const r = await fetchTimeout('https://raw.githubusercontent.com/nekomuse97/neko-loader/master/index.js', { cache: 'no-store' }, 20000);
        if (!r.ok) throw new Error('GitHub ' + r.status);
        const code = await r.text();
        if (!code.includes('neko 加载器插件')) throw new Error('拉到的不是加载器插件，已取消');
        teardown();
        doc.getElementById('neko-loader-badge')?.remove();
        doc.getElementById('neko-loader-panel')?.remove();
        (0, eval)(code);
        toast('加载器插件本次已更新；刷新后回已装版，落盘要去扩展页点更新', 'success');
      } catch (e) { btn.disabled = false; btn.textContent = '热更新加载器插件'; toast('插件热更新失败：' + e.message, 'error'); }
    };
    // 手动拉新插件：点才拉清单（不自动查），列未装插件，一键安装（安装前确认，只认 nekomuse97 仓库）
    wrap.querySelector('#neko-loader-plugins').onclick = async () => {
      if (busy) return; busy = true;
      readToken();
      const list = wrap.querySelector('#neko-loader-plugin-list');
      list.innerHTML = '<div>拉清单中…</div>';
      try {
        const manifest = JSON.parse(await fetchRepoFile('manifest.json'));
        const plugins = Array.isArray(manifest.plugins) ? manifest.plugins.filter(x => x && x.name && /^https:\/\/github\.com\/nekomuse97\/[\w.-]+$/.test(x.url || '')) : [];
        let installed = [];
        try {
          const r = await fetchTimeout('/api/extensions/discover', { cache: 'no-store' }, 8000);
          if (r.ok) installed = (await r.json()).map(x => String(x.name || '').toLowerCase());
        } catch (e) {}
        const isInstalled = pl => installed.some(n => n.includes(String(pl.folder || pl.url.split('/').pop()).toLowerCase()));
        const newScripts = (manifest.scripts || []).filter(x => !(currentPack?.manifest?.scripts || []).some(y => y.slug === x.slug));
        if (!plugins.length && !newScripts.length) { list.innerHTML = '<div>清单里暂无新插件（写好了推仓库后再点这里拉）</div>'; return; }
        list.innerHTML = '<div style="font-weight:700;margin-bottom:6px">新插件（手动拉取 · 清单 ' + esc(manifest.updated || '') + '）</div>'
          + plugins.map((pl, i) => '<div class="neko-loader-plugin"><span>' + esc(pl.name) + (pl.desc ? ' <span style="opacity:.75">' + esc(pl.desc) + '</span>' : '') + '</span>'
            + (isInstalled(pl) ? '<span style="opacity:.75">已装</span>' : '<button data-plugin="' + i + '" style="padding:6px 12px;border-radius:4px;background:transparent;color:inherit;cursor:pointer;' + glow + '">一键安装</button>') + '</div>').join('')
          + (newScripts.length ? '<div style="margin-top:8px">清单有新脚本：' + newScripts.map(x => esc(x.name)).join('、') + '，点「立即更新」装上</div>' : '');
        list.querySelectorAll('button[data-plugin]').forEach(btn => btn.onclick = async () => {
          const pl = plugins[Number(btn.dataset.plugin)];
          if (!pl || btn.disabled) return;
          if (!host.confirm('是否安装「' + pl.name + '」？\n' + pl.url)) return;
          btn.disabled = true; btn.textContent = '安装中…';
          try {
            const headers = { 'Content-Type': 'application/json' };
            try { Object.assign(headers, stCtx()?.getRequestHeaders?.() || {}); } catch (e) {}
            const r = await fetchTimeout('/api/extensions/install', { method: 'POST', headers, body: JSON.stringify({ url: pl.url, global: false, branch: '' }) }, 120000);
            if (!r.ok) throw new Error((await r.text()).slice(0, 200) || ('HTTP ' + r.status));
            btn.textContent = '已装，刷新生效';
            toast('插件「' + pl.name + '」安装成功，刷新酒馆生效', 'success');
          } catch (e) {
            btn.disabled = false; btn.textContent = '一键安装';
            toast('插件安装失败：' + e.message, 'error');
          }
        });
      } catch (e) {
        list.innerHTML = '<div>拉清单失败：' + esc(e.message) + '（没写好/没推仓库时拉不到，写好后再点）</div>';
      } finally { busy = false; }
    };
  }

  // 扩展设置抽屉入口（插件形态）：设置页也能打开面板
  try {
    const mountSettings = () => {
      ensureStyle();
      const box = doc.querySelector('#extensions_settings2, #extensions_settings');
      if (!box || doc.getElementById('neko-loader-settings')) return;
      const d = doc.createElement('div'); d.id = 'neko-loader-settings';
      d.innerHTML = '<div class="inline-drawer"><div class="inline-drawer-toggle inline-drawer-header"><b>neko 加载器</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div><div class="inline-drawer-content"><p>脚本/插件热更新、手动拉新插件都在这里。</p><button id="neko-loader-open" class="menu_button">打开加载器面板</button></div></div>';
      box.appendChild(d);
      d.querySelector('#neko-loader-open').onclick = () => openPanel();
    };
    mountSettings();
    setTimeout(mountSettings, 3000);
  } catch (e) {}
  // ---- 启动 ----
  registerButtons(); // 先把 QR「热更新」挂上，不等拉取（拉取慢/挂时也能点开填 token）
  renderStatusBadge();
  // v1.2 首开零拉取：启动绝不 fetch GitHub，只跑本地缓存；没缓存就等手动点「立即更新」。
  // 旧版启动串行拉清单+12 脚本共 13 个请求，手机首开输入卡、卡 33% 的嫌疑源，先砍掉。
  (async () => {
    for (let i = 0; i < 12 && !mergeServerCfg(); i++) await new Promise(r => setTimeout(r, 250));
    const cache = readCache();
    if (cache) {
      loadSource = '本地缓存（首开零拉取，点立即更新拉最新）';
      const r = runPack(cache);
      console.log('[loader]', r);
    } else {
      loadSource = '未加载（首开零拉取，点立即更新拉取）';
      registerButtons();
      renderStatusBadge();
    }
  })();
})();
