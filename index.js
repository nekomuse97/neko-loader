// neko 加载器插件 v1（扩展插件形态）：后续脚本/插件都走这里，热更新平移到插件。
// 装一次：扩展页填 https://github.com/nekomuse97/neko-loader 安装；面板贴只读 token。
// 导入一次：面板贴只读 token 存酒馆服务器（extensionSettings 随 settings.json），电脑贴一次手机自动读；启动拉私有仓库最新脚本运行，失败回退本地缓存。
// v2：立即更新/勾选启用都免刷新立即生效——dispose 旧子脚本 scope/注入节点后重跑新版。
// v3：启动立即注册 QR「热更新」不等拉取；宿主函数每次现取、缺失有上限重试，脚本关再开按钮不丢。
// v4：token 改存酒馆服务器侧跨设备同步，localStorage 旧 token 自动迁移上服务器。
// v5：不自动查清单（无定时/切前台/开面板检查）；面板手动点「拉新插件」才拉清单，列未装插件一键安装。烤bug：拉取超时、清单校验、字段转义、防连点、mock 只认本机、重跑拦截代次。
// v1.9.2：契约收口——默认休眠：无后台自动查新（启动/切前台/联网恢复触发全删），面板打开查一次只提示、手动「立即更新」才拉取生效；全局列表单向最小写（只在手动更新时写一次、变更才写，认哈希改名/删掉不加塞、未启用单点加回、开关真绑定不变）；资源只认 createScriptScope 一套登记（全局定时器/观察器/监听包装追踪下线，无 scope 旧脚本不再兜底）；就绪判定只认 APP_READY 事件+单次超时兜底，无轮询。
// v1.8.6：视觉控件小修——点按区统一36起（标签/按钮/输入/折叠头）、按压与键盘焦点与禁用态有反馈、窄屏390长按钮名换行不溢出、标签窄屏收左右内距（凹角连体不动）；配色与逻辑不动。
// v1.8.5：字体继承修正（sir 定）——糖果色不用汇文，面板/提示/设置字体 inherit 酒馆宿主（--mainFontFamily 兜底），不再加载汇文字体子集；字号三档标题15/正文13/小字11、行高1.5、间距4倍数、按钮高32起。
// v1.7.2：面板视觉改版（sir 批注图）——标题居中，粉区版本/仓库/最近更新，黄区 token 填写+说明，黄区在用脚本列表，绿区未启用脚本列表，糖果色分区。
// v1.7.1：没见过的新脚本首次进全局开启+按钮显；见过后删掉的记墓碑不加塞，关掉的不复活，手动更新写回保 enabled/button 并补齐清单按钮。
// v1.7.0：立即更新只拉全局脚本里开启在用的；全局删掉/关掉的不拉、不跑、不加塞回来，写回只换已有条目。
// v1.6.9：面板脚本区只列版本无勾选（开关归全局），立即更新上移、列表下降。
// v1.6.8：加载器自更新进面板顶部——开面板查版、NEW 按钮三源拉最高版原地变身不刷新，落盘尝试+缓存 bootstrap 跨刷新接管，云酒馆不支持单个更新也不用大刷。
// v1.1：面板/提示强制横排（防窄屏挤成竖排对联）；字号跟随酒馆 --mainFontSize；状态点改纯字符 ● 不用 emoji；自更新分支改 master（原 main 拉不到）。
// v1.2：首开零拉取（只跑本地缓存，点「立即更新」才拉 GitHub）；面板非全屏可拖可调、右上角 −×、点外部必关、关闭不用汉字；字体名补全 HuiWenMingChao 等写法（仍只是指定字体名，设备/主题没加载汇文明朝体时回退酒馆字体，不冒充已内置）。
(() => {
  const LOADER_VER = 'v1.9.6';
  const LOADER_SEMVER = '1.9.6';
  const cmpVer = (a, b) => {
    const pa = String(a || '0').split('.').map(x => parseInt(x, 10) || 0);
    const pb = String(b || '0').split('.').map(x => parseInt(x, 10) || 0);
    for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0); }
    return 0;
  };
  // v1.6.8 自更新 bootstrap：面板拉到的新版存本地缓存，刷新时已装旧版先让位给缓存新版，不用扩展页单个更新、不大刷。
  try {
    const selfCache = JSON.parse(window.localStorage.getItem('neko_loader_self_v1') || 'null');
    if (selfCache && selfCache.code && cmpVer(selfCache.version, LOADER_SEMVER) > 0 && window.__nekoLoaderSelfBoot !== selfCache.version) {
      window.__nekoLoaderSelfBoot = selfCache.version;
      (0, eval)(selfCache.code);
      return;
    }
  } catch (e) { try { window.localStorage.removeItem('neko_loader_self_v1'); } catch (e2) {} }
  // 实例代次：自更新原地变身后旧实例的监听/查新/按钮派发全部失效，不双跑。
  const myGen = (window.__nekoLoaderGen = (window.__nekoLoaderGen || 0) + 1);
  const isCurrent = () => window.__nekoLoaderGen === myGen;
  window.__nekoLoaderVersion = LOADER_SEMVER;
  const REPO = 'nekomuse97/tavern-helper-scripts';
  const BRANCH = 'main';
  const CFG_KEY = 'neko_loader_cfg_v1';
  const CACHE_KEY = 'neko_loader_cache_v1';
  const RESULT_KEY = 'neko_loader_last_result_v1';
  const host = window;
  const doc = host.document;
  // 生命周期壳底座（第一批，哈吉米审定）：子脚本观察器/监听/定时器全经 createScriptScope 登记，
  // 同名新实例创建自动 dispose 旧实例，源头杜绝引用拿错销毁失效与热更新叠代。
  // 脚本自带同实现兜底（酒馆助手直装无加载器时）；此处先定义，子脚本 eval 时直接用底座版。
  /* 生命周期壳 createScriptScope v2（哈吉米模板+第一批合并）：观察器/监听/定时器全经它登记，
     同名新实例自动 dispose 旧实例防叠代；回调 guard 错误计数熔断；流式期间可暂停观察器。 */
  if (!host.__nekoCreateScriptScope || (host.__nekoScopeVersion || 0) < 2) {
    host.__nekoScopeVersion = 2;
    host.__nekoScriptScopes = host.__nekoScriptScopes || {};
    host.__nekoStreamState = host.__nekoStreamState || { active: false, listeners: new Set() };
    host.__nekoSetStreaming = function (active) {
      const st = host.__nekoStreamState;
      if (st.active === !!active) return;
      st.active = !!active;
      st.listeners.forEach(fn => { try { fn(st.active); } catch (e) {} });
    };
    host.__nekoCreateScriptScope = function (name, options) {
      const maxErrors = (options && options.maxErrors) || 10;
      const prev = host.__nekoScriptScopes[name];
      if (prev) { try { prev.dispose(); } catch (e) {} }
      const observers = new Set(), listeners = [], intervals = new Set(), timeouts = new Set(), cleanups = [];
      let disposed = false, errorCount = 0;
      const guard = fn => function (...args) {
        if (disposed) return;
        try { return fn.apply(this, args); } catch (err) {
          errorCount += 1;
          try { options && options.onError && options.onError(err, errorCount); } catch (e) {}
          if (errorCount >= maxErrors) { try { console.error('[' + name + '] 错误达上限自动熔断卸载', err); } catch (e) {} scope.dispose(); }
        }
      };
      const onStreamChange = active => {
        if (disposed) return;
        observers.forEach(en => {
          if (!en.pauseOnStream) return;
          if (active && !en.paused) { try { en.ob.disconnect(); } catch (e) {} en.paused = true; }
          else if (!active && en.paused) { try { en.ob.observe(en.target, en.options); } catch (e) {} en.paused = false; }
        });
      };
      const scope = {
        name,
        isDisposed: () => disposed,
        isStreaming: () => host.__nekoStreamState.active,
        watch(target, options2, cb, opts) {
          const en = { ob: new host.MutationObserver(guard(cb)), target, options: options2, pauseOnStream: !!(opts && opts.pauseOnStream), paused: false };
          if (en.pauseOnStream && host.__nekoStreamState.active) en.paused = true;
          else en.ob.observe(target, options2);
          observers.add(en);
          return en.ob;
        },
        on(target, type, fn, opts) {
          const wrapped = guard(fn);
          target.addEventListener(type, wrapped, opts);
          const rec = [target, type, wrapped, opts];
          listeners.push(rec);
          return () => { try { target.removeEventListener(type, wrapped, opts); } catch (e) {} const i = listeners.indexOf(rec); if (i >= 0) listeners.splice(i, 1); };
        },
        interval(fn, ms) { const id = host.setInterval(guard(fn), ms); intervals.add(id); return id; },
        timeout(fn, ms) {
          const id = host.setTimeout(() => { timeouts.delete(id); guard(fn)(); }, ms);
          timeouts.add(id); return id;
        },
        clearInterval(id) { intervals.delete(id); host.clearInterval(id); },
        clearTimeout(id) { timeouts.delete(id); host.clearTimeout(id); },
        add(fn) { cleanups.push(fn); return fn; },
        addCleanup(fn) { cleanups.push(fn); return fn; },
        counts() { return { observers: observers.size, paused: [...observers].filter(e => e.paused).length, listeners: listeners.length, intervals: intervals.size, timeouts: timeouts.size, errors: errorCount, disposed }; },
        dispose() {
          if (disposed) return; disposed = true;
          host.__nekoStreamState.listeners.delete(onStreamChange);
          observers.forEach(en => { try { en.ob.disconnect(); } catch (e) {} }); observers.clear();
          listeners.splice(0).forEach(([t, type, fn, opts]) => { try { t.removeEventListener(type, fn, opts); } catch (e) {} });
          intervals.forEach(id => host.clearInterval(id)); intervals.clear();
          timeouts.forEach(id => host.clearTimeout(id)); timeouts.clear();
          cleanups.splice(0).reverse().forEach(fn => { try { fn(); } catch (e) {} });
          if (host.__nekoScriptScopes[name] === scope) delete host.__nekoScriptScopes[name];
        },
      };
      host.__nekoStreamState.listeners.add(onStreamChange);
      host.__nekoScriptScopes[name] = scope;
      return scope;
    };
  }
  const loaderScope = host.__nekoCreateScriptScope('neko-loader');
  // 原生定时器留一份：加载器自己的 toast 超时不经子脚本 scope，防被误清成永久方块。
  const nativeSetTimeout = host.setTimeout.bind(host);
  const nativeClearTimeout = host.clearTimeout.bind(host);
  const store = (() => { try { return host.localStorage; } catch (e) { return localStorage; } })();
  const cfg = (() => { try { return JSON.parse(store.getItem(CFG_KEY) || '{}'); } catch (e) { return {}; } })();
  cfg.disabled = []; // 旧勾选名单作废，启用关闭归全局列表
  delete cfg.hideBadge; delete cfg.badgeDefaultV166;
  // 清理名单（契约）：不装/停用项残留只在此一处摘 DOM/样式，不留兼容壳、不加新守卫。
  const CLEANUP_IDS = ['neko-loader-badge', 'neko-loader-font', 'neko-font-guard-v2', 'neko-font-guard-v3', 'neko-font-guard-v4', 'neko-loader-toast-queue'];
  CLEANUP_IDS.forEach(id => { try { doc.getElementById(id)?.remove(); } catch (e) {} });
  // v4 服务器侧持久化：extensionSettings 随酒馆 settings.json 存服务器，换设备登录同一酒馆即可读到 token。
  const SERVER_KEY = 'neko_loader_v4';
  const stCtx = () => { try { return host.SillyTavern.getContext(); } catch (e) { return null; } };
  let serverReady = false;
  // v1.5 守门员修复：酒馆加载中抢首屏。APP_READY 前不注册按钮、不挂设置抽屉；就绪后才一次性挂上。APP_READY 已先行
  // 触发时靠预加载层消失+设置区已填充判定，单次 15 秒超时兜底防永远不显示（无轮询）。
  let appReady = false;
  const readyCallbacks = [];
  function whenAppReady(cb) { if (appReady) { try { cb(); } catch (e) {} } else readyCallbacks.push(cb); }
  function installWindowGuard() {
  /* neko 窗口守卫（唯一一处，加载器所有；切片2打回重收口删 12 份脚本副本）（2026-12-27 sir 定）：全部脚本窗口非全屏、可拖、可调、右上角 − 最小化悬浮 + × 关闭、
     点外部关（内部报错也关得掉）、汇文明朝体字号跟随酒馆；聊天页专属条（报错/额度/音乐/贴边/徽章）二级页隐藏。
     v2 修 v1：只有 × 没 −；云日志新版面板扫不到（改原生自带 −，守卫不重复套）；重开丢 ×/◢/点外部关
     （cleanup 清标记、chrome 丢了重套）；酒馆弹窗覆盖补全（认 neko 标记弹窗）；modal 弹窗 chrome 挂进弹窗内
     （挂 body 会被 top layer 压住点不到）；去掉每次点击全扫。
     零常驻占用：只监听具体挂载点（抽屉本体 class/open、body/documentElement 直接子节点、dialog 本体 open），防抖扫描；无轮询、无 body 全子树观察。 */
  ;(function () { try {
    var host = (window.parent && window.parent !== window) ? window.parent : window;
    var doc = host.document;
    /* 字体守卫已砍（2026-12-30 sir 令）：禁全局字体/全页重算，面板字体走各自作用域选择器；只清旧守卫残留。 */
    ['neko-font-guard-v2','neko-font-guard-v3','neko-font-guard-v4'].forEach(function(id){var o=doc.getElementById(id);if(o)o.remove();});
    if (host.__nekoWindowGuardV2) { host.__nekoWindowGuardV2.scan(); return; }
    var guardScope = host.__nekoCreateScriptScope('window-guard'); /* 守卫单例 scope：只有真正安装守卫的副本创建，观察器/监听/定时器全经它登记 */
    guardScope.add(function () { if (host.__nekoWindowGuardV2 && host.__nekoWindowGuardV2.scope === guardScope) delete host.__nekoWindowGuardV2; });
    guardScope.add(function () { var w=doc.getElementById('neko-window-guard-style'); if(w)w.remove(); if(doc.body)doc.body.classList.remove('neko-secondary-open'); });
    var ws = doc.getElementById('neko-window-guard-style') || doc.createElement('style');
    ws.id = 'neko-window-guard-style';
    ws.textContent = '.neko-win{position:fixed!important;margin:0!important;transform:none!important;box-sizing:border-box!important;'
      + 'max-width:calc(100vw - 16px)!important;max-height:calc(100dvh - 16px)!important;resize:both;overflow:auto!important}'
      + 'dialog.neko-win{padding:0!important}dialog.neko-win::backdrop{background:rgba(0,0,0,.35)}'
      + '.neko-win .popup-body{height:100%;display:flex;flex-direction:column;box-sizing:border-box}'
      + '.neko-win .popup-content{flex:1 1 auto;min-height:0;overflow:auto}'
      + '.neko-win.neko-win-shade{overflow:hidden!important;height:46px!important;min-height:46px!important;max-height:46px!important}'
      + '.neko-win-btn{position:fixed;z-index:2147483646;width:32px;height:32px;padding:0;border-radius:8px;cursor:pointer;'
      + 'background:#fffdf8;color:#2b2326;'
      + 'border:1.5px solid #2b2326;box-shadow:none;'
      + 'font-size:calc(var(--mainFontSize,15px)*1.1);line-height:1;writing-mode:horizontal-tb}'
      + '.neko-win-grip{position:fixed;z-index:2147483646;width:28px;height:28px;cursor:nwse-resize;touch-action:none;'
      + 'color:#2b2326;opacity:.75;font-size:calc(var(--mainFontSize,15px)*0.93);line-height:28px;text-align:center;user-select:none;-webkit-user-select:none}'
      + '.neko-win-chip{position:fixed;z-index:2147483646;display:flex;align-items:center;gap:2px;padding:2px 4px 2px 10px;border-radius:8px;'
      + 'background:#fffac2;'
      + 'color:#2b2326;border:1.5px solid #2b2326;'
      + 'box-shadow:none;cursor:pointer;touch-action:none;'
      + 'font-size:calc(var(--mainFontSize,15px)*0.87);line-height:1.6;writing-mode:horizontal-tb;white-space:nowrap}'
      + '.neko-win-chip button{flex:none;width:28px;height:28px;padding:0;border:none;background:transparent;color:inherit;cursor:pointer;font-size:inherit;line-height:1}'
      + '.neko-win-btn:active,.neko-win-chip button:active{transform:scale(.94)}'
      /* 聊天页专属条二级页隐藏：抽屉（世界书/插件/表格等）或弹窗打开时一律不串页盖人，纯 CSS 即时生效不靠轮询 */
      + 'body.neko-secondary-open #pvp_countdown_badge,'
      + 'body.neko-secondary-open #pvp_balance_bar,'
      + 'body.neko-secondary-open #neko-music-dock,'
      + 'body.neko-secondary-open .neko-unified-entry,'
      + 'body.neko-secondary-open #neko-edge-toggle,'
      + 'body.neko-secondary-open #neko-lag-mini,'
      + 'body.neko-secondary-open #neko-del-guard-banner,'
      + 'body.neko-secondary-open #pvp_countdown_badge,body.neko-secondary-open #pvp_balance_bar,'
      + 'body.neko-secondary-open #neko-music-dock,body.neko-secondary-open .neko-unified-entry,'
      + 'body.neko-secondary-open #neko-edge-toggle,body.neko-secondary-open #neko-lag-mini'
      + '{display:none!important}';
    if (!ws.isConnected) (doc.head || doc.documentElement).appendChild(ws);
    function ctx() { try { return host.SillyTavern && host.SillyTavern.getContext ? host.SillyTavern.getContext() : null; } catch (e) { return null; } }
    function loadGeo() {
      try { var c = ctx(); if (c && c.extensionSettings && c.extensionSettings.neko_window_guard) return c.extensionSettings.neko_window_guard; } catch (e) {}
      try { return JSON.parse(host.localStorage.getItem('neko_window_guard') || '{}'); } catch (e) { return {}; }
    }
    var geo = loadGeo() || {};
    var saveTimer = null;
    function saveGeo() {
      guardScope.clearTimeout(saveTimer);
      saveTimer = guardScope.timeout(function () {
        try { var c = ctx(); if (c && c.extensionSettings) { c.extensionSettings.neko_window_guard = geo; if (c.saveSettingsDebounced) c.saveSettingsDebounced(); } } catch (e) {}
        try { host.localStorage.setItem('neko_window_guard', JSON.stringify(geo)); } catch (e) {}
      }, 300);
    }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function applyWin(el, key, closeFn, opts) {
      if (!el) return;
      var prev = el.__nekoWinV2;
      if (prev) {
        if (prev.chromeConnected()) return;
        prev.cleanup(); // chrome 被宿主重绘冲掉：清旧状态重套，不丢 ×/−/点外部关
      }
      delete el.__nekoWin; // v1 残留标记不挡 v2
      opts = opts || {};
      var isDialog = el.tagName === 'DIALOG';
      var mount = isDialog ? el : doc.body; // modal 弹窗在 top layer，chrome 挂 body 会被压住
      el.classList.add('neko-win');
      var vw = host.innerWidth || 390, vh = host.innerHeight || 844;
      var rect = el.getBoundingClientRect();
      var g = geo[key] || {};
      var w = clamp(g.w || opts.w || rect.width || 520, 240, vw - 16);
      var h = clamp(g.h || opts.h || rect.height || Math.round(vh * 0.7), 180, vh - 16);
      var x = clamp(g.x != null ? g.x : Math.round((vw - w) / 2), 4, Math.max(4, vw - w - 4));
      var y = clamp(g.y != null ? g.y : Math.round((vh - h) / 2), 4, Math.max(4, vh - h - 4));
      var minimized = false, chipX = null, chipY = null, dead = false;
      var offs = []; /* 本窗口经 guardScope 登记的监听注销函数，cleanup 时全注销防登记泄漏 */
      function place() {
        var ph = minimized && isDialog ? 46 : h;
        if (!(minimized && !isDialog)) {
          el.style.setProperty('left', x + 'px', 'important');
          el.style.setProperty('top', y + 'px', 'important');
          el.style.setProperty('width', w + 'px', 'important');
          el.style.setProperty('height', ph + 'px', 'important');
          el.style.setProperty('right', 'auto', 'important');
          el.style.setProperty('bottom', 'auto', 'important');
        }
        minBtn.style.left = (x + w - 74) + 'px'; minBtn.style.top = (y + 6) + 'px';
        xBtn.style.left = (x + w - 38) + 'px'; xBtn.style.top = (y + 6) + 'px';
        grip.style.left = (x + w - 30) + 'px'; grip.style.top = (y + ph - 30) + 'px';
        var chromeDisplay = minimized && !isDialog ? 'none' : '';
        minBtn.style.display = chromeDisplay; xBtn.style.display = chromeDisplay;
        grip.style.display = minimized ? 'none' : '';
        if (chip) {
          chip.style.display = minimized && !isDialog ? 'flex' : 'none';
          if (chipX != null) { chip.style.left = chipX + 'px'; chip.style.top = chipY + 'px'; }
        }
      }
      function remember() { geo[key] = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }; saveGeo(); }
      function cleanup() {
        if (dead) return; dead = true;
        offs.splice(0).forEach(function (off) { off(); });
        [minBtn, xBtn, grip, chip].forEach(function (n) { if (n) n.remove(); });
        if (ro) ro.disconnect();
        el.classList.remove('neko-win-shade');
        if (el.__nekoWinV2 === state) delete el.__nekoWinV2;
      }
      function doClose() { cleanup(); try { closeFn(); } catch (e) { try { el.remove(); } catch (e2) {} } }
      function setMin(v) {
        minimized = v;
        minBtn.textContent = v ? '▢' : '−';
        minBtn.title = v ? '恢复窗口' : '最小化';
        if (isDialog) {
          el.classList.toggle('neko-win-shade', v);
        } else if (v) {
          el.style.setProperty('display', 'none', 'important');
          if (chipX == null) {
            chipX = clamp(x + w - 120, 4, Math.max(4, host.innerWidth - 124));
            chipY = clamp(y, 4, Math.max(4, host.innerHeight - 40));
          }
        } else {
          el.style.removeProperty('display');
        }
        place();
      }
      var minBtn = doc.createElement('button');
      minBtn.type = 'button'; minBtn.className = 'neko-win-btn neko-win-min'; minBtn.textContent = '−'; minBtn.title = '最小化';
      offs.push(guardScope.on(minBtn, 'click', function (e) { e.stopPropagation(); setMin(!minimized); }));
      mount.appendChild(minBtn);
      var xBtn = doc.createElement('button');
      xBtn.type = 'button'; xBtn.className = 'neko-win-btn neko-win-x'; xBtn.textContent = '×'; xBtn.title = '关闭';
      offs.push(guardScope.on(xBtn, 'click', function (e) { e.stopPropagation(); doClose(); }));
      mount.appendChild(xBtn);
      var grip = doc.createElement('div');
      grip.className = 'neko-win-grip'; grip.textContent = '◢'; grip.title = '拖动调大小';
      mount.appendChild(grip);
      var chip = null;
      if (!isDialog) {
        chip = doc.createElement('div');
        chip.className = 'neko-win-chip';
        var chipLabel = doc.createElement('span');
        chipLabel.textContent = opts.label || key;
        var chipXBtn = doc.createElement('button');
        chipXBtn.type = 'button'; chipXBtn.textContent = '×'; chipXBtn.title = '关闭';
        offs.push(guardScope.on(chipXBtn, 'click', function (e) { e.stopPropagation(); doClose(); }));
        chip.appendChild(chipLabel); chip.appendChild(chipXBtn);
        chip.title = '点恢复窗口，可拖动';
        offs.push(guardScope.on(chip, 'click', function (e) { if (!chip.__moved) setMin(false); }));
        offs.push(guardScope.on(chip, 'pointerdown', function (e) {
          if (e.target === chipXBtn) return;
          var sx = e.clientX, sy = e.clientY, ox = chipX, oy = chipY; chip.__moved = false;
          function mv(ev) {
            if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 6) chip.__moved = true;
            chipX = clamp(ox + ev.clientX - sx, 0, Math.max(0, host.innerWidth - 80));
            chipY = clamp(oy + ev.clientY - sy, 0, Math.max(0, host.innerHeight - 36));
            place();
          }
          function up() {
            offMove(); offUp();
            guardScope.timeout(function () { chip.__moved = false; }, 50);
          }
          var offMove = guardScope.on(doc, 'pointermove', mv, true);
          var offUp = guardScope.on(doc, 'pointerup', up, true);
        }));
        doc.body.appendChild(chip);
      }
      var state = {
        key: key, cleanup: cleanup,
        chromeConnected: function () { return minBtn.isConnected && xBtn.isConnected && grip.isConnected; },
        isMinimized: function () { return minimized; },
      };
      el.__nekoWinV2 = state;
      place();
      var ro = null;
      try {
        ro = new host.ResizeObserver(function () {
          if (dead) return;
          if (!el.isConnected) { cleanup(); return; }
          if (minimized) return;
          var r = el.getBoundingClientRect();
          if (Math.abs(r.width - w) > 2 || Math.abs(r.height - h) > 2) { w = r.width; h = r.height; place(); remember(); }
        });
        ro.observe(el);
      } catch (e) {}
      function onResize() {
        vw = host.innerWidth || 390; vh = host.innerHeight || 844;
        w = clamp(w, 240, vw - 16); h = clamp(h, 180, vh - 16);
        x = clamp(x, 4, Math.max(4, vw - w - 4)); y = clamp(y, 4, Math.max(4, vh - h - 4));
        place();
      }
      offs.push(guardScope.on(host, 'resize', onResize));
      offs.push(guardScope.on(el, 'pointerdown', function (e) {
        if (minimized) return;
        if (e.target.closest && e.target.closest('button,input,select,textarea,a,label,[contenteditable="true"],.neko-win-btn,.neko-win-grip,.neko-win-chip')) return;
        var r = el.getBoundingClientRect();
        if (e.clientY - r.top > 56) return;
        e.preventDefault();
        var sx = e.clientX, sy = e.clientY, ox = x, oy = y;
        function mv(ev) {
          x = clamp(ox + ev.clientX - sx, 4, Math.max(4, host.innerWidth - w - 4));
          y = clamp(oy + ev.clientY - sy, 4, Math.max(4, host.innerHeight - h - 4));
          place();
        }
        function up() { offMove(); offUp(); remember(); }
        var offMove = guardScope.on(doc, 'pointermove', mv, true);
        var offUp = guardScope.on(doc, 'pointerup', up, true);
      }, true));
      offs.push(guardScope.on(grip, 'pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        var sx = e.clientX, sy = e.clientY, ow = w, oh = h;
        function mv(ev) {
          w = clamp(ow + ev.clientX - sx, 240, host.innerWidth - x - 4);
          h = clamp(oh + ev.clientY - sy, 180, host.innerHeight - y - 4);
          place();
        }
        function up() { offMove(); offUp(); remember(); }
        var offMove = guardScope.on(doc, 'pointermove', mv, true);
        var offUp = guardScope.on(doc, 'pointerup', up, true);
      }));
      function onOutside(e) {
        if (dead || minimized) return;
        if (!el.isConnected) { cleanup(); return; }
        if (e.target === xBtn || e.target === minBtn || e.target === grip || (chip && chip.contains(e.target))) return;
        if (el.contains(e.target) && e.target !== el) return;
        var r = el.getBoundingClientRect();
        var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (inside && e.target !== el) return;
        if (!inside || e.target === el) {
          if (opts.exempt !== false && e.target.closest && e.target.closest('#send_textarea,#send_but,#mes_stop,.qr--button,#qr--bar,#send_form')) return;
          doClose();
        }
      }
      offs.push(guardScope.on(doc, 'pointerdown', onOutside, true));
      el.querySelectorAll('button').forEach(function (b) { if ((b.textContent || '').trim() === '关闭') b.textContent = '×'; });
    }
    function dialogClose(dlg) {
      return function () {
        var btns = dlg.querySelectorAll('.popup-controls button, .popup-button-ok, .popup-button-cancel');
        var cancel = null, ok = null;
        btns.forEach(function (b) {
          var t = (b.textContent || '').trim();
          if (/取消|×/.test(t)) cancel = cancel || b;
          else ok = ok || b;
        });
        if (cancel) { cancel.click(); return; }
        if (ok && /关闭|×/.test((ok.textContent || '').trim())) { ok.click(); return; }
        try { dlg.close(); } catch (e) { dlg.remove(); }
      };
    }
    function scan() {
      try {
        var secOpen = host.innerWidth <= 640 && !!doc.querySelector('.drawer-content.openDrawer:not(.pinnedOpen),dialog[open]'); // sir定:电脑贴边在页面外不用管,只手机二级页隐藏
        if (doc.body && doc.body.classList.contains('neko-secondary-open') !== secOpen) doc.body.classList.toggle('neko-secondary-open', secOpen);
        var confirmBox = doc.getElementById('neko-del-guard-confirm');
        if (confirmBox && confirmBox.firstElementChild) {
          confirmBox.style.background = 'transparent'; confirmBox.style.pointerEvents = 'none';
          confirmBox.firstElementChild.style.pointerEvents = 'auto';
          applyWin(confirmBox.firstElementChild, 'del-guard', function () { confirmBox.remove(); }, { w: 360, h: 220, exempt: false, label: '删楼层确认' });
        }
        doc.querySelectorAll('dialog[open]').forEach(function (dlg) {
          var key = null, w = 560, label = '窗口';
          if (dlg.querySelector('#pvp_settings_scroll')) { key = 'retry-settings'; label = '重试设置'; }
          else if (dlg.querySelector('.hgr-root')) { key = 'huiguorou'; w = 760; label = '回锅肉'; }
          else if (dlg.querySelector('#neko-table-rescue')) { key = 'table-rescue'; w = 720; label = '表格拯救'; }
          else if (dlg.querySelector('[id^="pvp_"],[class*="pvp-"]')) { key = 'retry-popup'; label = '重试'; }
          else if (dlg.querySelector('[id*="neko-"],[class*="neko-"],[class*="hgr-"]')) { key = 'neko-popup'; label = '窗口'; }
          if (key) applyWin(dlg, key, dialogClose(dlg), { w: w, h: Math.round((host.innerHeight || 844) * 0.8), label: label });
        });
        var tr = doc.getElementById('neko-table-rescue');
        if (tr && !tr.closest('dialog') && host.getComputedStyle(tr).position === 'fixed') {
          applyWin(tr, 'table-rescue', function () { tr.remove(); }, { w: 720, h: Math.round((host.innerHeight || 844) * 0.8), label: '表格拯救' });
        }
      } catch (e) {}
    }
    var scanTimer = null;
    function scheduleScan() { guardScope.clearTimeout(scanTimer); scanTimer = guardScope.timeout(scan, 60); }
    try {
    /* 观察单主权（切片2打回重收口）：守卫只在加载器一处，2 只观察器全经 guardScope 登记，
       无全局壳、无订阅套娃。body 直接子节点（dialog/弹窗挂载）+ #top-settings-holder
       子树 class/open（酒馆抽屉都在其内，源码核实）。
       click 捕获只作过滤兜底、不狂刷：仅点中抽屉开关/dialog 控件时才防抖 60ms 补扫，
       普通点击零扫描。兜底边界（不冒充无漏检）：holder 之外新挂的抽屉、已挂载 dialog
       的 open 属性变化观察器看不到，靠过滤 click + 流式结束补扫收敛；漏检期间二级页
       隐藏晚一步，不丢窗口、不重复套 chrome（applyWin 有 chromeConnected 守卫）。 */
      var onGuardMutations = function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var rec = muts[i];
          if (rec.type === 'attributes') { if (rec.target && (rec.target.tagName === 'DIALOG' || (rec.target.classList && rec.target.classList.contains('drawer-content')))) { scheduleScan(); return; } continue; }
          var nodes = [];
          rec.addedNodes.forEach(function (n) { nodes.push(n); });
          rec.removedNodes.forEach(function (n) { nodes.push(n); });
          for (var j = 0; j < nodes.length; j++) {
            var n = nodes[j];
            if (n.nodeType !== 1) continue;
            if ((n.matches && n.matches('dialog,.popup,#pvp_settings_scroll,.hgr-root,#neko-table-rescue,#neko-del-guard-confirm,[id^="pvp_"]'))
              || (n.querySelector && n.querySelector('dialog,.popup,#pvp_settings_scroll,.hgr-root,#neko-table-rescue,#neko-del-guard-confirm'))) { scheduleScan(); return; }
          }
        }
      };
      if (doc.body) guardScope.watch(doc.body, { childList: true, subtree: false }, onGuardMutations, { pauseOnStream: true });
      var topHolder = doc.getElementById('top-settings-holder');
      if (topHolder) guardScope.watch(topHolder, { attributes: true, subtree: true, attributeFilter: ['class', 'open'], attributeOldValue: true }, onGuardMutations, { pauseOnStream: true });
      guardScope.on(doc, 'click', function (e) {
        var t = e.target;
        if (t && t.closest && t.closest('.drawer-toggle,.drawer-content dialog,.popup-controls,#top-settings-holder .drawer-icon,button[data-i18n]')) scheduleScan();
      }, true);
      if (host.__nekoStreamState && host.__nekoStreamState.listeners) {
        var onGuardStreamEnd = function (active) { if (!active) scheduleScan(); };
        host.__nekoStreamState.listeners.add(onGuardStreamEnd);
        guardScope.add(function () { host.__nekoStreamState.listeners.delete(onGuardStreamEnd); });
      }
    } catch (e) {}
    host.__nekoWindowGuardV2 = { scan: scan, version: 'v2', scope: guardScope };
    scan();
  } catch (e) {} })();
  }
  whenAppReady(installWindowGuard);
  function markAppReady() {
    if (appReady) return; appReady = true; host.__nekoAppReady = true;
    readyCallbacks.splice(0).forEach(cb => { try { cb(); } catch (e) {} });
    registerButtons(); removeQrButton();
  }
  // 就绪判定（v1.9.2）：只认 APP_READY 事件 + 单次 15s 超时兜底，无轮询。
  // 启动瞬间先查一次（APP_READY 已先行触发时靠预加载层消失/设置区已填充判定），
  // 能挂事件就挂事件；到期再查一次，仍未就绪也放行防面板永远不显示。
  function watchReadyOnce() {
    const checkOnce = () => {
      try {
        const c = stCtx();
        const pre = doc.getElementById('preloader');
        const preGone = !pre || getComputedStyle(pre).display === 'none' || getComputedStyle(pre).visibility === 'hidden';
        const settingsBox = doc.querySelector('#extensions_settings2, #extensions_settings');
        const chatReady = !!doc.querySelector('#chat .mes');
        return !!(c && c.extensionSettings && ((preGone && settingsBox && settingsBox.children.length > 0) || chatReady));
      } catch (e) { return false; }
    };
    try {
      const c = stCtx();
      if (c && c.eventSource && c.eventTypes) c.eventSource.once(c.eventTypes.APP_READY, markAppReady);
    } catch (e) {}
    if (checkOnce()) { markAppReady(); return; }
    loaderScope.timeout(() => { checkOnce(); markAppReady(); }, 15000);
  }
  function syncCfgToServer() {
    try {
      const c = stCtx(); if (!c || !c.extensionSettings) return false;
      c.extensionSettings[SERVER_KEY] = { token: cfg.token || '', disabled: cfg.disabled, floatMode: cfg.floatMode || 'float', updatedAt: cfg.updatedAt || Date.now() };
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
        if (srv.floatMode && cfg.floatMode !== srv.floatMode) { cfg.floatMode = srv.floatMode; applyFloatMode(); }
        if (cfg.token !== srv.token) {
          cfg.token = srv.token;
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
  // 图标模式（sir 令）：悬浮窗 / 仅QR 两种可选。仅QR 藏全部悬浮入口，QR 按钮照常。
  const FLOAT_SEL = '#neko-edge-toggle,.neko-unified-entry,#neko-lag-mini,#neko-music-dock,#pvp_countdown_badge,#pvp_balance_bar,#neko-del-guard-banner,#neko-cloud-log-chip,#ntr-float-btn,#fd-floating-root';
  function applyFloatMode() {
    try {
      const qrOnly = cfg.floatMode === 'qr';
      if (doc.body) doc.body.classList.toggle('neko-qr-only', qrOnly);
      if (!qrOnly) { doc.getElementById('neko-qr-only-style')?.remove(); return; }
      let st = doc.getElementById('neko-qr-only-style');
      if (!st) { st = doc.createElement('style'); st.id = 'neko-qr-only-style'; (doc.head || doc.documentElement).appendChild(st); }
      st.textContent = 'body.neko-qr-only ' + FLOAT_SEL.split(',').join(',body.neko-qr-only ') + '{display:none!important}';
    } catch (e) {}
  }
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // 横排+字体守卫：样式由 JS 注入（自更新只拉 index.js 也生效，不靠 style.css）。
  // v1.8.5 sir 定：糖果色不用汇文，面板字体继承酒馆宿主 font-family（inherit），
  // 不再加载汇文字体子集；旧版挂的字体 link 顺手摘掉，fonts/ 文件留仓不加载。
  // 面板样式生命周期：开面板才注入，关面板摘除归 0（契约验收）。
  function removePanelStyle() { try { doc.getElementById('neko-loader-style')?.remove(); } catch (e) {} }
  function ensureStyle() {
    const st = doc.getElementById('neko-loader-style') || doc.createElement('style');
    st.id = 'neko-loader-style';
    // Ver1229_3 运行时内联样式与 shared/hy-tokens.css、loader/style.css 同口径
    // v1.8.0 糖果色文件夹原型 CSS（哈吉米源码 1:1，作用域 #neko-loader-panel）
    st.textContent = "#neko-loader-panel,#neko-loader-toast,#neko-loader-settings{font-family:inherit;writing-mode:horizontal-tb!important;text-orientation:mixed!important;direction:ltr}\n#neko-loader-panel *,#neko-loader-toast *,#neko-loader-settings *{writing-mode:horizontal-tb!important;text-orientation:mixed!important;direction:ltr;font-family:inherit;box-sizing:border-box}\n#neko-loader-toast{white-space:normal;word-break:normal;overflow-wrap:anywhere;text-align:left}\n/* v1.8.0 糖果色文件夹原型（哈吉米源码 1:1 搬，作用域隔离 #neko-loader-panel，禁暗黑/渐变/外发光，凹角 radial 除外） */\n#neko-loader-panel{--border:#2b2326;--border-w:2px;--tab-radius:12px;--scoop:12px;--panel-bg:#ffc2c2;--card-bg:#fffdf8;--card-sub:#ffe0e0;--text:#2b2326;--muted:#6e5f64;--accent:#ff8f8f;--tab-color:#ffc2c2;color:#2b2326!important;font-size:14px;line-height:1.45}\n#neko-loader-panel *{box-sizing:border-box}\n#neko-loader-panel .shell{width:100%;max-width:520px;margin:0 auto}\n#neko-loader-panel .tabs{display:flex;align-items:flex-end;gap:4px;padding:0;position:relative;z-index:3;overflow:visible}\n#neko-loader-panel .tabs::-webkit-scrollbar{display:none}\n#neko-loader-panel .tab{appearance:none;border:var(--border-w) solid var(--border);border-bottom:none;border-radius:var(--tab-radius) var(--tab-radius) 0 0;padding:8px 14px 10px;font-size:13px;font-weight:700;color:var(--text);cursor:pointer;white-space:nowrap;position:relative;flex:0 0 auto;transition:padding-bottom .12s ease;box-shadow:none}\n#neko-loader-panel .tab[data-theme=\"red\"]{background:#ffc2c2}\n#neko-loader-panel .tab[data-theme=\"orange\"]{background:#ffe0c2}\n#neko-loader-panel .tab[data-theme=\"yellow\"]{background:#fffac2}\n#neko-loader-panel .tab[data-theme=\"green\"]{background:#c2ffcc}\n#neko-loader-panel .tab[data-theme=\"purple\"]{background:#e2d4f8}\n#neko-loader-panel .tab:not(.active){opacity:.86;margin-bottom:0;padding-bottom:7px;z-index:1}\n#neko-loader-panel .tab.active{opacity:1;padding-bottom:12px;margin-bottom:calc(var(--border-w)*-1);z-index:3;background:var(--tab-color)}\n#neko-loader-panel .tab.active::before,#neko-loader-panel .tab.active::after{content:\"\";position:absolute;bottom:calc(var(--border-w)*-1);width:var(--scoop);height:calc(var(--scoop) + var(--border-w));pointer-events:none}\n#neko-loader-panel .tab.active::before{left:calc(var(--scoop)*-1 - var(--border-w));background:radial-gradient(circle at 0 0,transparent calc(var(--scoop) - .5px),var(--tab-color) calc(var(--scoop) - .5px),var(--tab-color) var(--scoop),var(--tab-color) calc(var(--scoop) + .5px))}\n#neko-loader-panel .tab.active::after{right:calc(var(--scoop)*-1 - var(--border-w));background:radial-gradient(circle at 100% 0,transparent calc(var(--scoop) - .5px),var(--tab-color) calc(var(--scoop) - .5px),var(--tab-color) var(--scoop),var(--tab-color) calc(var(--scoop) + .5px))}\n#neko-loader-panel .folder-body{background:var(--panel-bg);border:var(--border-w) solid var(--border);border-radius:0 14px 14px 14px;padding:14px;position:relative;z-index:1;display:flex;flex-direction:column;gap:12px}\n#neko-loader-panel .topbar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 0 2px}\n#neko-loader-panel .brand{display:flex;align-items:center;gap:8px;font-weight:800;font-size:16px}\n#neko-loader-panel .badge{display:inline-flex;align-items:center;justify-content:center;padding:2px 8px;font-size:11px;font-weight:700;border-radius:6px;border:1.5px solid var(--border);background:var(--card-bg);line-height:1.2;white-space:nowrap;color:var(--text)}\n#neko-loader-panel .page{display:none;flex-direction:column;gap:12px}\n#neko-loader-panel .page.active{display:flex}\n#neko-loader-panel .card{background:var(--card-bg);border:var(--border-w) solid var(--border);border-radius:12px;overflow:hidden}\n#neko-loader-panel .card-header{width:100%;appearance:none;border:none;background:var(--card-sub);padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;color:#2b2326!important;font-size:14px;font-weight:700;text-align:left;border-bottom:1.5px solid var(--border);box-shadow:none;flex:0 0 auto}\n#neko-loader-panel .card.collapsed .card-header{border-bottom:none}\n#neko-loader-panel .card-title{display:flex;align-items:center;gap:8px;min-width:0}\n#neko-loader-panel .arrow{font-size:12px;line-height:1;flex-shrink:0;transition:transform .15s ease}\n#neko-loader-panel .card.collapsed .arrow{transform:rotate(-90deg)}\n#neko-loader-panel .card-content{padding:12px;display:flex;flex-direction:column;gap:10px}\n#neko-loader-panel .card.collapsed .card-content{display:none}\n#neko-loader-panel .kv-row{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px}\n#neko-loader-panel .kv-label{color:var(--muted);flex-shrink:0}\n#neko-loader-panel .kv-val{font-weight:700;text-align:right;word-break:break-all}\n#neko-loader-panel .hint{font-size:12px;color:var(--muted);line-height:1.45;overflow-wrap:anywhere}\n#neko-loader-panel .btn-row{display:flex;gap:8px;flex-wrap:wrap}\n#neko-loader-panel .btn{appearance:none;border:1.5px solid var(--border);border-radius:8px;background:#fff;color:var(--text);font-size:12px;font-weight:700;padding:7px 12px;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;cursor:pointer;box-shadow:none;flex:0 1 auto;min-width:0}\n#neko-loader-panel .btn.primary{background:var(--accent)}\n#neko-loader-panel .btn:active{transform:scale(.98)}\n#neko-loader-panel .input{width:100%;border:1.5px solid var(--border);border-radius:8px;background:#fff;color:var(--text);padding:7px 10px;font-size:13px;outline:none;margin:0}\n#neko-loader-panel .list{display:flex;flex-direction:column;gap:6px}\n#neko-loader-panel .list-item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1.5px solid var(--border);border-radius:8px;background:#fff;font-size:13px}\n#neko-loader-panel .list-name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}\n#neko-loader-panel .list-right{display:flex;align-items:center;gap:6px;flex-shrink:0}\n#neko-loader-panel .nl-state{color:var(--muted);font-size:11px;white-space:nowrap}\n#neko-loader-panel .nl-status{font-size:12px;color:var(--muted);overflow-wrap:anywhere}\n#neko-loader-panel .nl-status:empty{display:none}\n#neko-loader-panel .neko-loader-plugin{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1.5px solid var(--border);border-radius:8px;background:#fff;font-size:13px}\n#neko-loader-panel .neko-loader-plugin>span{min-width:0;overflow-wrap:anywhere}#neko-loader-panel button,#neko-loader-panel input,#neko-loader-panel select,#neko-loader-panel textarea{color:#2b2326!important}#neko-loader-panel .input::placeholder{color:#6e5f64!important;opacity:1}#neko-loader-panel .tab:first-child.active::before{display:none}\n/* v1.8.5 字体继承+三档字号 */\n#neko-loader-panel{font-family:var(--mainFontFamily,inherit)!important;font-size:13px;line-height:1.5}#neko-loader-panel *,#neko-loader-toast,#neko-loader-toast *,#neko-loader-settings,#neko-loader-settings *{font-family:inherit!important}#neko-loader-panel .fa,#neko-loader-panel [class*=\"fa-\"],#neko-loader-settings .fa,#neko-loader-settings [class*=\"fa-\"]{font-family:\"Font Awesome 6 Free\",\"Font Awesome 6 Brands\",\"FontAwesome\"!important}#neko-loader-panel .tab{padding:8px 12px;font-size:13px;line-height:1.5;min-height:32px}#neko-loader-panel .tab:not(.active){padding-bottom:8px}#neko-loader-panel .tab.active{padding-bottom:12px}#neko-loader-panel .folder-body{padding:12px;gap:12px}#neko-loader-panel .topbar{padding:0 0 4px}#neko-loader-panel .brand{font-size:15px;line-height:1.5}#neko-loader-panel .badge{padding:4px 8px;font-size:11px;line-height:1.5}#neko-loader-panel .card-header{padding:8px 12px;font-size:15px;line-height:1.5;min-height:32px}#neko-loader-panel .arrow{font-size:11px}#neko-loader-panel .card-content{padding:12px;gap:8px}#neko-loader-panel .kv-row{font-size:13px;line-height:1.5}#neko-loader-panel .hint{font-size:11px;line-height:1.5}#neko-loader-panel .btn{font-size:13px;line-height:1.5;padding:4px 12px;min-height:32px}#neko-loader-panel .input{font-size:13px;line-height:1.5;padding:4px 12px;min-height:32px}#neko-loader-panel .list{gap:8px}#neko-loader-panel .list-item{padding:8px 12px;font-size:13px;line-height:1.5}#neko-loader-panel .nl-state{font-size:11px}#neko-loader-panel .nl-status{font-size:11px;line-height:1.5}#neko-loader-panel .neko-loader-plugin{padding:8px 12px;font-size:13px;line-height:1.5}\n/* v1.8.6 视觉控件小修：点按区统一36起、按压/键盘焦点/禁用反馈、窄屏防溢出；配色、凹角连体、逻辑不动 */\n#neko-loader-panel .tab,#neko-loader-panel .btn,#neko-loader-panel .card-header,#neko-loader-panel .input{touch-action:manipulation;-webkit-tap-highlight-color:transparent}\n#neko-loader-panel .tab,#neko-loader-panel .btn,#neko-loader-panel .input,#neko-loader-panel .card-header{min-height:36px}\n#neko-loader-panel .btn{max-width:100%;white-space:normal;overflow-wrap:anywhere;text-align:center}\n#neko-loader-panel .btn:disabled{opacity:.55;cursor:not-allowed;transform:none}\n#neko-loader-panel .tab:active,#neko-loader-panel .card-header:active{box-shadow:inset 0 0 0 999px rgba(43,35,38,.08)}\n#neko-loader-panel .tab:focus-visible,#neko-loader-panel .btn:focus-visible,#neko-loader-panel .card-header:focus-visible,#neko-loader-panel .input:focus-visible{outline:2px solid var(--border);outline-offset:2px}\n#neko-loader-panel .card-header:focus-visible{outline-offset:-2px}\n#neko-loader-panel .topbar{flex-wrap:wrap}\n#neko-loader-panel .brand{min-width:0;overflow-wrap:anywhere}\n#neko-loader-panel .badge{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis}\n#neko-loader-panel .card-title{overflow-wrap:anywhere}\n#neko-loader-panel .kv-val{min-width:0}\n#neko-loader-panel .list-right{max-width:100%}\n#neko-loader-panel .list-item .btn,#neko-loader-panel .neko-loader-plugin .btn{flex:0 0 auto;white-space:nowrap}\n#neko-loader-toast-queue .neko-loader-toast-item{min-height:44px}\n#neko-loader-toast-queue .neko-loader-toast-item:active{opacity:.92}\n@media (max-width:420px){#neko-loader-panel .tab{padding-left:8px;padding-right:8px}#neko-loader-panel .btn-row .btn{flex:1 1 auto}}\n@media (prefers-reduced-motion:reduce){#neko-loader-panel .tab,#neko-loader-panel .arrow{transition:none}#neko-loader-panel .btn:active{transform:none}}\n";
    if (!st.parentNode) (doc.head || doc.documentElement).appendChild(st);
  }
  async function fetchTimeout(url, opts = {}, ms = 15000) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try { return await fetch(url, { ...opts, signal: ctl.signal }); }
    catch (e) { throw new Error(e && e.name === 'AbortError' ? '请求超时（' + Math.round(ms/1000) + '秒）' : (e.message || String(e))); }
    finally { clearTimeout(t); }
  }
  function toast(msg, type) {
    if (!appReady) { whenAppReady(() => toast(msg, type)); return; }
    try {
      let queue = doc.getElementById('neko-loader-toast-queue');
      if (!queue) { queue = doc.createElement('div'); queue.id = 'neko-loader-toast-queue';
        // popover 进浏览器顶层：酒馆弹窗（dialog/top layer）盖不住通知，点得到也关得掉；不支持 popover 的环境回退普通 fixed+z-index。
        queue.setAttribute('popover', 'manual');
        queue.style.cssText = 'position:fixed;inset:auto;top:12px;left:50%;transform:translateX(-50%);margin:0;padding:0;border:0;background:transparent;overflow:visible;z-index:2147483647;display:flex;flex-direction:column;gap:8px;align-items:center;width:min(92vw,460px);max-width:min(92vw,460px);pointer-events:none';
        doc.body.appendChild(queue); }
      try { if (queue.showPopover && !queue.matches(':popover-open')) queue.showPopover(); } catch (e) {}
      const el = doc.createElement('div');
      el.className = 'neko-loader-toast-item';
      const fail = type === 'error';
      el.title = '点击关闭';
      el.setAttribute('role', 'button');
      el.style.cssText = 'pointer-events:auto;width:100%;padding:10px 14px;border-radius:12px;box-sizing:border-box;background:' + (fail ? '#ffc2c2' : '#ffd6e0') + ';color:#2b2326;border:2px solid #2b2326;box-shadow:none;line-height:1.5;font-size:13px;font-weight:600;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none';
      const text = doc.createElement('span');
      text.textContent = '热更新加载器 v' + LOADER_SEMVER + '：' + msg;
      el.appendChild(text);
      const x = doc.createElement('span');
      x.textContent = ' ×'; x.setAttribute('aria-hidden', 'true');
      x.style.cssText = 'float:right;margin-left:10px;padding:0 4px;font-weight:700';
      el.appendChild(x);
      let timer = 0;
      const close = () => { if (timer) nativeClearTimeout(timer); timer = 0; el.remove(); if (!queue.children.length) queue.remove(); };
      // 点方块任意处关（成功/失败都一样），不再只有失败的 × 能点、成功只能干等。
      el.addEventListener('click', close);
      el.addEventListener('touchend', (e) => { e.preventDefault(); close(); }, { passive: false }); // 防关掉后合成 click 穿透点到方块底下的按钮
      // 超时自动关：成功 6 秒、失败 15 秒（结果另有面板常驻，不靠方块留档）。
      // 用原生定时器，子脚本重跑 dispose scope 时不会把这个超时误清成永久方块。
      timer = nativeSetTimeout(close, fail ? 15000 : 6000);
      queue.appendChild(el);
    } catch (e) { console.log('[loader]', msg); }
  }
  let updateAvailable = '';
  // 上次拉取结果常驻本地：不在电脑前错过 toast，关面板再开还能看到成败/时间/清单版
  function recordResult(ok, detail, manifestUpdated) {
    const r = { ok: ok === 'notoken' ? 'notoken' : !!ok, detail: String(detail || ''), manifest: manifestUpdated || '', at: Date.now() };
    try { store.setItem(RESULT_KEY, JSON.stringify(r)); } catch (e) {}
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

  // ---- 资源登记单主权（v1.9.2）：只认 createScriptScope 一套登记 ----
  // 全局定时器/观察器/监听包装追踪已下线：13 脚本已全迁 scope，同名新实例创建自动 dispose 旧实例；
  // 无 scope 的旧脚本不再兜底追踪（契约要求），其残留靠 teardown 的注入节点名单摘除。
  // collectingButtons 只管子脚本 eval 窗口内的按钮合并收集，与资源登记无关。
  let collectingButtons = false;
  // 子脚本注入节点的已知清理名单（禁用/重跑时移除，防旧版残留）
  const CLEAN_SELECTORS = [
    '#fd-panel-adapt-style', '#fd-tab-rescue-style', '#neko-del-guard-banner', '#neko-del-guard-confirm',
    '#neko-music-dock', '#neko-music-v3-style', '#neko-music-memory-player',
    '#neko-personality-label-style', '.neko-personality-label', '.neko-personality-label-row',
    '#neko-unified-edge-style', '#pvp_balance_bar', '#pvp_countdown', '#pvp_countdown_badge',
    '#neko-ext-groups-style', '.neko-ext-groups-wrap', '#neko-cloud-log-panel', '#neko-script-pager-bar', '.neko-script-pager-bar', '#neko-table-rescue-panel',
    '#neko-edge-toggle', '#neko-lag-mini', '#neko-lag-culprit-panel', '#neko-cloud-log-chip', '#neko-cloud-log-overlay',
    '#neko-word-guard-style', '#fd-floating-root', '#neko-personality-label-style', '.neko-personality-label-row',
    '#ntr-float-btn', '#neko-table-rescue', '#neko-music-v3-style', '.th-pager-bar', '.th-pager-settings', '#th-pager-style',
    '#neko-window-guard-style', '.neko-win-btn', '.neko-win-grip', '.neko-win-chip',
  ];
  // 逐脚本悬浮 DOM 名单：关开关 dispose 后按名单摘净，不误伤别的脚本
  const SCRIPT_DOM = {
    'huiguorou': ['.hgr-root'],
    'greeting-music': ['#neko-music-dock', '#neko-music-memory-player', '#neko-music-v3-style', '.neko-music-bar-v3'],
    'personality': ['.neko-personality-label', '.neko-personality-label-row', '#neko-personality-label-style'],
    'fate-panel': ['#fd-floating-root', '#fd-tab-rescue-style', '#fd-panel-adapt-style'],
    'retry': ['#pvp_balance_bar', '#pvp_countdown_badge', '#pvp_countdown'],
    'unified-edge': ['#neko-edge-toggle', '#neko-unified-edge-style'],
    'delete-guard': ['#neko-del-guard-banner', '#neko-del-guard-confirm'],
    'table-rescue': ['#neko-table-rescue', '#neko-table-rescue-panel', '#ntr-float-btn'],
    'script-pager': ['.th-pager-bar', '.th-pager-settings', '#th-pager-style'],
    'cloud-log': ['#neko-cloud-log-panel', '#neko-cloud-log-chip', '#neko-cloud-log-overlay'],
    'extension-groups': ['.neko-ext-groups-wrap', '#neko-ext-groups-style'],
    'lag-culprit': ['#neko-lag-mini', '#neko-lag-culprit-panel'],
    'word-guard': ['#neko-word-guard-style'],
  };
  function disposeScript(slug) {
    try { const sc = (host.__nekoScriptScopes || {})[slug]; if (sc) sc.dispose(); } catch (e) {}
    (SCRIPT_DOM[slug] || []).forEach(sel => { try { doc.querySelectorAll(sel).forEach(el => { const d = el.closest && el.closest('dialog'); (d || el).remove(); }); } catch (e) {} });
    if (slug === 'unified-edge') { try { doc.body.classList.remove('neko-edge-off', 'neko-edge-secondary'); doc.querySelectorAll('.neko-unified-entry').forEach(el => el.classList.remove('neko-unified-entry', 'neko-dock-left')); } catch (e) {} }
    if (slug === 'script-pager') { try { doc.querySelectorAll('.neko-pager-hide').forEach(el => { el.classList.remove('neko-pager-hide'); el.style.order = ''; if (el.style.display === 'none') el.style.display = ''; }); } catch (e) {} }
    // 窗口守卫单例归属：最后一个子脚本关掉时守卫一并 dispose，样式/类/chrome 归 0，不留守卫残活。
    try {
      const left = Object.keys(host.__nekoScriptScopes || {}).filter(n => n !== 'neko-loader' && n !== 'window-guard');
      if (!left.length) {
        host.__nekoScriptScopes?.['window-guard']?.dispose();
        doc.getElementById('neko-window-guard-style')?.remove();
        doc.querySelectorAll('.neko-win-btn,.neko-win-grip,.neko-win-chip').forEach(el => el.remove());
        doc.body?.classList.remove('neko-secondary-open');
        delete host.__nekoWindowGuardV2;
      }
    } catch (e) {}
    const meta = (currentPack?.manifest?.fullScripts || []).find(x => x.slug === slug);
    if (meta && (meta.buttons || []).length) {
      for (let i = collectedButtons.length - 1; i >= 0; i--) if (meta.buttons.includes(collectedButtons[i].name)) collectedButtons.splice(i, 1);
      meta.buttons.forEach(n => delete buttonHandlers[n]);
      try { registerButtons(); } catch (e) {}
    }
  }
  host.__nekoLoaderDisposeScript = disposeScript;
  function setScriptEnabled(slug, on) {
    // 开关真绑定：先写全局 enabled（与酒馆助手开关同一份），关=立即 dispose+摘DOM，开=拉取重跑 mount
    try {
      const th = host.TavernHelper || host;
      if (typeof th.updateScriptTreesWith === 'function') {
        const meta = (currentPack?.manifest?.fullScripts || []).find(x => x.slug === slug);
        th.updateScriptTreesWith(list => {
          const mapList = arr => (arr || []).map(x => {
            let y = x;
            if (meta && entryMatchesScript(x, meta, currentPack)) y = { ...x, enabled: !!on };
            if (Array.isArray(y.scripts)) y = { ...y, scripts: mapList(y.scripts) };
            return y;
          });
          return mapList(list);
        }, { type: 'global' });
      }
    } catch (e) { console.warn('[loader] set enabled fail', e); }
    if (!on) disposeScript(slug);
  }
  function teardown() {
    // 单主权：只 dispose 子脚本 scope（观察器/监听/定时器/eventSource 对称清理），
    // 再摘已知注入节点、清按钮表；无第二套登记可清。
    try { Object.entries(host.__nekoScriptScopes || {}).forEach(([name, sc]) => { if (name !== 'neko-loader') { try { sc.dispose(); } catch (e) {} } }); } catch (e) {}
    CLEAN_SELECTORS.forEach(sel => doc.querySelectorAll(sel).forEach(el => el.remove()));
    try { doc.body?.classList.remove('neko-secondary-open'); delete host.__nekoWindowGuardV2; } catch (e) {}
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
        if (!collectingButtons) return (freshHostFn('replaceScriptButtons', 'replace') || origReplace)(btns);
        (btns || []).forEach(b => { if (b && b.name && !collectedButtons.some(x => x.name === b.name)) collectedButtons.push({ name: b.name, visible: b.visible !== false }); });
        registerButtons();
      };
      wrapper.__nekoLoaderWrapper = true;
      try { window.replaceScriptButtons = wrapper; } catch (e) {}
    }
    const origGetButtonEvent = freshHostFn('getButtonEvent', 'getButtonEvent');
    if (origGetButtonEvent && !(window.getButtonEvent && window.getButtonEvent.__nekoLoaderWrapper)) {
      const wrapper = (name) => collectingButtons ? '__neko_btn__' + name : (freshHostFn('getButtonEvent', 'getButtonEvent') || origGetButtonEvent)(name);
      wrapper.__nekoLoaderWrapper = true;
      try { window.getButtonEvent = wrapper; } catch (e) {}
    }
    const origEventOn = freshHostFn('eventOn', 'eventOn');
    if (origEventOn && !(window.eventOn && window.eventOn.__nekoLoaderWrapper)) {
      const wrapper = (ev, fn) => {
        if (collectingButtons && typeof ev === 'string' && ev.startsWith('__neko_btn__')) {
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
  // QR 栏入口：从 QR「热更新」点开面板拉更新（脚本按钮 API 属脚本 iframe，扩展调了不渲染，故直挂 QR 栏）。
  // 输入区热更新按钮已删（sir 改令）：入口只走扩展抽屉面板，旧按钮节点清掉
  function removeQrButton() { try { doc.getElementById('neko-loader-qr-btn')?.remove(); } catch (e) {} }
  function registerButtons() {
    if (!appReady) { if (!registerButtons._queued) { registerButtons._queued = true; whenAppReady(registerButtons); } return; }
    installInterceptors();
    const { replace: origReplace, eventOn: origEventOn, getButtonEvent: origGetButtonEvent } = origFns;
    if (!origReplace || !origEventOn || !origGetButtonEvent) {
      // 插件形态无酒馆助手按钮 API：子脚本按钮收集到加载器面板里点（见 openPanel 脚本按钮区），不重试不常驻
      return true;
    }
    registerRetries = 0;
    // 每次都全量重注册按钮表（守卫只防重复派发绑定，不防按钮表刷新）
    origReplace(collectedButtons.filter(b => b.name !== '热更新'));
    const ensure = (name, dispatch) => {
      if (registeredNames.has(name)) return;
      registeredNames.add(name);
      origEventOn(origGetButtonEvent(name), dispatch);
    };
    collectedButtons.forEach(({ name }) => {
      if (name !== '热更新') ensure(name, (...args) => { if (isCurrent()) (buttonHandlers[name] || []).forEach(fn => { try { fn(...args); } catch (e) { console.error('[loader] button', name, e); } }); });
    });
    return true;
  }

  // ---- 拉取 ----
  async function fetchRepoFile(path, ms = 5000) {
    const mock = store.getItem('neko_loader_mock_base');
    if (mock && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(mock)) {
      const r = await fetchTimeout(mock.replace(/\/$/, '') + '/' + path, { cache: 'no-store' }, ms);
      if (!r.ok) throw new Error('mock ' + r.status);
      return await r.text();
    }
    if (!cfg.token) throw new Error('未填 token');
    const r = await fetchTimeout('https://api.github.com/repos/' + REPO + '/contents/' + path + '?ref=' + BRANCH, {
      headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github.raw+json' },
      cache: 'no-store',
    }, ms);
    if (!r.ok) throw new Error('GitHub ' + r.status);
    return await r.text();
  }
  let lastFetchInfo = { changed: [], checkedOnly: false };
  // 缓存落盘：代码存本机 localStorage（刷新不丢）；清单元数据存酒馆服务器跨设备，
  // 代码本体约 900KB 不进 settings.json（每次存设置都全量上传会拖慢云酒馆），
  // 新设备开面板点「立即更新」手动拉齐（默认休眠，不后台自动拉）。
  function saveCache(pack) {
    let localOk = true;
    try { store.setItem(CACHE_KEY, JSON.stringify(pack)); } catch (e) { localOk = false; console.warn('[loader] cache save fail', e); }
    try {
      const c = stCtx();
      if (c && c.extensionSettings) {
        c.extensionSettings.neko_loader_cache_meta = {
          updated: pack.manifest.updated || '', fetchedAt: pack.fetchedAt,
          scripts: pack.manifest.scripts.map(x => ({ slug: x.slug, version: x.version, sha256: x.sha256 || '' })),
        };
        if (c.saveSettingsDebounced) c.saveSettingsDebounced();
      }
    } catch (e) {}
    return localOk;
  }
  async function sha16(text) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
    } catch (e) { return ''; }
  }
  // 查新：先单请求 manifest 比版本/sha，只拉变了的脚本（并发上限 3），绝不串行拉全量卡首开。
  async function fetchChanged() {
    const manifest = JSON.parse(await fetchRepoFile('manifest.json'));
    if (!manifest || !Array.isArray(manifest.scripts)) throw new Error('清单格式不对（缺 scripts）');
    manifest.scripts = manifest.scripts.filter(x => x && x.slug && x.file);
    manifest.fullScripts = manifest.scripts.map(x => ({ slug: x.slug, name: x.name, version: x.version, file: x.file, sha256: x.sha256 || '', buttons: x.buttons || [] })); // 全量清单供面板未启用列表，过滤只影响拉取
    if (!manifest.scripts.length) throw new Error('清单里没有脚本');
    // v1.7.0 只拉全局脚本里开启在用的：删掉/关掉的不下载、不加塞回来（API 未就绪时先全拉，运行前再按全局过滤）。
    const gStates = globalEntryStates(manifest.scripts);
    if (gStates) { markSeen(manifest.scripts.filter(x => gStates.get(x.slug)?.present).map(x => x.slug)); manifest.scripts = manifest.scripts.filter(x => gStates.get(x.slug)?.enabled || isBrandNew(x.slug, gStates)); }
    const cache = readCache();
    const oldBySlug = {};
    (cache?.manifest?.scripts || []).forEach(x => { oldBySlug[x.slug] = x; });
    const changed = manifest.scripts.filter(x => {
      const o = oldBySlug[x.slug];
      return !o || o.version !== x.version || (x.sha256 && o.sha256 !== x.sha256) || !(cache.codes || {})[x.slug];
    });
    const codes = {};
    manifest.scripts.forEach(x => { if (!changed.includes(x) && cache?.codes?.[x.slug]) codes[x.slug] = cache.codes[x.slug]; });
    let idx = 0;
    const worker = async () => {
      while (idx < changed.length) {
        const item = changed[idx++];
        const code = await fetchRepoFile(item.file);
        if (item.sha256) {
          const got = await sha16(code);
          if (got && got !== item.sha256) throw new Error(item.name + ' 校验不对，已保留旧缓存');
        }
        codes[item.slug] = code;
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    const pack = { manifest, codes, fetchedAt: Date.now() };
    updateAvailable = '';
    lastFetchInfo = { changed: changed.map(x => x.name + ' ' + x.version), checkedOnly: changed.length === 0 };
    saveCache(pack);
    return pack;
  }
  async function fetchAll() { return fetchChanged(); }
  function readCache() {
    try { const p = JSON.parse(store.getItem(CACHE_KEY) || 'null'); return p && p.manifest && p.codes ? p : null; } catch (e) { return null; }
  }

  // ---- 同名旧条目去重（v1.9.2 单向最小写）：只在手动更新时调用一次，有重复副本才写，防双跑/回退旧版 ----
  // 酒馆助手 API（源码核实）：getScriptTrees({type:'global'}) / updateScriptTreesWith(updater,{type:'global'})，
  // 条目含 enabled/name/id/content/button。只认精确同名或名字以清单名为前缀，备份到服务器可一键恢复。
  const SUPPRESS_KEY = 'neko_loader_suppressed_v13';
  let suppressedThisSession = '';
  function suppressedList() {
    try { return stCtx()?.extensionSettings?.[SUPPRESS_KEY] || []; } catch (e) { return []; }
  }
  const normName = n => String(n || '').toLowerCase().replace(/[\s·・\-—_（）()【】\[\]]/g, '');
  // Ver1229_3 认内容哈希不认名字：先按 slug id / 内容 sha16 / 清单 sha256 认，
  // 名字只作最后兜底；改名后内容哈希不变，仍认原条目不另塞新条目。
  function entryMatchesScript(x, sc, pack) {
    if (!x || x.type !== 'script') return false;
    if (x.id === 'neko-' + sc.slug) return true;
    const code = pack && pack.codes && pack.codes[sc.slug];
    const sha = sc && sc.sha256;
    if (code && x.content) {
      if (x.content === code) return true;
      const head = String(code).slice(0, 160), xHead = String(x.content).slice(0, 160);
      if (head && xHead === head) return true; // 头部版本注释变了也能凭主体命中
    }
    if (sha && x.info && String(x.info).includes(sha)) return true;
    const a = normName(x.name), b = normName(sc.name);
    return !!a && !!b && (a.startsWith(b) || b.startsWith(a));
  }
  function suppressOldEntries(pack) {
    try {
      const th = host.TavernHelper || host;
      if (typeof th.getScriptTrees !== 'function' || typeof th.updateScriptTreesWith !== 'function') return [];
      const trees = th.getScriptTrees({ type: 'global' }) || [];
      const flat = [];
      const walkAll = list => (list || []).forEach(x => { flat.push(x); if (Array.isArray(x.scripts)) walkAll(x.scripts); });
      walkAll(trees);
      // v1.7.0 全局主条目是在用的不压，只压同名重复副本防双跑。
      const hits = [];
      for (const sc of pack.manifest.scripts) {
        const same = flat.filter(x => entryMatchesScript(x, sc, pack));
        // 同名只留一条开启：优先 neko-id，其次内容已是新版，其次已开启的第一条；其余副本一律关
        const main = same.find(x => x.id === 'neko-' + sc.slug)
          || same.find(x => pack.codes[sc.slug] && x.content === pack.codes[sc.slug])
          || same.find(x => x.enabled) || same[0];
        same.forEach(x => { if (x !== main && x.enabled) hits.push(x); });
      }
      if (!hits.length) return [];
      const c = stCtx();
      if (c && c.extensionSettings) {
        const prev = Array.isArray(c.extensionSettings[SUPPRESS_KEY]) ? c.extensionSettings[SUPPRESS_KEY] : [];
        hits.forEach(h => { if (!prev.some(x => x.id === h.id)) prev.push({ id: h.id, name: h.name, at: Date.now() }); });
        c.extensionSettings[SUPPRESS_KEY] = prev;
        if (c.saveSettingsDebounced) c.saveSettingsDebounced();
      }
      const hitIds = new Set(hits.map(h => h.id));
      const disableDeep = arr => (arr || []).map(t => {
        let y = hitIds.has(t.id) ? { ...t, enabled: false } : t;
        if (Array.isArray(y.scripts)) y = { ...y, scripts: disableDeep(y.scripts) };
        return y;
      });
      th.updateScriptTreesWith(list => disableDeep(list), { type: 'global' });
      console.log('[loader] 已禁用同名旧条目', hits.map(h => h.name));
      return hits.map(h => h.name);
    } catch (e) { console.warn('[loader] suppress old entries fail', e); return []; }
  }

  // v1.9.2 全局列表单向最小写：只在手动更新（立即更新/加回/保存 token 拉取）时写一次、变更才写；
  // 启动跑缓存、切前台、联网恢复都不写。已有条目原地换 content/name（保 id/button/data/enabled），
  // 缺的不补：全局删掉的就是不要了，绝不加塞回来；已是新版则不写，防写回触发重载循环。
  // sir在酒馆助手全局列表关掉的脚本真停：拉取/运行前先读全局 enabled，关了不复活不eval
  // v1.6.5 合并：启用/关闭只归酒馆助手全局列表，加载器不再有勾选名单。
  // 每次现读全局 enabled：全局关了不eval不复活，全局重开自动恢复；旧 cfg.disabled 作废清掉。
  // 全局条目状态：API 未就绪返回 null（调用方延后，不把未知当删掉）；就绪则逐脚本 present/enabled。
  const SEEN_KEY = 'neko_loader_seen_slugs_v1';
  function seenSlugs() {
    const out = new Set();
    try { (JSON.parse(store.getItem(SEEN_KEY) || '[]') || []).forEach(x => out.add(x)); } catch (e) {}
    try { (stCtx()?.extensionSettings?.[SEEN_KEY] || []).forEach(x => out.add(x)); } catch (e) {}
    return out;
  }
  function markSeen(slugs) {
    const seen = seenSlugs(); let changed = false;
    (slugs || []).forEach(x => { if (x && !seen.has(x)) { seen.add(x); changed = true; } });
    if (!changed) return;
    const arr = [...seen];
    try { store.setItem(SEEN_KEY, JSON.stringify(arr)); } catch (e) {}
    try { const c = stCtx(); if (c && c.extensionSettings) { c.extensionSettings[SEEN_KEY] = arr; if (c.saveSettingsDebounced) c.saveSettingsDebounced(); } } catch (e) {}
  }
  function unmarkSeen(slug) {
    const arr = [...seenSlugs()].filter(x => x !== slug);
    try { store.setItem(SEEN_KEY, JSON.stringify(arr)); } catch (e) {}
    try { const c = stCtx(); if (c && c.extensionSettings) { c.extensionSettings[SEEN_KEY] = arr; if (c.saveSettingsDebounced) c.saveSettingsDebounced(); } } catch (e) {}
  }
  // 新脚本判定：全局没有且从没见过=新脚本（手动更新时首次入全局）；见过又没有=已删墓碑不加塞；未启用点「加回」先 unmarkSeen 走同一判定
  function isBrandNew(slug, states) { return states && !states.get(slug)?.present && !seenSlugs().has(slug); }
  function globalEntryStates(scripts) {
    try {
      const th = host.TavernHelper || host;
      if (typeof th.getScriptTrees !== 'function') return null;
      const flat=[]; const walk=l=>(l||[]).forEach(x=>{flat.push(x); if(Array.isArray(x.scripts))walk(x.scripts);});
      walk(th.getScriptTrees({type:'global'})||[]);
      const states = new Map();
      for (const s of scripts || []) {
        const hits=flat.filter(x=>entryMatchesScript(x,s,currentPack));
        const main=hits.find(x=>x.id==='neko-'+s.slug)||hits[0];
        states.set(s.slug, { present: !!main, enabled: !!(main && main.enabled !== false), entry: main || null });
      }
      return states;
    } catch(e) { return null; }
  }
  function globalDisabledSlugs(pack) {
    const off = new Set();
    const states = globalEntryStates(pack.manifest.scripts);
    if (states) for (const s of pack.manifest.scripts) if (!states.get(s.slug)?.enabled) off.add(s.slug);
    return off;
  }
  function syncGlobalEntries(pack) {
    const offSlugs = globalDisabledSlugs(pack);
    try {
      const th = host.TavernHelper || host;
      if (typeof th.getScriptTrees !== 'function' || typeof th.updateScriptTreesWith !== 'function') return [];
      const trees = th.getScriptTrees({ type: 'global' }) || [];
      const flat = [];
      const walk = list => (list || []).forEach(x => { flat.push(x); if (Array.isArray(x.scripts)) walk(x.scripts); });
      walk(trees);
      const byScript = new Map(); let changed = false;
      const states = globalEntryStates(pack.manifest.scripts);
      const additions = [];
      for (const s of pack.manifest.scripts) {
        const hit = flat.find(x => entryMatchesScript(x, s, pack));
        if (!hit) {
          // 没见过的新脚本（或未启用单点加回后）首次入全局：开启+清单按钮显；见过又删的不加塞
          if (isBrandNew(s.slug, states) && pack.codes[s.slug]) {
            additions.push({ type: 'script', enabled: true, name: s.name, id: 'neko-' + s.slug,
              content: pack.codes[s.slug], info: s.version || '',
              button: { enabled: true, buttons: (s.buttons || []).map(name => ({ name, visible: true })) },
              data: {}, export_with: { data: true, button: true } });
            changed = true;
          }
          continue;
        }
        markSeen([s.slug]);
        const enabled = hit.enabled !== false;
        byScript.set(hit.id, { s, enabled });
        const btnNames = ((hit.button && hit.button.buttons) || []).map(b => b && b.name);
        const btnMissing = (s.buttons || []).some(name => !btnNames.includes(name)) || (s.buttons || []).length && hit.button && hit.button.enabled === false;
        if (pack.codes[s.slug] && (hit.content !== pack.codes[s.slug] || hit.name !== s.name || btnMissing)) changed = true;
      }
      if (!changed) return [];
      const done = [];
      th.updateScriptTreesWith(list => {
        const mapList = arr => (arr || []).map(x => {
          let y = x;
          if (byScript.has(x.id)) {
            const { s, enabled } = byScript.get(x.id);
            const prevBtns = (x.button && Array.isArray(x.button.buttons)) ? x.button.buttons : [];
            const mergedBtns = [...prevBtns];
            (s.buttons || []).forEach(name => { if (!mergedBtns.some(b => b && b.name === name)) mergedBtns.push({ name, visible: true }); });
            y = { ...x, name: s.name, content: pack.codes[s.slug], enabled, info: s.version || x.info || '',
              button: { ...(x.button || {}), enabled: mergedBtns.length ? true : !!(x.button && x.button.enabled), buttons: mergedBtns } };
            done.push(s.name);
          }
          if (Array.isArray(y.scripts)) y = { ...y, scripts: mapList(y.scripts) };
          return y;
        });
        const out = mapList(list); additions.forEach(a => { out.push(a); done.push(a.name + '（新脚本首次入全局）'); markSeen([a.id.replace(/^neko-/, '')]); }); return out;
      }, { type: 'global' });
      console.log('[loader] 全局列表最小写', done);
      return done;
    } catch (e) { console.warn('[loader] sync global fail', e); return []; }
  }
  function restoreOldEntries() {
    try {
      const list = suppressedList();
      const th = host.TavernHelper || host;
      if (!list.length || typeof th.updateScriptTreesWith !== 'function') return 0;
      const ids = new Set(list.map(x => x.id));
      th.updateScriptTreesWith(trees => trees.map(t => {
        if (ids.has(t.id)) return { ...t, enabled: true };
        if (Array.isArray(t.scripts)) return { ...t, scripts: t.scripts.map(x => ids.has(x.id) ? { ...x, enabled: true } : x) };
        return t;
      }), { type: 'global' });
      const c = stCtx();
      if (c && c.extensionSettings) { c.extensionSettings[SUPPRESS_KEY] = []; if (c.saveSettingsDebounced) c.saveSettingsDebounced(); }
      suppressedThisSession = '__restored__';
      return list.length;
    } catch (e) { return 0; }
  }

  host.__nekoLoaderSetScriptEnabled = setScriptEnabled;
  host.__nekoLoaderApplyFloatMode = applyFloatMode;
  whenAppReady(applyFloatMode);
  // 酒馆助手全局开关真绑定：开关变化事件驱动复核，关掉的立即 dispose+摘悬浮DOM（不用刷新），
  // 重开的拉取重跑 mount。零轮询。实测 TH 4.13.1 脚本开关是图标 div（.enabled/.disabled），不是 checkbox，
  // 只听 change 永不触发；故认 #tavern_helper 脚本行内开关 div 的 click，checkbox change 作兼容保留。
  let toggleCheckTimer = null;
  const scheduleToggleCheck = () => {
    if (!isCurrent()) return;
    clearTimeout(toggleCheckTimer);
    toggleCheckTimer = loaderScope.timeout(async () => {
      if (!isCurrent() || !currentPack) return;
      const all = currentPack.manifest.fullScripts || currentPack.manifest.scripts || [];
      const states = globalEntryStates(all);
      if (!states) return;
      let needMount = false;
      for (const x of all) {
        const st = states.get(x.slug);
        const running = !!(host.__nekoScriptScopes || {})[x.slug];
        if (st && st.present && !st.enabled && running) { disposeScript(x.slug); toast(x.name + ' 已关闭，悬浮窗已摘', 'success'); }
        else if (st && st.enabled && !running) needMount = true;
      }
      if (needMount) { try { const pack = await fetchAll(); runPack(pack); syncGlobalEntries(pack); suppressOldEntries(pack); } catch (err) { console.warn('[loader] toggle mount fail', err); } }
    }, 400);
  };
  loaderScope.on(doc, 'click', e => {
    const row = e.target?.closest?.('#tavern_helper [data-script-id]');
    if (!row || !e.target.closest('.enabled,.disabled')) return;
    scheduleToggleCheck();
  }, true);
  loaderScope.on(doc, 'change', e => {
    const t = e.target;
    if (!t || t.type !== 'checkbox' || !t.closest?.('#tavern_helper')) return;
    scheduleToggleCheck();
  }, true);
  let currentPack = null;
  let loadSource = '';
  let hasRun = false;
  let runGen = 0;
  function runPack(pack, attempt = 0) {
    const gStates = globalEntryStates(pack.manifest.scripts);
    if (!gStates && attempt < 10) { // 全局 API 未就绪先不跑，免把已删脚本误跑；有界重试
      currentPack = pack;
      setTimeout(() => { if (isCurrent() && currentPack === pack) runPack(pack, attempt + 1); }, 1000);
      return ['全局脚本 API 未就绪，延后判定在用脚本'];
    }
    if (gStates) markSeen(pack.manifest.scripts.filter(s => gStates.get(s.slug)?.present).map(s => s.slug));
    const offSlugs = new Set(pack.manifest.scripts.filter(s => !gStates?.get(s.slug)?.enabled && !isBrandNew(s.slug, gStates)).map(s => s.slug));
    if (hasRun) teardown();
    installWindowGuard(); // teardown 会卸守卫，跑子脚本前重装唯一守卫（已在场只补扫）
    hasRun = true;
    currentPack = pack;
    collectingButtons = true;
    const results = [];
    for (const s of pack.manifest.scripts) {
      if (offSlugs.has(s.slug)) { results.push(s.name + (gStates?.get(s.slug)?.present ? ' 全局列表已关，跳过' : ' 全局列表没有（已删），不拉不跑')); continue; }
      try { (0, eval)(pack.codes[s.slug]); results.push(s.name + ' ' + s.version + ' OK'); }
      catch (e) { console.error('[loader]', s.slug, e); results.push(s.name + ' ' + s.version + ' 失败:' + (e && e.message)); }
    }
    // 子脚本异步登记按钮的一小段时间仍算收集窗口，延迟关闭
    const gen = ++runGen;
    setTimeout(() => { if (gen === runGen) { collectingButtons = false; registerButtons(); } }, 1500);
    registerButtons(); removeQrButton();
    // v1.9.2：runPack 只执行（主 realm eval 一条），不写全局列表；最小写只在手动更新链路里做一次。
    applyFloatMode();
    host.__nekoLoader = { version: LOADER_VER, source: loadSource, manifest: pack.manifest, results, disposeScript, setScriptEnabled, applyFloatMode };
    return results;
  }

  // ---- 加载器自更新（v1.6.8）：面板里拉仓库新版原地变身，云酒馆不支持单个更新也不用大刷 ----
  // 三源并行取最高版（jsdelivr 旧缓存竞速不赢），落盘尝试 /api/extensions/update 单个拉取，
  // 落盘不成靠本地缓存 bootstrap 跨刷新接管旧版（兼容壳已删）。
  const SELF_REPO = 'nekomuse97/neko-loader';
  function loaderSources(path) {
    const mock = store.getItem('neko_loader_self_mock_base');
    if (mock && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(mock)) return [mock.replace(/\/$/, '') + '/' + path];
    return [
      'https://raw.githubusercontent.com/' + SELF_REPO + '/master/' + path,
      'https://api.github.com/repos/' + SELF_REPO + '/contents/' + path + '?ref=master',
      'https://cdn.jsdelivr.net/gh/' + SELF_REPO + '@master/' + path,
    ];
  }
  async function fetchLoaderAll(path) {
    const results = await Promise.allSettled(loaderSources(path).map(async url => {
      const headers = url.includes('api.github.com') ? { Accept: 'application/vnd.github.raw+json' } : {};
      const r = await fetchTimeout(url, { headers, cache: 'no-store' }, 15000);
      if (!r.ok) throw new Error(url.split('/')[2] + ' ' + r.status);
      return await r.text();
    }));
    const texts = results.filter(x => x.status === 'fulfilled').map(x => x.value);
    if (!texts.length) throw new Error(results.map(x => x.reason && x.reason.message).filter(Boolean).join('；') || '三源都拉不到');
    return texts;
  }
  const parseLoaderSemver = code => { const m = String(code || '').match(/LOADER_SEMVER\s*=\s*'(\d+\.\d+\.\d+)'/) || String(code || '').match(/插件v(\d+\.\d+\.\d+)/); return m ? m[1] : ''; };
  async function checkLoaderUpdate() {
    const manifests = await fetchLoaderAll('manifest.json');
    let best = '';
    manifests.forEach(t => { try { const v = JSON.parse(t).version; if (v && cmpVer(v, best) > 0) best = v; } catch (e) {} });
    if (!best) throw new Error('清单里没读到版本号');
    return best;
  }
  // 自更新兼容壳已删（契约禁兼容壳）：跨刷新接管只靠顶部缓存 bootstrap 一条路。
  async function tryDiskUpdate() {
    // 酒馆原生单个更新接口（UI 没按钮不代表接口不在）：拉仓库落盘，刷新后也是新版。
    try {
      const headers = { 'Content-Type': 'application/json' };
      try { Object.assign(headers, stCtx()?.getRequestHeaders?.() || {}); } catch (e) {}
      const attempts = [
        { extensionName: 'neko-loader', global: true },
        { extensionName: 'third-party/neko-loader', global: true },
        { extensionName: 'neko-loader', global: false },
      ];
      let lastStatus = '';
      for (const body of attempts) {
        const r = await fetchTimeout('/api/extensions/update', { method: 'POST', headers, body: JSON.stringify(body) }, 60000);
        if (r.ok) {
          const j = await r.json().catch(() => ({}));
          return '已落盘';
        }
        lastStatus = 'HTTP ' + r.status;
      }
      return '落盘失败 ' + lastStatus;
    } catch (e) { return '落盘失败：' + e.message; }
  }

  // ---- 面板 ----
  function openPanel(expand) {
    ensureStyle();
    // v1.6 只留一个：展开页就在扩展抽屉里像酒馆助手，不弹单独面板、不要春联按钮
    let drawerBox = doc.querySelector('#neko-loader-settings .inline-drawer-content');
    if (!drawerBox) { try { mountSettings(); } catch (e) {} drawerBox = doc.querySelector('#neko-loader-settings .inline-drawer-content'); }
    if (!drawerBox) { toast('扩展抽屉还没挂上，酒馆进完再点', 'error'); return; }
    if (expand !== false) {
      const toggle = doc.querySelector('#neko-loader-settings .inline-drawer-toggle');
      if (toggle && getComputedStyle(drawerBox).display === 'none') toggle.click();
      doc.querySelector('#neko-loader-settings')?.scrollIntoView({ block: 'nearest' });
    }
    doc.getElementById('neko-loader-panel')?.remove();
    const wrap = doc.createElement('div');
    wrap.id = 'neko-loader-panel';
    wrap.style.cssText = 'position:static;width:100%;box-sizing:border-box';
    // v1.7.2 批注图结构：标题居中 / 粉区版本·仓库·最近更新 / 黄区 token / 黄区在用脚本 / 绿区未启用脚本
    const recentText = (() => {
      try {
        const r = JSON.parse(store.getItem(RESULT_KEY) || 'null');
        if (!r || !r.at) return '暂无记录';
        const d = new Date(r.at), pad = n => String(n).padStart(2, '0');
        return pad(d.getFullYear() % 100) + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + '/' + pad(d.getHours()) + '时' + pad(d.getMinutes()) + '分';
      } catch (e) { return '暂无记录'; }
    })();
    const allScripts = currentPack?.manifest?.fullScripts || currentPack?.manifest?.scripts || [];
    const gStates = currentPack ? globalEntryStates(allScripts) : null;
    const enabledScripts = allScripts.filter(x => !gStates || gStates.get(x.slug)?.enabled);
    const unusedScripts = gStates ? allScripts.filter(x => !gStates.get(x.slug)?.enabled) : [];
    const scriptRow = (x, unused) => {
      const st = gStates?.get(x.slug);
      const state = !unused ? '' : (st?.present ? '已关闭' : (isBrandNew(x.slug, gStates) ? '新脚本·待入全局' : '已删除'));
      return '<div class="list-item"><span class="list-name">' + esc(x.name) + '</span>'
        + '<span class="list-right">' + (state ? '<span class="nl-state">' + state + '</span>' : '')
        + '<span class="badge">' + esc(x.version || '—') + '</span>'
        + (st?.present ? '<button class="btn" data-toggle-slug="' + esc(x.slug) + '" data-on="' + (unused ? '1' : '0') + '">' + (unused ? '开启' : '关闭') + '</button>' : '')
        + (unused && !st?.present ? '<button class="btn" data-restore-slug="' + esc(x.slug) + '">加回</button>' : '') + '</span></div>';
    };
    const card = (title, body, collapsed) => '<div class="card' + (collapsed ? ' collapsed' : '') + '"><button class="card-header" type="button"><span class="card-title">' + title + '</span><span class="arrow">▼</span></button><div class="card-content">' + body + '</div></div>';
    // v1.8.0 糖果色文件夹：单枚「加载器」激活标签连体（其余四页归 retry，不做假标签），shell 留后续同款
    wrap.innerHTML = '<div class="shell">'
      + '<div class="tabs">'
      + '<button class="tab active" data-tab="version" data-theme="red" data-color="#ffc2c2" data-sub="#ffe0e0" data-accent="#ff8f8f">版本</button>'
      + '<button class="tab" data-tab="token" data-theme="orange" data-color="#ffe0c2" data-sub="#fff0e0" data-accent="#ffc78f">令牌</button>'
      + '<button class="tab" data-tab="enabled" data-theme="yellow" data-color="#fffac2" data-sub="#fffce0" data-accent="#fff68f">在用脚本</button>'
      + '<button class="tab" data-tab="unused" data-theme="green" data-color="#c2ffcc" data-sub="#e0ffe5" data-accent="#8fffa2">未启用</button></div>'
      + '<div class="folder-body"><div class="topbar"><div class="brand"><span>neko 加载器</span><span class="badge">v' + LOADER_SEMVER + '</span></div><span class="badge">糖果色文件夹</span></div>'
      + '<section class="page active" id="page-version">'
      + card('版本信息 <span class="badge">v' + LOADER_SEMVER + '</span>',
          '<div class="kv-row"><span class="kv-label">插件版本</span><span class="kv-val">v' + LOADER_SEMVER + '</span></div>'
          + '<div class="kv-row"><span class="kv-label">仓库版本</span><span class="kv-val">' + esc(currentPack ? currentPack.manifest.updated : '未加载清单') + '</span></div>'
          + '<div class="kv-row"><span class="kv-label">最近更新</span><span class="kv-val">' + esc(recentText) + '</span></div>'
          + '<div class="hint">来源：' + esc(loadSource || '未加载') + '。更新在这里拉，不用扩展页单个更新、不用刷网页。</div>'
          + (updateAvailable ? '<div class="hint" id="neko-loader-update-banner">● 有新版清单 ' + esc(updateAvailable) + '，点「立即更新」拉取生效</div>' : '')
          + '<div class="hint" id="neko-loader-last-result">' + esc(lastResultText()) + '</div>'
          + '<div class="hint" id="neko-loader-self-status"></div>'
          + '<div class="nl-status" id="neko-loader-status"></div>'
          + '<div class="btn-row"><button id="neko-loader-update" class="btn primary">立即更新</button>'
          + '<button id="neko-loader-self-update" class="btn">检查加载器新版</button>'
          + '<button id="neko-loader-plugins" class="btn">手动拉新插件</button></div>'
          + '<div id="neko-loader-plugin-list"></div>')
      + card('图标模式', '<div class="btn-row"><button class="btn' + (cfg.floatMode !== 'qr' ? ' primary' : '') + '" data-float-mode="float">悬浮窗</button><button class="btn' + (cfg.floatMode === 'qr' ? ' primary' : '') + '" data-float-mode="qr">仅QR</button></div><div class="hint">仅QR：藏全部悬浮图标/条，只留 QR 按钮。脚本开关在「在用脚本/未启用」里，关=立即停并摘悬浮窗，开=立即挂载。</div>')
      + '</section><section class="page" id="page-token">'
      + card('Token 填写处',
          '<input id="neko-loader-token" class="input" type="password" placeholder="github_pat_..." value="' + (cfg.token ? '••••••••' : '') + '">'
          + '<div class="hint">只读 token，存酒馆服务器随账号同步，电脑贴一次手机自动读。务必只勾本仓库 Contents 只读；云酒馆站方能看到 settings，别给写权限。</div>'
          + '<div class="btn-row"><button id="neko-loader-save" class="btn primary">保存 Token</button></div>')
      + '</section><section class="page" id="page-enabled">'
      + card('脚本列表（在用 ' + enabledScripts.length + '）',
          (enabledScripts.length ? '<div class="list">' + enabledScripts.map(x => scriptRow(x, false)).join('') + '</div>'
            : '<div class="hint">' + (currentPack ? '全局脚本里没有开启在用的 neko 脚本，不拉不加回。' : '还没加载清单，点上面「立即更新」拉取。') + '</div>')
          + '<div class="hint">只更新全局脚本里开启在用的。开关去全局脚本里改，这里只显示版本。</div>')
      + (collectedButtons.length ? card('脚本按钮', '<div class="btn-row">' + collectedButtons.map(b=>'<button data-script-btn="'+esc(b.name)+'" class="btn">'+esc(b.name)+'</button>').join('') + '</div>') : '')
      + '</section><section class="page" id="page-unused">'
      + card('未启用的脚本列表（' + unusedScripts.length + '）',
          (unusedScripts.length ? '<div class="list">' + unusedScripts.map(x => scriptRow(x, true)).join('') + '</div>'
            : '<div class="hint">' + (currentPack ? (gStates ? '没有未启用的脚本。' : '全局脚本状态还没就绪，稍后重开面板看。') : '还没加载清单。') + '</div>')
          + '<div class="hint">关掉/删掉的不自动拉回；想用哪个点它旁边的「加回」，只加回那一个。</div>')
      + (suppressedList().length ? card('旧条目', '<div class="hint">已禁用同名旧条目 ' + suppressedList().length + ' 个（防回退双跑）：' + esc(suppressedList().map(x => x.name).join('、')) + '</div><div class="btn-row"><button id="neko-loader-restore-old" class="btn">恢复旧条目</button></div>') : '')
      + '</section></div></div>';
    drawerBox.appendChild(wrap);
    wrap.querySelectorAll('.card-header').forEach(h => h.onclick = () => h.closest('.card').classList.toggle('collapsed'));
    wrap.querySelectorAll('.tab').forEach(t => t.onclick = () => {
      wrap.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
      wrap.querySelectorAll('.page').forEach(pg => pg.classList.toggle('active', pg.id === 'page-' + t.dataset.tab));
      wrap.style.setProperty('--panel-bg', t.dataset.color);
      wrap.style.setProperty('--tab-color', t.dataset.color);
      wrap.style.setProperty('--card-sub', t.dataset.sub);
      wrap.style.setProperty('--accent', t.dataset.accent);
    });
    const status = wrap.querySelector('#neko-loader-status');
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
        // 手动更新单向最小写一次：认哈希换已有条目/新脚本与加回首次入全局/同名副本去重，变更才写
        syncGlobalEntries(pack);
        suppressOldEntries(pack);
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
    wrap.querySelectorAll('button[data-float-mode]').forEach(btn => btn.onclick = () => { cfg.floatMode = btn.dataset.floatMode; saveCfg(); applyFloatMode(); toast(cfg.floatMode === 'qr' ? '仅QR模式：悬浮图标已藏' : '悬浮窗模式', 'success'); openPanel(); });
    wrap.querySelectorAll('button[data-toggle-slug]').forEach(btn => btn.onclick = async () => {
      const on = btn.dataset.on === '1';
      btn.disabled = true; btn.textContent = on ? '开启中…' : '关闭中…';
      setScriptEnabled(btn.dataset.toggleSlug, on);
      if (on) { try { const pack = await fetchAll(); runPack(pack); syncGlobalEntries(pack); suppressOldEntries(pack); } catch (e) { status.textContent = '开启拉取失败：' + e.message; } }
      toast(on ? '已开启并挂载' : '已关闭，悬浮窗已摘', 'success');
      setTimeout(() => { if (doc.body.contains(wrap)) openPanel(); }, 400);
    });
    wrap.querySelectorAll('button[data-restore-slug]').forEach(btn => btn.onclick = () => { unmarkSeen(btn.dataset.restoreSlug); status.textContent = '加回中…'; doUpdate(); });
    const restoreBtn = wrap.querySelector('#neko-loader-restore-old');
    if (restoreBtn) restoreBtn.onclick = () => { const n = restoreOldEntries(); status.textContent = n ? ('已恢复 ' + n + ' 个旧条目，刷新后按旧条目运行') : '没有可恢复的旧条目'; };
    wrap.querySelectorAll('button[data-script-btn]').forEach(btn => btn.onclick = () => { (buttonHandlers[btn.dataset.scriptBtn]||[]).forEach(fn=>{try{fn()}catch(e){console.error('[loader] button',e)}}); });
    // 加载器自更新：开面板查一次版，有新版按钮变 NEW；点下原地变身不刷新。
    const selfBtn = wrap.querySelector('#neko-loader-self-update');
    const selfStatus = wrap.querySelector('#neko-loader-self-status');
    let pendingSelfVersion = '';
    const showSelfCheck = async () => {
      try {
        const best = await checkLoaderUpdate();
        if (!doc.body.contains(wrap) || !isCurrent()) return best;
        if (cmpVer(best, LOADER_SEMVER) > 0) {
          pendingSelfVersion = best;
          selfBtn.textContent = 'NEW v' + best;
          selfStatus.textContent = '有新版 v' + best + '（当前 v' + LOADER_SEMVER + '），点按钮原地更新，不用刷网页。';
        } else {
          pendingSelfVersion = '';
          selfBtn.textContent = '检查加载器新版';
          selfStatus.textContent = '当前 v' + LOADER_SEMVER + ' 已是最新，更新在这里拉，不用扩展页单个更新、不用刷网页。';
        }
        return best;
      } catch (e) {
        if (doc.body.contains(wrap)) selfStatus.textContent = '查加载器新版失败：' + e.message + '（当前 v' + LOADER_SEMVER + ' 照常运行）';
        throw e;
      }
    };
    showSelfCheck().catch(() => {});
    // v1.9.2 面板打开查一次（只提示不自动生效）：用户主动打开才查，60 秒节流防重渲染连查；
    // 脚本清单只比版本，有新版提示点「立即更新」；加载器自保（只缓存 bootstrap）也收进这里，不再启动自动跑。
    if (expand !== false) {
      const nowMs = Date.now();
      if (cfg.token && nowMs - (openPanel._lastScriptCheckAt || 0) > 60000) {
        openPanel._lastScriptCheckAt = nowMs;
        fetchRepoFile('manifest.json').then(text => {
          const m = JSON.parse(text);
          if (!doc.body.contains(wrap) || !isCurrent()) return;
          if (m && m.updated && currentPack && m.updated !== currentPack.manifest.updated) {
            updateAvailable = m.updated;
            status.textContent = '有新版清单 ' + m.updated + '（当前 ' + currentPack.manifest.updated + '），点「立即更新」拉取生效';
          }
        }).catch(() => {});
      }
    }
    selfBtn.onclick = async () => {
      if (selfBtn.disabled) return;
      selfBtn.disabled = true;
      try {
        if (!pendingSelfVersion) {
          selfBtn.textContent = '查版中…';
          const best = await showSelfCheck();
          if (cmpVer(best, LOADER_SEMVER) <= 0) { toast('加载器已是最新 v' + LOADER_SEMVER, 'success'); return; }
        }
        selfBtn.textContent = '拉取 v' + pendingSelfVersion + ' 中…';
        const codes = await fetchLoaderAll('index.js');
        let code = '', codeVer = '';
        codes.forEach(t => { const v = parseLoaderSemver(t); if (t.includes('neko 加载器插件') && t.length > 10000 && cmpVer(v, codeVer) > 0) { code = t; codeVer = v; } });
        if (!code || cmpVer(codeVer, LOADER_SEMVER) <= 0) throw new Error('三源拉到的都不是新版加载器（最高 v' + (codeVer || '未知') + '），已取消');
        try { store.setItem('neko_loader_self_v1', JSON.stringify({ version: codeVer, code, at: Date.now() })); } catch (e) {}
        selfStatus.textContent = '新版 v' + codeVer + ' 已拉到，落盘尝试中…';
        const disk = await tryDiskUpdate();
        teardown();
        doc.getElementById('neko-loader-panel')?.remove();
        try { (0, eval)(code); }
        catch (e) {
          try { store.removeItem('neko_loader_self_v1'); } catch (e2) {}
          if (currentPack) runPack(currentPack);
          throw new Error('新版启动失败已回滚旧版：' + e.message);
        }
        toast('加载器已原地更新到 v' + codeVer + '（' + disk + '），不用刷网页', 'success');
        setTimeout(() => { try { host.__nekoLoaderOpenPanel && host.__nekoLoaderOpenPanel(); } catch (e) {} }, 600);
      } catch (e) {
        toast('加载器自更新失败：' + e.message, 'error');
        if (doc.body.contains(wrap)) { selfStatus.textContent = '自更新失败：' + e.message + '（当前 v' + LOADER_SEMVER + ' 照常运行）'; }
      } finally {
        if (doc.body.contains(wrap)) { selfBtn.disabled = false; if (!pendingSelfVersion) selfBtn.textContent = '检查加载器新版'; else selfBtn.textContent = 'NEW v' + pendingSelfVersion; }
      }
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
            + (isInstalled(pl) ? '<span style="opacity:.75">已装</span>' : '<button data-plugin="' + i + '" class="btn">一键安装</button>') + '</div>').join('')
          + (newScripts.length ? '<div style="margin-top:8px">清单有新脚本：' + newScripts.map(x => esc(x.name)).join('、') + '，不在全局脚本里不会自动加塞</div>' : '');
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

  // 扩展设置抽屉入口（插件形态）：展开页就在抽屉里
  let mountSettings = () => {};
  try {
    mountSettings = () => {
      const box = doc.querySelector('#extensions_settings2, #extensions_settings');
      if (!box) return;
      let d = doc.getElementById('neko-loader-settings');
      if (!d) {
        d = doc.createElement('div'); d.id = 'neko-loader-settings';
        d.innerHTML = '<div class="inline-drawer"><div class="inline-drawer-toggle inline-drawer-header"><b>neko 加载器</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div><div class="inline-drawer-content"></div></div>';
        box.appendChild(d);
      }
      if (d.dataset.nekoToggleHooked !== String(myGen)) {
        d.dataset.nekoToggleHooked = String(myGen);
        loaderScope.on(d.querySelector('.inline-drawer-toggle'), 'click', () => loaderScope.timeout(() => {
          const content = d.querySelector('.inline-drawer-content');
          const hidden = !content || getComputedStyle(content).display === 'none' || content.offsetHeight === 0;
          if (hidden) { doc.getElementById('neko-loader-panel')?.remove(); removePanelStyle(); }
          else if (!doc.getElementById('neko-loader-panel')) openPanel(false);
        }, 450));
      }
      openPanel(false); // 展开页直渲抽屉内，像酒馆助手，不另弹面板
    };
    whenAppReady(() => {
      mountSettings();
      // 抽屉晚挂只单次延时重试，不盯 body 全子树（契约作用域围栏）。
      if (!doc.getElementById('neko-loader-settings')) loaderScope.timeout(mountSettings, 3000);
    });
  } catch (e) {}
  watchReadyOnce();
  // ---- 启动（默认休眠）----
  registerButtons(); // 先把入口挂上，不等拉取（拉取慢/挂时也能点开填 token）
  // 首开零拉取只跑缓存；无后台查新（启动/切前台/联网恢复触发全删），
  // 面板打开查一次只提示，手动「立即更新」才拉取生效、才写全局列表。
  (async () => {
    mergeServerCfg();
    const cache = readCache();
    if (cache) {
      loadSource = '本地缓存（首开零拉取，面板打开查新提示）';
      const r = runPack(cache);
      console.log('[loader]', r);
    } else {
      loadSource = '未加载（开面板点「立即更新」拉取）';
      registerButtons();
    }
    whenAppReady(() => mergeServerCfg()); // 服务器配置晚就绪时补合并一次（事件驱动，非轮询）
  })();
  host.__nekoLoaderOpenPanel = () => { if (isCurrent()) openPanel(); };
  loaderScope.timeout(() => { if (isCurrent() && doc.getElementById('neko-loader-panel')) openPanel(false); }, 2500); // 自更新后旧面板 DOM 重渲为新版
})();
