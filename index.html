<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <title>Шахматы для дебилов 3D — v27</title>
  <script src="https://telegram.org/js/telegram-web-app.js"></script>
  <style>
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; user-select: none; }
    html, body { margin: 0; padding: 0; width: 100vw; height: 100dvh; overflow: hidden; background: #05060b; color: #fff; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; touch-action: none; }
    #gate { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 20px; background: radial-gradient(circle at top, #1f1629, #05060b 72%); touch-action: manipulation; }
    #gate.hidden { display: none; }
    .gate-card { width: min(400px, 100%); background: rgba(12, 16, 28, 0.96); border: 1px solid rgba(255,255,255,0.18); border-radius: 22px; padding: 24px; text-align: center; box-shadow: 0 24px 80px rgba(0,0,0,0.65); }
    .gate-card h2 { margin: 0 0 10px; font-size: 23px; line-height: 1.2; }
    .gate-card p { margin: 0 0 18px; font-size: 13px; color: #cbd5e1; }
    .gate-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .gate-msg { margin-top: 14px; min-height: 20px; font-size: 14px; font-weight: 800; color: #fb7185; }

    #ui { position: fixed; top: calc(env(safe-area-inset-top, 0px) + 8px); left: 8px; right: 8px; z-index: 10; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px; pointer-events: none; transition: opacity 0.2s; }
    body.menu-open #ui, body.cinema #ui, body.cinema #skillBadge { opacity: 0; pointer-events: none; }
    #exitCinema { position: fixed; top: calc(env(safe-area-inset-top, 0px) + 10px); right: 10px; z-index: 15; display: none; background: rgba(15, 20, 34, 0.85); border: 1px solid rgba(255,255,255,0.28); color: #fff; border-radius: 10px; padding: 6px 10px; font-size: 12px; font-weight: 700; cursor: pointer; touch-action: manipulation; }
    body.cinema #exitCinema { display: block; }
    .panel { display: flex; align-items: center; gap: 4px; background: rgba(9, 12, 22, 0.86); border: 1px solid rgba(255,255,255,0.16); border-radius: 12px; padding: 4px 6px; pointer-events: auto; backdrop-filter: blur(12px); font-size: 11px; white-space: nowrap; min-width: 0; }
    button { background: #1c2334; color: #fff; border: 1px solid rgba(255,255,255,0.16); border-radius: 9px; padding: 6px 10px; font-size: 12px; font-weight: 700; cursor: pointer; touch-action: manipulation; }
    #ui button { padding: 5px 7px; font-size: 11px; }
    button.active { background: linear-gradient(135deg, #dc2626, #f97316); border-color: #fdba74; }
    #status { font-weight: 800; padding: 4px 7px; color: #fde68a; overflow: hidden; text-overflow: ellipsis; max-width: 124px; }
    #skillBadge { position: fixed; top: calc(env(safe-area-inset-top, 0px) + 56px); left: 50%; transform: translateX(-50%); z-index: 10; pointer-events: none; background: rgba(10, 13, 22, 0.92); border: 1px solid rgba(255,255,255,0.22); border-radius: 999px; padding: 4px 14px; font-size: 11px; font-weight: 700; opacity: 0; transition: opacity 0.14s; }
    #comboPop { position: fixed; top: calc(env(safe-area-inset-top, 0px) + 92px); right: 14px; z-index: 10; pointer-events: none; font-size: 28px; font-weight: 900; color: #fb7185; text-shadow: 0 0 24px rgba(244,63,94,0.9); opacity: 0; transition: opacity 0.15s; }
    #powerBarWrap { position: fixed; bottom: calc(env(safe-area-inset-bottom, 0px) + 14px); left: 50%; transform: translateX(-50%); width: min(260px, 70vw); height: 9px; background: rgba(255,255,255,0.12); border-radius: 999px; overflow: hidden; z-index: 10; opacity: 0; pointer-events: none; border: 1px solid rgba(255,255,255,0.16); }
    #powerBar { width: 0%; height: 100%; background: linear-gradient(90deg, #38bdf8, #f59e0b, #ef4444); }

    #tutorialHud { position: fixed; bottom: calc(env(safe-area-inset-bottom, 0px) + 18px); left: 50%; transform: translateX(-50%); width: min(420px, calc(100vw - 24px)); z-index: 30; display: none; background: rgba(9, 13, 24, 0.92); border: 1px solid rgba(251, 191, 36, 0.45); border-radius: 18px; padding: 14px 16px; backdrop-filter: blur(12px); box-shadow: 0 18px 50px rgba(0,0,0,0.65); touch-action: manipulation; }
    #tutorialHud.active { display: block; }
    #tutStep { font-size: 10px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #fbbf24; }
    #tutTitle { font-size: 16px; font-weight: 800; margin: 0 0 4px; }
    #tutText { font-size: 12px; color: #cbd5e1; line-height: 1.4; margin: 0 0 12px; }
    .tut-actions { display: flex; justify-content: space-between; gap: 8px; }
    .tut-actions button { padding: 8px 14px; font-size: 12px; }

    #menu { position: fixed; inset: 0; z-index: 25; display: flex; align-items: center; justify-content: center; padding: 14px; background: rgba(4, 5, 10, 0.88); backdrop-filter: blur(8px); touch-action: manipulation; }
    #menu.hidden { display: none; }
    .menu-card { width: min(500px, 100%); max-height: 92dvh; overflow-y: auto; background: rgba(11, 15, 26, 0.96); border: 1px solid rgba(255,255,255,0.16); border-radius: 22px; padding: 18px; touch-action: pan-y; -webkit-overflow-scrolling: touch; }
    .menu-card button, .menu-card input, .menu-card select { touch-action: manipulation; }
    .menu-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .menu-hint { margin: 6px 0 2px; font-size: 12px; color: #94a3b8; line-height: 1.35; }
    .sec-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #cbd5e1; margin: 12px 0 6px; font-weight: 800; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
    .grid-6 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }
    .map-btn { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 8px 10px; border-radius: 12px; text-align: left; }
    .map-btn small { font-size: 10px; opacity: 0.72; }
    .cfg-input, .cfg-select { width: 100%; margin-top: 3px; background: #141a29; color: #fff; border: 1px solid rgba(255,255,255,0.18); border-radius: 7px; padding: 4px; font-size: 12px; }
    .team-cfg { background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 8px; display: flex; flex-direction: column; gap: 4px; }
    .team-cfg h4 { margin: 0 0 2px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #fde68a; }
    .team-cfg.black h4 { color: #fb7185; }
    .cnt-box { display: flex; justify-content: space-between; align-items: center; font-size: 11px; background: rgba(255,255,255,0.04); padding: 4px 6px; border-radius: 7px; }
    .cnt-box input { width: 38px; text-align: center; background: #141a29; color: #fff; border: 1px solid rgba(255,255,255,0.18); border-radius: 5px; padding: 2px; font-size: 12px; }
    .net-box { background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.12); border-radius: 12px; padding: 10px; display: flex; flex-direction: column; gap: 6px; }
    .net-row { display: flex; gap: 6px; align-items: center; }
    .net-status { font-size: 11px; color: #94a3b8; }
    #btnPlay { margin-top: 14px; width: 100%; padding: 13px; font-size: 15px; border-radius: 13px; background: linear-gradient(135deg, #ef4444, #f97316); }

    #overlay { position: fixed; inset: 0; z-index: 20; display: none; align-items: center; justify-content: center; flex-direction: column; gap: 10px; background: rgba(4, 5, 10, 0.86); touch-action: manipulation; }
    #overlay h1 { margin: 0 0 6px; font-size: 32px; }
    .overlay-row { display: flex; gap: 10px; }
    #overlay button { font-size: 15px; padding: 11px 22px; }
    canvas { display: block; width: 100vw; height: 100dvh; touch-action: none; }

    #fatalErrBox {
      position: fixed;
      left: 8px;
      right: 8px;
      bottom: 8px;
      max-height: 45vh;
      overflow: auto;
      z-index: 999999;
      background: rgba(52, 9, 15, 0.96);
      color: #fecaca;
      border: 1px solid #ef4444;
      border-radius: 10px;
      padding: 10px 12px;
      font: 12px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
      white-space: pre-wrap;
      display: none;
      pointer-events: auto;
    }
  </style>
  <script>
    (function () {
      function showFatal(label, detail) {
        var box = document.getElementById('fatalErrBox');
        if (!box) {
          box = document.createElement('pre');
          box.id = 'fatalErrBox';
          (document.body || document.documentElement).appendChild(box);
        }
        box.style.display = 'block';
        var line = '[' + label + '] ' + detail + '\n';
        if (box.textContent.indexOf(line) === -1) box.textContent += line;
      }
      window.addEventListener('error', function (e) {
        var loc = (e.filename || '') + (e.lineno ? ':' + e.lineno : '');
        showFatal('ERROR', (e.message || e.type || 'Unknown') + (loc ? ' @ ' + loc : ''));
      }, true);
      window.addEventListener('unhandledrejection', function (e) {
        var r = e.reason;
        showFatal('PROMISE', (r && (r.stack || r.message)) || String(r));
      });
    })();
  </script>
  <script type="importmap">
    { "imports": { "three": "https://unpkg.com/three@0.160.0/build/three.module.js" } }
  </script>
</head>
<body class="menu-open">
  <div id="gate">
    <div class="gate-card">
      <h2>Ты тупой и не знаешь как играть в шахматы?</h2>
      <p>Честный фейсконтроль перед 3D-разрушениями.</p>
      <div class="gate-row">
        <button id="gateYes" class="active">Да</button>
        <button id="gateNo">Нет</button>
      </div>
      <div id="gateMsg" class="gate-msg"></div>
    </div>
  </div>

  <button id="exitCinema">Выйти</button>
  <div id="ui">
    <div class="panel">
      <button id="btnMenu">Меню</button>
      <button id="btnSound" class="active" title="Звук">🔊</button>
      <button id="btnFlipBoard" title="Повернуть доску вручную">↻</button>
      <button id="btnFs">⛶</button>
    </div>
    <div class="panel" id="status">Белые</div>
    <div class="panel"><span id="score">0:0</span><button id="btnReset">Сброс</button></div>
  </div>
  <div id="skillBadge">Режим</div>
  <div id="comboPop">x2</div>
  <div id="powerBarWrap"><div id="powerBar"></div></div>

  <div id="tutorialHud">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
      <div id="tutStep">Обучение 1 / 4</div>
      <div style="display:flex;gap:6px;">
        <button id="tutVoice" class="active" type="button">🎙️ Голос</button>
        <button id="tutRepeat" type="button">↺</button>
      </div>
    </div>
    <div id="tutTitle">Добро пожаловать</div>
    <div id="tutText">Сейчас покажу как тут всё ломать.</div>
    <div class="tut-actions">
      <button id="tutSkip" type="button">Пропустить</button>
      <button id="tutNext" class="active" type="button">Дальше</button>
    </div>
  </div>

  <div id="menu" class="hidden">
    <div class="menu-card">
      <div class="menu-head">
        <h1 style="margin:0;font-size:21px;">Шахматы для дебилов 3D · v27</h1>
        <button id="btnResetMenu" type="button">Сброс</button>
      </div>
      <p class="menu-hint">В «Натяге» тяни фигуру назад и отпускай. В «Обычных» кликай фигуру и клетку — ладья и ферзь идут на таран.</p>

      <div class="sec-label">1. Как играем</div>
      <div class="grid-2">
        <button class="rule-btn active" data-rule="smash">Физика-замес</button>
        <button class="rule-btn" data-rule="chess">Обычные + разрушения</button>
      </div>

      <div class="sec-label">2. Управление и соперник</div>
      <div class="grid-3" style="margin-bottom:6px;">
        <button class="mode-btn active" data-mode="pull">Натяг</button>
        <button class="mode-btn" data-mode="hands">Руки</button>
        <button class="mode-btn" data-mode="free">Свободный</button>
      </div>
      <div class="grid-2">
        <button class="opp-btn active" data-opp="bot">Против бота</button>
        <button class="opp-btn" data-opp="pvp">Вдвоём (плоская доска)</button>
      </div>

      <div class="sec-label">Мультиплеер по сети (браузер / ТГ)</div>
      <div class="net-box">
        <input id="netWsUrl" class="cfg-input" type="text" placeholder="wss://ваш-сервер.onrender.com" />
        <div class="net-row">
          <input id="netRoom" class="cfg-input" type="text" placeholder="room_abc123" />
          <button id="btnNetConnect" type="button">Войти</button>
          <button id="btnNetCopy" type="button">Ссылка</button>
        </div>
        <div id="netStatus" class="net-status">Офлайн (локально)</div>
      </div>

      <div class="sec-label">3. Вид и интерфейс</div>
      <div class="grid-2" style="margin-bottom:6px;">
        <button id="btnToggleCinema" class="active" type="button">Кино-камера: ВКЛ</button>
        <button id="btnToggleHp" type="button">Полоски HP: ВЫКЛ</button>
      </div>
      <div class="grid-2" style="margin-bottom:6px;">
        <button id="btnMenuFlip" type="button">Перевернуть доску</button>
        <button id="btnMenuFs" type="button">Трейлер / Фуллскрин</button>
      </div>

      <div class="sec-label">4. Карта</div>
      <div class="grid-2">
        <button class="map-btn active" data-map="classic">Классика<small>Мрамор и нуар</small></button>
        <button class="map-btn" data-map="xmas">Зима / Лёд<small>Скользко и снег</small></button>
        <button class="map-btn" data-map="neon">Неон<small>Импульсы и хром</small></button>
        <button class="map-btn" data-map="ash">Лава / Пепел<small>Угли и дым</small></button>
        <button class="map-btn" data-map="minecraft">Майнкрафт<small>Воксели</small></button>
        <button class="map-btn" data-map="random">Рандом карты<small>Каждый раунд разная</small></button>
      </div>

      <div class="sec-label">5. Скин фигур</div>
      <div class="grid-6">
        <button class="skin-btn active" data-skin="marble">Мрамор</button>
        <button class="skin-btn" data-skin="ice">Лёд</button>
        <button class="skin-btn" data-skin="chrome">Хром</button>
        <button class="skin-btn" data-skin="ash">Лава</button>
        <button class="skin-btn" data-skin="voxel">Воксель</button>
        <button class="skin-btn" data-skin="random">Рандом</button>
      </div>

      <div class="sec-label">6. Размер доски</div>
      <div class="grid-3" style="margin-bottom:6px;">
        <button class="size-btn" data-cols="6" data-rows="8">6×8 Мини</button>
        <button class="size-btn" data-cols="8" data-rows="8">8×8 Классика</button>
        <button class="size-btn active" data-cols="8" data-rows="10">8×10 Замес</button>
        <button class="size-btn" data-cols="10" data-rows="10">10×10 Большая</button>
        <button class="size-btn" data-cols="10" data-rows="12">10×12 Арена</button>
        <button class="size-btn" data-cols="12" data-rows="12">12×12 Мега</button>
      </div>
      <div class="grid-3" style="margin-bottom:8px;">
        <label style="font-size:11px;color:#cbd5e1;">Колонки <input id="cfgCols" class="cfg-input" type="number" min="4" max="12" value="8" /></label>
        <label style="font-size:11px;color:#cbd5e1;">Ряды <input id="cfgRows" class="cfg-input" type="number" min="5" max="14" value="10" /></label>
        <label style="font-size:11px;color:#cbd5e1;">Масштаб <select id="cfgScale" class="cfg-select"><option value="0.85">0.85x</option><option value="1" selected>1.0x</option><option value="1.15">1.15x</option><option value="1.3">1.3x</option></select></label>
      </div>

      <div class="sec-label">7. Армии порознь (Белые / Чёрные)</div>
      <div class="grid-2">
        <div class="team-cfg white">
          <h4>Белые</h4>
          <label class="cnt-box">Ферзи <input id="wQueen" type="number" min="0" max="4" value="1" /></label>
          <label class="cnt-box">Ладьи <input id="wRook" type="number" min="0" max="4" value="2" /></label>
          <label class="cnt-box">Кони <input id="wKnight" type="number" min="0" max="4" value="2" /></label>
          <label class="cnt-box">Слоны <input id="wBishop" type="number" min="0" max="4" value="2" /></label>
          <label class="cnt-box">Пешки <input id="wPawn" type="number" min="0" max="10" value="8" /></label>
        </div>
        <div class="team-cfg black">
          <h4>Чёрные</h4>
          <label class="cnt-box">Ферзи <input id="bQueen" type="number" min="0" max="4" value="1" /></label>
          <label class="cnt-box">Ладьи <input id="bRook" type="number" min="0" max="4" value="2" /></label>
          <label class="cnt-box">Кони <input id="bKnight" type="number" min="0" max="4" value="2" /></label>
          <label class="cnt-box">Слоны <input id="bBishop" type="number" min="0" max="4" value="2" /></label>
          <label class="cnt-box">Пешки <input id="bPawn" type="number" min="0" max="10" value="8" /></label>
        </div>
      </div>

      <button id="btnPlay">Играть</button>
    </div>
  </div>

  <div id="overlay">
    <h1 id="winText">Победа!</h1>
    <div class="overlay-row"><button id="btnAgain">Ещё раунд</button><button id="btnOverlayMenu">В меню</button></div>
  </div>

  <script>
    const gate = document.getElementById('gate');
    const gateMsg = document.getElementById('gateMsg');
    document.getElementById('gateYes').onclick = () => {
      gate.classList.add('hidden');
      document.body.classList.remove('menu-open');
      window.dispatchEvent(new CustomEvent('start-tutorial'));
    };
    document.getElementById('gateNo').onclick = () => {
      gateMsg.textContent = 'Пиздуй тогда отсюда';
    };
    if (window.Telegram && window.Telegram.WebApp) {
      try {
        window.Telegram.WebApp.ready();
        window.Telegram.WebApp.expand();
      } catch (_) {}
    }
  </script>
  <script type="module" src="./js/game.js?v=28"></script>
</body>
</html>
