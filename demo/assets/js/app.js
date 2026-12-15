(function () {
  'use strict';

  var L = window.PraxisLogic;
  var STORAGE_KEY = L.STORAGE_KEY;
  var appEl = document.getElementById('app');
  var modalEl = document.getElementById('modal-root');
  var toastEl = document.getElementById('toast');
  var state = loadState();
  var ui = { modal: null };
  var toastTimer = null;
  var timerHandle = null;

  var ICON_INNER = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    spark: '<path d="M12 3l1.7 5.1L19 9.8l-4.7 2.4L12 17.3l-2.3-5.1L5 9.8l5.3-1.7L12 3z"/><path d="M19 15l.7 2.1L22 18l-2.3.9L19 21l-.7-2.1L16 18l2.3-.9L19 15z"/>',
    wallet: '<path d="M20 7H5a2 2 0 0 0 0 4h15v8H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14v4z"/><circle cx="16.5" cy="13" r="1"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>',
    shield: '<path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    star: '<path d="M12 3l2.8 5.7L21 9.6l-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3z"/>',
    play: '<path d="M7 4l13 8-13 8V4z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.4-4.4"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
    'arrow-left': '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6z"/><path d="M14 3v6h6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',
  };

  function icon(name, className) {
    return '<svg class="' + (className || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_INNER[name] || '') + '</svg>';
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function plural(n, forms) {
    var abs = Math.abs(Number(n));
    var mod10 = abs % 10;
    var mod100 = abs % 100;
    if (mod10 === 1 && mod100 !== 11) return forms[0];
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
    return forms[2];
  }

  function fmtRub(n) {
    return new Intl.NumberFormat('ru-RU').format(Number(n || 0)) + ' ₽';
  }

  function fmtDateLong(iso) {
    if (!iso) return '';
    var d = new Date(String(iso).slice(0, 10) + 'T12:00:00');
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function fmtDateShort(iso) {
    if (!iso) return '';
    var d = new Date(String(iso).slice(0, 10) + 'T12:00:00');
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function dateParts(iso) {
    var d = new Date(String(iso) + 'T12:00:00');
    return {
      day: d.getDate(),
      month: d.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', ''),
    };
  }

  function fmtHistoryDate(ts) {
    return new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  function roleLabel(role) {
    if (role === 'psychologist') return 'Психолог';
    if (role === 'expert') return 'Эксперт';
    return 'Модератор';
  }

  function roleTitle(role) {
    if (role === 'psychologist') return 'Кабинет психолога';
    if (role === 'expert') return 'Кабинет эксперта';
    return 'Кабинет модератора';
  }

  function defaultView(role) {
    if (role === 'moderator') return 'queue';
    return 'overview';
  }

  function clientAlias(id) {
    var client = state.psychologist.clients.find(function (c) { return c.id === id; });
    return client ? client.alias : 'Клиент удалён';
  }

  function clientById(id) {
    return state.psychologist.clients.find(function (c) { return c.id === id; });
  }

  function sessionById(id) {
    return state.psychologist.sessions.find(function (s) { return s.id === id; });
  }

  function materialById(id) {
    return state.materials.find(function (m) { return m.id === id; });
  }

  function clientInitials(alias) {
    var clean = String(alias || 'К').replace(/^Клиент\s+/i, '').replace(/[.\s]/g, '');
    return clean.slice(0, 1).toUpperCase() || 'К';
  }

  function sessionStatus(status) {
    if (status === 'completed') return { label: 'Завершена', cls: 'completed' };
    if (status === 'in_progress') return { label: 'Идёт', cls: 'progress' };
    return { label: 'Запланирована', cls: 'planned' };
  }

  function materialStatus(status) {
    if (status === 'published') return { label: 'Опубликован', cls: 'published' };
    if (status === 'under_review') return { label: 'На модерации', cls: 'review' };
    if (status === 'returned') return { label: 'Возвращён', cls: 'returned' };
    return { label: 'Черновик', cls: 'draft' };
  }

  function badge(status, kind) {
    var s = kind === 'session' ? sessionStatus(status) : materialStatus(status);
    return '<span class="badge badge--' + s.cls + '">' + s.label + '</span>';
  }

  function ownMaterials() {
    return state.materials.filter(function (m) { return m.author === 'Демо-эксперт'; });
  }

  function publishedMaterials() {
    return state.materials.filter(function (m) { return m.status === 'published'; });
  }

  function underReviewMaterials() {
    return state.materials.filter(function (m) { return m.status === 'under_review'; });
  }

  function navItems(role) {
    if (role === 'psychologist') {
      return [
        { id: 'overview', label: 'Обзор', icon: 'grid' },
        { id: 'clients', label: 'Клиенты', icon: 'users', count: state.psychologist.clients.length },
        { id: 'sessions', label: 'Сессии', icon: 'calendar', count: state.psychologist.sessions.length },
        { id: 'ai', label: 'AI-поиск', icon: 'spark' },
        { id: 'tokens', label: 'Токены и тариф', icon: 'wallet' },
      ];
    }
    if (role === 'expert') {
      return [
        { id: 'overview', label: 'Обзор', icon: 'grid' },
        { id: 'materials', label: 'Мои материалы', icon: 'folder', count: ownMaterials().length },
        { id: 'accruals', label: 'Начисления', icon: 'wallet' },
      ];
    }
    return [
      { id: 'queue', label: 'Очередь проверки', icon: 'shield', count: underReviewMaterials().length },
      { id: 'materials', label: 'Все материалы', icon: 'folder', count: state.materials.length },
    ];
  }

  function isNavActive(view, id) {
    if (view === id) return true;
    if (id === 'clients' && view === 'client') return true;
    if (id === 'sessions' && (view === 'session' || view === 'session-mode')) return true;
    return false;
  }

  function pageHead(title, subtitle, actions) {
    return '<div class="page-head"><div><h2>' + esc(title) + '</h2>' +
      (subtitle ? '<p>' + subtitle + '</p>' : '') +
      '</div>' +
      (actions ? '<div class="page-actions">' + actions + '</div>' : '') +
      '</div>';
  }

  function backLink(view, label) {
    return '<button class="back-link" type="button" data-action="nav" data-view="' + esc(view) + '">' +
      icon('arrow-left') + ' ' + esc(label) + '</button>';
  }

  function stat(label, value, hint, iconName) {
    return '<div class="stat"><div class="stat-top"><span class="stat-label">' + esc(label) + '</span>' +
      '<span class="stat-icon">' + icon(iconName) + '</span></div>' +
      '<div class="stat-value">' + esc(value) + '</div>' +
      (hint ? '<div class="stat-hint">' + esc(hint) + '</div>' : '') + '</div>';
  }

  function emptyBlock(title, text, iconName) {
    return '<div class="empty"><div class="empty-icon">' + icon(iconName || 'folder') + '</div>' +
      '<div class="empty-title">' + esc(title) + '</div>' +
      '<div class="empty-text">' + esc(text || '') + '</div></div>';
  }

  function sessionRow(session) {
    var d = dateParts(session.date);
    var st = sessionStatus(session.status);
    return '<div class="session-row">' +
      '<div class="session-date"><strong>' + d.day + '</strong>' + esc(d.month) + ', ' + esc(session.time) + '</div>' +
      '<div class="session-main"><div class="session-topic">' + esc(session.topic) + '</div>' +
      '<div class="session-client">' + esc(clientAlias(session.clientId)) + ' · ' +
      '<span class="badge badge--' + st.cls + '">' + st.label + '</span></div></div>' +
      '<div class="session-side"><button class="btn btn--secondary btn--small" type="button" data-action="open-session" data-id="' + esc(session.id) + '">Открыть</button></div>' +
      '</div>';
  }

  function sessionList(sessions) {
    if (!sessions.length) return emptyBlock('Сессий пока нет', 'Создайте первую сессию — она появится здесь.', 'calendar');
    return '<div class="sessions">' + sessions.map(sessionRow).join('') + '</div>';
  }

  function materialMeta(material) {
    return '<div class="material-meta">' +
      '<span>' + esc(material.topic) + '</span><span>·</span>' +
      '<span>' + esc(material.type) + '</span><span>·</span>' +
      '<span>' + esc(material.author) + '</span>' +
      '</div>';
  }

  function sourceRow(source) {
    var fav = state.psychologist.favorites.indexOf(source.id) !== -1;
    return '<span class="source-row">' +
      '<button class="source" type="button" data-action="open-material" data-id="' + esc(source.id) + '">' +
      icon('file') + ' ' + esc(source.title) + '</button>' +
      '<button class="fav-btn' + (fav ? ' active' : '') + '" type="button" data-action="toggle-favorite" data-id="' + esc(source.id) + '" aria-pressed="' + (fav ? 'true' : 'false') + '">' +
      icon('star') + ' ' + (fav ? 'В избранном' : 'В избранное') + '</button>' +
      '</span>';
  }

  function answerCard(result) {
    if (!result) {
      return '<div class="card answer-card">' + emptyBlock('Задайте вопрос', 'Ответ появится здесь. Он собирается только из опубликованных материалов базы.', 'spark') + '</div>';
    }
    return '<div class="card answer-card">' +
      '<div class="answer-question">Вопрос: <strong>' + esc(result.question) + '</strong></div>' +
      '<div class="answer-text">' + esc(result.answer) + '</div>' +
      (result.sources && result.sources.length ? '<div class="answer-sources">' + result.sources.map(sourceRow).join('') + '</div>' : '') +
      (result.medicalLine ? '<div class="medical-line"><strong>Важно.</strong> ' + esc(result.medicalLine) + '</div>' : '') +
      '<div class="answer-meta">' +
      '<span class="badge badge--' + (result.found ? 'published' : 'draft') + '">' + (result.found ? 'Ответ по базе' : 'В базе нет') + '</span>' +
      '<span>Списано: ' + esc(result.charge || 0) + ' ' + plural(result.charge || 0, ['токен', 'токена', 'токенов']) + '</span>' +
      '<span>Остаток: ' + esc(result.tokensAfter != null ? result.tokensAfter : state.psychologist.profile.tokens) + '</span>' +
      '</div></div>';
  }

  function renderLanding() {
    var cards = [
      {
        role: 'psychologist', icon: 'users', title: 'Психолог',
        text: 'Рабочий кабинет: клиенты под псевдонимами, сессии, заметки, аудиозаметки и AI-поиск по проверенной базе.',
        items: ['Клиенты и сессии', 'Заметки и режим сессии', 'AI-ответы со ссылками и токенами'],
      },
      {
        role: 'expert', icon: 'folder', title: 'Эксперт',
        text: 'Кабинет автора материалов: загрузка, статусы модерации, начисления и заявки на выплату.',
        items: ['Загрузка материалов', 'Статусы модерации', 'Начисления и выплаты'],
      },
      {
        role: 'moderator', icon: 'shield', title: 'Модератор',
        text: 'Ручная проверка материалов: права, тема, отсутствие диагнозов и дозировок, публикация или возврат.',
        items: ['Очередь проверки', 'Чек-лист и карточка материала', 'Публикация или возврат'],
      },
    ];
    return '<div class="landing"><div class="landing-inner">' +
      '<div class="landing-top"><div class="landing-brand"><img src="assets/img/praxis-logo-horizontal-color.svg" alt="Praxis"><span class="landing-badge">Демо-прототип</span></div></div>' +
      '<div class="landing-hero"><span class="eyebrow">Praxis · AI-платформа для психологов</span>' +
      '<h1>Посмотрите, как будет<br>работать <span>Praxis</span></h1>' +
      '<p class="landing-lead">Три кабинета, основные кнопки и действия на выдуманных клиентах и цифрах. Это кликабельная витрина продукта, а не рабочий сервис.</p></div>' +
      '<div class="role-grid">' + cards.map(function (c) {
        return '<article class="role-card"><div class="role-icon">' + icon(c.icon) + '</div>' +
          '<h3>' + esc(c.title) + '</h3><p>' + esc(c.text) + '</p>' +
          '<ul class="role-list">' + c.items.map(function (it) { return '<li>' + esc(it) + '</li>'; }).join('') + '</ul>' +
          '<button class="btn btn--primary" type="button" data-action="enter-role" data-role="' + c.role + '">Открыть кабинет</button></article>';
      }).join('') + '</div>' +
      '<div class="landing-note">В демо-режиме нет настоящего входа, базы данных, оплаты и отправки писем. Все имена, материалы и цифры вымышлены. Реальные данные клиентов вводить нельзя.</div>' +
      '</div></div>';
  }

  function navMarkup() {
    return navItems(state.role).map(function (item) {
      var active = isNavActive(state.view, item.id) ? ' active' : '';
      return '<button class="nav-item' + active + '" type="button" data-action="nav" data-view="' + item.id + '">' +
        '<span class="nav-icon">' + icon(item.icon) + '</span>' +
        '<span class="nav-label">' + esc(item.label) + '</span>' +
        (item.count != null ? '<span class="nav-count">' + item.count + '</span>' : '') +
        '</button>';
    }).join('');
  }

  function profileMarkup() {
    var name = 'Демо-пользователь';
    var letter = 'Д';
    if (state.role === 'psychologist') { name = state.psychologist.profile.name; letter = 'П'; }
    if (state.role === 'expert') { name = state.expert.profile.name; letter = 'Э'; }
    if (state.role === 'moderator') { name = 'Демо-модератор'; letter = 'М'; }
    return '<div class="profile"><div class="avatar">' + letter + '</div><div>' +
      '<div class="profile-name">' + esc(name) + '</div>' +
      '<div class="profile-role">' + esc(roleLabel(state.role)) + ' · демо</div></div></div>';
  }

  function renderShell() {
    var role = state.role;
    return '<div class="app">' +
      '<aside class="sidebar">' +
      '<div class="brand"><img class="brand-logo" src="assets/img/praxis-logo-horizontal-color.svg" alt="Praxis"></div>' +
      '<div class="role-badge" data-role="' + role + '">' + icon(role === 'psychologist' ? 'users' : role === 'expert' ? 'folder' : 'shield') + ' ' + esc(roleTitle(role)) + '</div>' +
      '<nav class="nav" aria-label="Разделы кабинета">' + navMarkup() + '</nav>' +
      '<div class="sidebar-spacer"></div>' +
      '<div class="sidebar-foot">' + profileMarkup() + '<div class="sidebar-note">Демо-прототип. Данные выдуманы, оплата и отправка писем не подключены.</div></div>' +
      '</aside>' +
      '<div class="main">' +
      '<header class="topbar"><div class="topbar-title"><h1>' + esc(roleTitle(role)) + '</h1><p>Демо-режим · все данные вымышлены</p></div>' +
      '<div class="topbar-actions">' +
      '<label class="role-switch"><span>Кабинет</span><select data-action="switch-role" aria-label="Выбрать кабинет">' +
      ['psychologist', 'expert', 'moderator'].map(function (r) {
        return '<option value="' + r + '"' + (r === role ? ' selected' : '') + '>' + roleLabel(r) + '</option>';
      }).join('') + '</select></label>' +
      '<button class="btn btn--ghost btn--small" type="button" data-action="reset-demo">' + icon('reset') + ' Сбросить демо</button>' +
      '<button class="btn btn--ghost btn--small" type="button" data-action="logout">' + icon('logout') + ' Выйти</button>' +
      '</div></header>' +
      '<main class="content">' + renderView() + '</main>' +
      '<footer class="main-footer">Демо-прототип Praxis · Все имена, цифры и материалы вымышлены · Оплата и отправка писем не подключены</footer>' +
      '</div></div>';
  }

  function renderView() {
    if (state.role === 'psychologist') {
      if (state.view === 'clients') return renderClients();
      if (state.view === 'client') return renderClientDetail();
      if (state.view === 'sessions') return renderSessions();
      if (state.view === 'session') return renderSessionDetail();
      if (state.view === 'session-mode') return renderSessionMode();
      if (state.view === 'ai') return renderAI();
      if (state.view === 'tokens') return renderTokens();
      return renderPsychologistOverview();
    }
    if (state.role === 'expert') {
      if (state.view === 'materials') return renderExpertMaterials();
      if (state.view === 'accruals') return renderExpertAccruals();
      return renderExpertOverview();
    }
    if (state.view === 'materials') return renderModeratorMaterials();
    return renderModeratorQueue();
  }

  function renderPsychologistOverview() {
    var p = state.psychologist;
    var planned = p.sessions.filter(function (s) { return s.status === 'planned' || s.status === 'in_progress'; })
      .sort(function (a, b) { return String(a.date + a.time).localeCompare(String(b.date + b.time)); });
    var next = planned[0] || p.sessions.find(function (s) { return s.status === 'in_progress'; });
    var recent = p.sessions.slice().sort(function (a, b) { return String(b.date + b.time).localeCompare(String(a.date + a.time)); }).slice(0, 4);
    var actions = '<button class="btn btn--primary btn--small" type="button" data-action="new-session">' + icon('plus') + ' Новая сессия</button>' +
      '<button class="btn btn--secondary btn--small" type="button" data-action="new-client">' + icon('plus') + ' Новый клиент</button>';
    var nextHtml = next ? sessionRow(next) : emptyBlock('Нет запланированных сессий', 'Создайте новую сессию.', 'calendar');
    var favorites = p.favorites.map(materialById).filter(Boolean);
    return pageHead('Обзор', 'Что происходит в кабинете сейчас.', actions) +
      '<div class="stat-grid">' +
      stat('Клиенты', String(p.clients.length), 'под псевдонимами', 'users') +
      stat('Сессии', String(p.sessions.length), planned.length + ' запланировано', 'calendar') +
      stat('Токены', String(p.profile.tokens), 'тариф «' + p.profile.plan + '»', 'wallet') +
      stat('Демо', p.profile.demoDaysLeft + ' дн.', 'осталось', 'clock') +
      '</div>' +
      '<div class="grid-2"><div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">Ближайшая сессия</div><div class="card-sub">' +
      (next ? esc(clientAlias(next.clientId)) + ' · ' + esc(next.topic) : 'Пока ничего не запланировано') +
      '</div></div></div>' + nextHtml + '</div>' +
      '<div class="card"><div class="card-head" style="padding:20px 20px 0"><div><div class="card-title">Последние сессии</div><div class="card-sub">Все сессии и заметки</div></div>' +
      '<button class="btn btn--ghost btn--small" type="button" data-action="nav" data-view="sessions">Все сессии</button></div>' +
      sessionList(recent) + '</div>' +
      '</div><div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">AI-поиск по базе</div><div class="card-sub">Ответы только из проверенных материалов, со ссылками на источники.</div></div></div>' +
      '<div class="note-box">Попробуйте спросить: «Как помочь клиенту пережить утрату?»</div>' +
      '<div class="material-actions"><button class="btn btn--primary" type="button" data-action="nav" data-view="ai">' + icon('spark') + ' Открыть AI-поиск</button></div></div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">Избранное</div><div class="card-sub">Сохранённые материалы</div></div></div>' +
      (favorites.length ? '<div class="note-list">' + favorites.map(function (m) {
        return '<div class="note-item"><div class="list-title">' + esc(m.title) + '</div><div class="list-meta">' + esc(m.topic) + ' · ' + esc(m.type) + '</div></div>';
      }).join('') + '</div>' : '<div class="note-box">Звёздочка у источника добавит материал сюда.</div>') +
      '</div></div></div>';
  }

  function renderClients() {
    var p = state.psychologist;
    return pageHead('Клиенты', 'Только псевдонимы. Настоящие имена и узнаваемые детали в демо-режиме не нужны.', '<button class="btn btn--primary" type="button" data-action="new-client">' + icon('plus') + ' Новый клиент</button>') +
      (p.clients.length ? '<div class="grid-3">' + p.clients.map(function (c) {
        var sessions = p.sessions.filter(function (s) { return s.clientId === c.id; });
        var notes = sessions.reduce(function (sum, s) { return sum + (s.notes ? s.notes.length : 0); }, 0);
        return '<article class="client-card"><div class="client-top"><div class="avatar client-avatar">' + esc(clientInitials(c.alias)) + '</div><div><div class="client-name">' + esc(c.alias) + '</div><div class="client-topic">' + esc(c.topic) + '</div></div></div>' +
          '<div class="client-stats"><span>' + sessions.length + ' ' + plural(sessions.length, ['сессия', 'сессии', 'сессий']) + '</span><span>' + notes + ' ' + plural(notes, ['заметка', 'заметки', 'заметок']) + '</span></div>' +
          '<button class="btn btn--secondary btn--small" type="button" data-action="open-client" data-id="' + esc(c.id) + '">Открыть карточку</button></article>';
      }).join('') + '</div>' : emptyBlock('Клиентов пока нет', 'Добавьте первого клиента под псевдонимом.', 'users'));
  }

  function renderClientDetail() {
    var client = clientById(state.selectedClientId);
    if (!client) return renderClients();
    var sessions = state.psychologist.sessions.filter(function (s) { return s.clientId === client.id; })
      .sort(function (a, b) { return String(b.date + b.time).localeCompare(String(a.date + a.time)); });
    var notes = sessions.reduce(function (sum, s) { return sum + (s.notes ? s.notes.length : 0); }, 0);
    var actions = '<button class="btn btn--primary btn--small" type="button" data-action="new-session" data-client-id="' + esc(client.id) + '">' + icon('plus') + ' Новая сессия</button>' +
      '<button class="btn btn--ghost btn--small" type="button" data-action="export-client" data-id="' + esc(client.id) + '">' + icon('download') + ' Экспорт</button>' +
      '<button class="btn btn--danger btn--small" type="button" data-action="delete-client" data-id="' + esc(client.id) + '">' + icon('trash') + ' Удалить</button>';
    return backLink('clients', 'Клиенты') +
      pageHead(client.alias, 'Карточка клиента под псевдонимом.', actions) +
      '<div class="stat-grid">' +
      stat('Сессии', String(sessions.length), 'всего', 'calendar') +
      stat('Заметки', String(notes), 'по сессиям', 'file') +
      stat('Тема', client.topic, 'запрос клиента', 'users') +
      stat('С нами с', fmtDateShort(client.createdAt), 'демо-дата', 'clock') +
      '</div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">Сессии клиента</div><div class="card-sub">Запланированные и прошедшие</div></div></div>' +
      sessionList(sessions) + '</div>' +
      '<div class="card card--pad"><div class="note-box">Экспорт в демо формирует JSON-файл с карточкой клиента и его сессиями. Удаление клиента удалит и его сессии — это действие требует подтверждения.</div></div>';
  }

  function renderSessions() {
    var sessions = state.psychologist.sessions.slice().sort(function (a, b) {
      return String(b.date + b.time).localeCompare(String(a.date + a.time));
    });
    return pageHead('Сессии', 'Планируйте встречи, ведите заметки и открывайте режим сессии.', '<button class="btn btn--primary" type="button" data-action="new-session">' + icon('plus') + ' Новая сессия</button>') +
      '<div class="card">' + sessionList(sessions) + '</div>';
  }

  function sessionActions(session) {
    if (session.status === 'completed') return '';
    if (session.status === 'in_progress' && state.psychologist.activeSession && state.psychologist.activeSession.sessionId === session.id) {
      return '<button class="btn btn--primary btn--small" type="button" data-action="resume-session">' + icon('play') + ' Продолжить сессию</button>';
    }
    return '<button class="btn btn--primary btn--small" type="button" data-action="start-session" data-id="' + esc(session.id) + '">' + icon('play') + ' Начать сессию</button>';
  }

  function renderSessionDetail() {
    var session = sessionById(state.selectedSessionId);
    if (!session) return renderSessions();
    var client = clientById(session.clientId);
    var notes = session.notes || [];
    var status = sessionStatus(session.status);
    return backLink('sessions', 'Сессии') +
      pageHead(session.topic, esc(client ? client.alias : 'Клиент') + ' · ' + esc(fmtDateLong(session.date)) + ', ' + esc(session.time) + ' · ' + status.label, sessionActions(session)) +
      '<div class="grid-2"><div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">Заметки</div><div class="card-sub">Только выдуманные данные</div></div></div>' +
      (notes.length ? '<div class="note-list">' + notes.slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); }).map(function (n) {
        return '<div class="note-item"><div class="note-date">' + esc(fmtDateLong(n.createdAt)) + '</div><div class="note-text">' + esc(n.text) + '</div></div>';
      }).join('') + '</div>' : '<div class="note-box">Заметок пока нет.</div>') +
      '<form data-form="add-note"><input type="hidden" name="sessionId" value="' + esc(session.id) + '">' +
      '<div class="field"><label for="add-note-text">Новая заметка</label><textarea class="input" id="add-note-text" name="text" placeholder="Что важно запомнить после сессии?" required></textarea></div>' +
      '<div class="form-actions"><button class="btn btn--secondary" type="submit">Сохранить заметку</button></div></form></div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">Аудиозаметка</div><div class="card-sub">Демо-расшифровка, выдуманный текст</div></div></div>' +
      '<details class="transcript"><summary>Показать демо-расшифровку</summary><div class="transcript-body">Клиент: «Иногда мне кажется, что я не справляюсь, и тогда я просто перестаю что-либо делать».<br><br>Психолог: «Давайте посмотрим, в какой момент это начинается и что помогает чуть-чуть иначе».</div></details>' +
      '<div class="note-box" style="margin-top:12px">В рабочей версии здесь будет загрузка аудио и локальная расшифровка. В прототипе настоящие файлы не загружаются.</div></div>' +
      '</div><div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">Параметры сессии</div></div></div>' +
      '<dl class="dl"><dt>Клиент</dt><dd>' + esc(client ? client.alias : '—') + '</dd><dt>Дата</dt><dd>' + esc(fmtDateLong(session.date)) + '</dd><dt>Время</dt><dd>' + esc(session.time) + '</dd><dt>Статус</dt><dd>' + badge(session.status, 'session') + '</dd></dl></div>' +
      '<div class="card card--pad"><div class="note-box">Режим сессии — отдельный экран с таймером и заметкой. Он показывает, как может выглядеть работа «здесь и сейчас».</div></div>' +
      '</div></div>';
  }

  function renderSessionMode() {
    var active = state.psychologist.activeSession;
    var session = active ? sessionById(active.sessionId) : null;
    if (!session) return renderPsychologistOverview();
    var client = clientById(session.clientId);
    var notes = session.notes || [];
    return '<div class="session-mode"><div class="card session-mode-card">' +
      '<div class="session-mode-top"><div><div class="eyebrow">Сессия идёт</div><h2>' + esc(session.topic) + '</h2>' +
      '<div class="mode-hint">' + esc(client ? client.alias : 'Клиент') + ' · ' + esc(fmtDateLong(session.date)) + ', ' + esc(session.time) + '</div></div>' +
      '<button class="btn btn--ghost btn--small" type="button" data-action="finish-session">' + icon('check') + ' Завершить сессию</button></div>' +
      '<div class="timer-label">Время сессии</div><div class="timer" id="session-timer">00:00:00</div>' +
      (notes.length ? '<div class="note-list">' + notes.slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); }).map(function (n) {
        return '<div class="note-item"><div class="note-date">' + esc(fmtDateLong(n.createdAt)) + '</div><div class="note-text">' + esc(n.text) + '</div></div>';
      }).join('') + '</div>' : '') +
      '<form data-form="session-note"><input type="hidden" name="sessionId" value="' + esc(session.id) + '">' +
      '<div class="field"><label for="session-mode-note">Заметка по ходу сессии</label><textarea class="input" id="session-mode-note" name="text" placeholder="Коротко: что происходит и что важно запомнить"></textarea></div>' +
      '<div class="mode-actions"><button class="btn btn--secondary" type="submit">Сохранить заметку</button>' +
      '<button class="btn btn--primary" type="button" data-action="finish-session">' + icon('check') + ' Завершить сессию</button>' +
      '<span class="hint">В демо таймер идёт, пока страница открыта.</span></div></form>' +
      '</div></div>';
  }

  function renderAI() {
    var p = state.psychologist;
    var history = p.aiHistory || [];
    var favorites = p.favorites.map(materialById).filter(Boolean);
    var samples = [
      'Как помочь клиенту пережить утрату?',
      'Клиент не может уснуть из-за тревоги',
      'У клиента депрессия и он не спит',
      'Что делать с выпадением волос на нервной почве?',
    ];
    return pageHead('AI-поиск по базе', 'Ответ собирается только из опубликованных материалов. Если в базе ничего нет — система честно об этом скажет.', '<span class="badge badge--planned">Токены: ' + p.profile.tokens + '</span>') +
      '<div class="ai-layout"><div>' +
      '<form class="card ai-form" data-form="ask-ai">' +
      '<div class="card-head"><div><div class="card-title">Спросите по проверенной базе</div><div class="card-sub">В демо цена найденного ответа — 5 токенов; если ничего не найдено, токены не списываются.</div></div></div>' +
      '<div class="ai-ask"><textarea class="input" id="ai-question" name="question" placeholder="Например: как помочь клиенту пережить утрату?" required></textarea>' +
      '<button class="btn btn--primary" type="submit">' + icon('spark') + ' Спросить</button></div>' +
      '<div class="ai-meta"><span>Ответ — только по материалам базы, со ссылками.</span><span>Осталось токенов: <strong>' + p.profile.tokens + '</strong></span></div>' +
      '<div class="chip-row">' + samples.map(function (q) {
        return '<button class="chip" type="button" data-action="sample-question" data-question="' + esc(q) + '">' + esc(q) + '</button>';
      }).join('') + '</div></form>' +
      '<div style="margin-top:16px">' + answerCard(p.aiCurrent) + '</div>' +
      '</div><div>' +
      '<div class="card"><div class="card-head" style="padding:20px 20px 0"><div><div class="card-title">Избранное</div><div class="card-sub">Материалы, отмеченные звёздочкой</div></div></div>' +
      (favorites.length ? '<div class="list">' + favorites.map(function (m) {
        return '<div class="list-item"><div class="list-main"><div class="list-title">' + esc(m.title) + '</div><div class="list-meta">' + esc(m.topic) + ' · ' + esc(m.type) + '</div></div>' +
          '<div class="list-side"><button class="btn btn--ghost btn--small" type="button" data-action="open-material" data-id="' + esc(m.id) + '">Открыть</button></div></div>';
      }).join('') + '</div>' : emptyBlock('Пока пусто', 'Нажмите звёздочку у источника в ответе.', 'star')) +
      '</div>' +
      '<div class="card"><div class="card-head" style="padding:20px 20px 0"><div><div class="card-title">История запросов</div><div class="card-sub">Последние ответы в демо-режиме</div></div></div>' +
      (history.length ? history.map(function (h) {
        var tokens = h.charge ? '−' + h.charge + ' ' + plural(h.charge, ['токен', 'токена', 'токенов']) : 'без списания';
        return '<div class="history-item"><div class="history-question">' + esc(h.question) + '</div>' +
          '<div class="history-meta">' + esc(fmtHistoryDate(h.createdAt)) + ' · ' + esc(tokens) + ' · ' + (h.found ? 'ответ по базе' : 'в базе нет') + '</div>' +
          '<details><summary>Показать ответ</summary><div class="history-answer">' + esc(h.answer) +
          (h.medicalLine ? '\n\n' + esc(h.medicalLine) : '') + '</div></details></div>';
      }).join('') : emptyBlock('История пуста', 'Задайте первый вопрос.', 'spark')) +
      '</div></div></div>';
  }

  function renderTokens() {
    var p = state.psychologist;
    var spent = (p.aiHistory || []).reduce(function (sum, h) { return sum + (h.charge || 0); }, 0);
    var tariffs = p.tariffs || L.TARIFFS;
    return pageHead('Токены и тариф', 'Демо-цифры: 500 токенов на 21 день. Реальные тарифы и лимиты — в DECISIONS.md; оплата в прототипе не подключена.') +
      '<div class="stat-grid">' +
      stat('Остаток', String(p.profile.tokens), 'токенов', 'wallet') +
      stat('Тариф', p.profile.plan, 'демо-период', 'star') +
      stat('Демо', p.profile.demoDaysLeft + ' дн.', 'осталось', 'clock') +
      stat('Списано', String(spent), 'за запросы AI', 'spark') +
      '</div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">Тарифы</div><div class="card-sub">Как в демо-кабинете: Демо, Базовый, Профессиональный</div></div></div>' +
      '<div class="tariff-grid">' + tariffs.map(function (t) {
        var current = t.name === p.profile.plan;
        var price = t.price ? fmtRub(t.price) : 'Бесплатно';
        return '<article class="tariff' + (current ? ' current' : '') + '"><h3>' + esc(t.name) + '</h3>' +
          '<div class="tariff-price">' + esc(price) + '</div>' +
          '<div class="tariff-note">' + esc(t.note) + '<br>' + esc(t.tokens) + ' ' + plural(t.tokens, ['токен', 'токена', 'токенов']) + '</div>' +
          '<button class="btn ' + (current ? 'btn--secondary' : 'btn--primary') + ' btn--small" type="button" data-action="buy-tariff" data-id="' + esc(t.id) + '"' + (current ? ' disabled' : '') + '>' + (current ? 'Текущий тариф' : 'Выбрать (демо)') + '</button></article>';
      }).join('') + '</div>' +
      '<div class="note-box" style="margin-top:14px">В прототипе оплата не подключена. Здесь показано, как будут выглядеть тарифы и кнопка выбора.</div></div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">Последние списания</div><div class="card-sub">Демо-история токенов</div></div></div>' +
      ((p.aiHistory || []).filter(function (h) { return h.charge > 0; }).length ? '<div class="list">' + (p.aiHistory || []).filter(function (h) { return h.charge > 0; }).slice(0, 8).map(function (h) {
        return '<div class="list-item"><div class="list-main"><div class="list-title">' + esc(h.question) + '</div><div class="list-meta">' + esc(fmtHistoryDate(h.createdAt)) + '</div></div><div class="list-side"><span class="badge badge--neutral">−' + esc(h.charge) + '</span></div></div>';
      }).join('') + '</div>' : emptyBlock('Списаний нет', 'Задайте вопрос в AI-поиске.', 'wallet')) +
      '</div>';
  }

  function renderExpertOverview() {
    var own = ownMaterials();
    var published = own.filter(function (m) { return m.status === 'published'; });
    var review = own.filter(function (m) { return m.status === 'under_review'; });
    var payouts = state.expert.payouts;
    return pageHead('Обзор', 'Кабинет эксперта: материалы, модерация и начисления.', '<button class="btn btn--primary" type="button" data-action="upload-material">' + icon('upload') + ' Загрузить материал</button>') +
      '<div class="stat-grid">' +
      stat('Мои материалы', String(own.length), 'всего', 'folder') +
      stat('Опубликовано', String(published.length), 'в базе', 'check') +
      stat('На модерации', String(review.length), 'ждут проверки', 'shield') +
      stat('Доступно к выплате', fmtRub(payouts.available), 'минимум 5 000 ₽', 'wallet') +
      '</div>' +
      '<div class="grid-2"><div><div class="card"><div class="card-head" style="padding:20px 20px 0"><div><div class="card-title">Последние материалы</div><div class="card-sub">Статусы меняются после проверки модератором</div></div>' +
      '<button class="btn btn--ghost btn--small" type="button" data-action="nav" data-view="materials">Все материалы</button></div>' +
      (own.length ? '<div class="material-list" style="padding:14px 20px 20px">' + own.slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); }).slice(0, 4).map(function (m) {
        return '<div class="note-item"><div class="material-top"><div><div class="list-title">' + esc(m.title) + '</div><div class="list-meta">' + esc(m.topic) + ' · ' + esc(m.type) + '</div></div>' + badge(m.status, 'material') + '</div></div>';
      }).join('') + '</div>' : emptyBlock('Материалов пока нет', 'Загрузите первый материал.', 'folder')) +
      '</div></div><div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">Выплаты</div><div class="card-sub">Ручные выплаты раз в месяц</div></div></div>' +
      '<div class="note-box">Минимальная сумма — 5 000 ₽. Заявка отправляется в демо-режиме кнопкой в разделе «Начисления».</div>' +
      '<div class="material-actions"><button class="btn btn--secondary" type="button" data-action="nav" data-view="accruals">' + icon('wallet') + ' Начисления</button></div></div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">Ставка</div></div></div>' +
      '<div class="note-box">Демо: 10% с платных подписчиков. В реальных условиях — 10% для всех экспертов, 12,5% со 2-го года и 15% с 3-го года для первых 50.</div></div>' +
      '</div></div>';
  }

  function renderExpertMaterials() {
    var own = ownMaterials().slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    return pageHead('Мои материалы', 'Черновики, материалы на модерации, возвращённые и опубликованные.', '<button class="btn btn--primary" type="button" data-action="upload-material">' + icon('upload') + ' Загрузить материал</button>') +
      (own.length ? '<div class="material-list">' + own.map(function (m) {
        var actions = '<button class="btn btn--ghost btn--small" type="button" data-action="open-material" data-id="' + esc(m.id) + '">Подробнее</button>';
        if (m.status === 'draft' || m.status === 'returned') {
          actions = '<button class="btn btn--primary btn--small" type="button" data-action="submit-material" data-id="' + esc(m.id) + '">' + icon('upload') + ' Отправить на модерацию</button>' + actions;
        }
        return '<article class="card material-card"><div class="material-top"><div><div class="material-title">' + esc(m.title) + '</div>' + materialMeta(m) + '</div>' + badge(m.status, 'material') + '</div>' +
          '<div class="material-text">' + esc(m.answer) + '</div>' +
          (m.returnReason ? '<div class="note-box warn" style="margin-top:10px">Возвращён: ' + esc(m.returnReason) + '</div>' : '') +
          '<div class="material-actions">' + actions + '</div></article>';
      }).join('') + '</div>' : emptyBlock('Материалов пока нет', 'Загрузите первый материал.', 'folder'));
  }

  function renderExpertAccruals() {
    var pay = state.expert.payouts;
    var requested = pay.requestedAmount > 0;
    var canRequest = !requested && pay.available >= L.MIN_PAYOUT;
    return pageHead('Начисления', 'Демо-цифры: начисления и выплаты эксперту.', '') +
      '<div class="stat-grid">' +
      stat('Начислено всего', fmtRub(pay.total), 'за всё время', 'wallet') +
      stat('Выплачено', fmtRub(pay.paid), 'закрытые выплаты', 'check') +
      stat('Доступно', fmtRub(pay.available), 'можно запросить', 'wallet') +
      stat('Заявка', requested ? fmtRub(pay.requestedAmount) : '—', requested ? 'отправлена' : 'не отправлена', 'clock') +
      '</div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">Заявка на выплату</div><div class="card-sub">Минимальная сумма — 5 000 ₽; выплаты вручную раз в месяц.</div></div>' +
      '<button class="btn btn--primary" type="button" data-action="request-payout"' + (canRequest ? '' : ' disabled') + '>' + icon('wallet') + ' Запросить выплату</button></div>' +
      (requested ? '<div class="note-box ok">Заявка на ' + esc(fmtRub(pay.requestedAmount)) + ' отправлена. В демо-режиме выплата не происходит — это витрина.</div>' :
        (pay.available < L.MIN_PAYOUT ? '<div class="note-box warn">Доступно ' + esc(fmtRub(pay.available)) + ' — меньше минимальной суммы 5 000 ₽.</div>' : '<div class="note-box">Доступно ' + esc(fmtRub(pay.available)) + ' ₽ — можно запросить выплату.</div>')) +
      '</div>' +
      '<div class="card card--pad"><div class="card-head"><div><div class="card-title">История выплат</div></div></div>' +
      ((state.expert.payoutHistory || []).length ? '<div class="list">' + state.expert.payoutHistory.map(function (p) {
        return '<div class="list-item"><div class="list-main"><div class="list-title">' + esc(fmtRub(p.amount)) + '</div><div class="list-meta">' + esc(fmtDateLong(p.date)) + '</div></div><div class="list-side"><span class="badge badge--published">' + esc(p.status) + '</span></div></div>';
      }).join('') + '</div>' : emptyBlock('Выплат пока нет', 'Здесь появится история.', 'wallet')) +
      '</div>' +
      '<div class="card card--pad"><div class="note-box">Ставка эксперта: 10% с платных подписчиков (демо). Подробные правила — в DECISIONS.md.</div></div>';
  }

  function renderModeratorQueue() {
    var queue = underReviewMaterials().slice().sort(function (a, b) { return String(a.createdAt).localeCompare(String(b.createdAt)); });
    return pageHead('Очередь проверки', 'Каждый материал проверяется вручную до публикации: права, тема, качество, безопасность.', '<span class="queue-count">' + icon('shield') + ' ' + queue.length + ' ' + plural(queue.length, ['материал', 'материала', 'материалов']) + '</span>') +
      (queue.length ? '<div class="material-list">' + queue.map(function (m) {
        return '<article class="card material-card"><div class="material-top"><div><div class="material-title">' + esc(m.title) + '</div>' + materialMeta(m) +
          '<div class="material-text">' + esc(m.answer) + '</div></div><div>' + badge(m.status, 'material') + '</div></div>' +
          '<div class="material-actions"><button class="btn btn--primary btn--small" type="button" data-action="moderate" data-id="' + esc(m.id) + '">' + icon('shield') + ' Проверить</button>' +
          '<button class="btn btn--ghost btn--small" type="button" data-action="open-material" data-id="' + esc(m.id) + '">Подробнее</button></div></article>';
      }).join('') + '</div>' : emptyBlock('Очередь пуста', 'Все материалы проверены. Новые появятся после отправки экспертом.', 'check'));
  }

  function renderModeratorMaterials() {
    var all = state.materials.slice().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    return pageHead('Все материалы', 'Все материалы в демо-базе и их статусы.', '<span class="queue-count">' + icon('folder') + ' ' + all.length + ' ' + plural(all.length, ['материал', 'материала', 'материалов']) + '</span>') +
      (all.length ? '<div class="material-list">' + all.map(function (m) {
        return '<article class="card material-card"><div class="material-top"><div><div class="material-title">' + esc(m.title) + '</div>' + materialMeta(m) +
          '<div class="material-text">' + esc(m.answer) + '</div></div>' + badge(m.status, 'material') + '</div>' +
          '<div class="material-actions"><button class="btn btn--ghost btn--small" type="button" data-action="open-material" data-id="' + esc(m.id) + '">Подробнее</button>' +
          (m.status === 'under_review' ? '<button class="btn btn--primary btn--small" type="button" data-action="moderate" data-id="' + esc(m.id) + '">Проверить</button>' : '') +
          '</div></article>';
      }).join('') + '</div>' : emptyBlock('Материалов нет', 'База пока пуста.', 'folder'));
  }

  function modalShell(title, subtitle, body, foot, wide) {
    return '<div class="modal-overlay"><div class="modal' + (wide ? ' modal--wide' : '') + '" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><div><div class="modal-title">' + esc(title) + '</div>' + (subtitle ? '<div class="modal-sub">' + esc(subtitle) + '</div>' : '') + '</div>' +
      '<button class="modal-close" type="button" data-action="close-modal" aria-label="Закрыть">×</button></div>' +
      '<div class="modal-body">' + body + '</div>' +
      (foot ? '<div class="modal-foot">' + foot + '</div>' : '') +
      '</div></div>';
  }

  function clientOptions(selected) {
    return state.psychologist.clients.map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (c.id === selected ? ' selected' : '') + '>' + esc(c.alias) + '</option>';
    }).join('');
  }

  function modalNewClient() {
    return modalShell('Новый клиент', 'Только псевдоним. Не вводите настоящее имя.', 
      '<form data-form="new-client"><div class="field"><label for="new-client-alias">Псевдоним</label>' +
      '<input class="input" id="new-client-alias" name="alias" maxlength="40" placeholder="Например: Клиент Г." autocomplete="off" required>' +
      '<span class="hint">В демо-режиме остальные данные клиента не нужны.</span></div>' +
      '<div class="form-actions"><button class="btn btn--ghost" type="button" data-action="close-modal">Отмена</button>' +
      '<button class="btn btn--primary" type="submit">' + icon('plus') + ' Добавить клиента</button></div></form>');
  }

  function modalNewSession(clientId) {
    return modalShell('Новая сессия', 'Дата, время и тема. В демо можно менять и удалять данных сколько угодно.', 
      '<form data-form="new-session">' +
      '<div class="form-grid"><div class="field"><label for="session-client">Клиент</label><select class="input" id="session-client" name="clientId" required>' +
      '<option value="">Выберите клиента</option>' + clientOptions(clientId) + '</select></div>' +
      '<div class="field"><label for="session-topic">Тема</label><input class="input" id="session-topic" name="topic" placeholder="Например: тревога перед встречей" required></div></div>' +
      '<div class="form-grid"><div class="field"><label for="session-date">Дата</label><input class="input" type="date" id="session-date" name="date" value="' + L.isoOffset(0) + '" required></div>' +
      '<div class="field"><label for="session-time">Время</label><input class="input" type="time" id="session-time" name="time" value="10:00" required></div></div>' +
      '<div class="form-actions"><button class="btn btn--ghost" type="button" data-action="close-modal">Отмена</button>' +
      '<button class="btn btn--primary" type="submit">' + icon('plus') + ' Создать сессию</button></div></form>');
  }

  function modalUpload() {
    return modalShell('Загрузить материал', 'Демо-загрузка: настоящий файл не загружается, но материал появится в списке.', 
      '<form data-form="upload-material"><div class="field"><label for="material-title">Название</label>' +
      '<input class="input" id="material-title" name="title" placeholder="Например: Сон и тревога" required></div>' +
      '<div class="form-grid"><div class="field"><label for="material-topic">Тема</label><select class="input" id="material-topic" name="topic" required>' +
      '<option value="">Выберите тему</option>' + L.TOPICS.map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="material-type">Тип</label><select class="input" id="material-type" name="type" required>' +
      '<option value="Видео">Видео</option><option value="Аудио">Аудио</option><option value="Текст">Текст</option><option value="Изображение">Изображение</option></select></div></div>' +
      '<div class="field"><label for="material-rights">Источник прав</label><input class="input" id="material-rights" name="rights" value="Права подтверждены (демо)" required></div>' +
      '<div class="field"><label for="material-description">Краткое описание / тезисы</label><textarea class="input" id="material-description" name="description" placeholder="Что разбирается в материале"></textarea></div>' +
      '<div class="field"><label for="material-keywords">Ключевые слова для поиска</label><input class="input" id="material-keywords" name="keywords" placeholder="сон, тревога, засыпание"><span class="hint">Через запятую. Чем точнее, тем легче найти материал в AI-поиске.</span></div>' +
      '<div class="form-actions"><button class="btn btn--ghost" type="button" data-action="close-modal">Отмена</button>' +
      '<button class="btn btn--primary" type="submit">' + icon('upload') + ' Добавить черновик</button></div></form>');
  }

  function modalMaterial(materialId) {
    var m = materialById(materialId);
    if (!m) return '';
    return modalShell(m.title, 'Карточка материала', 
      '<dl class="dl"><dt>Статус</dt><dd>' + badge(m.status, 'material') + '</dd><dt>Автор</dt><dd>' + esc(m.author) + '</dd>' +
      '<dt>Тема</dt><dd>' + esc(m.topic) + '</dd><dt>Тип</dt><dd>' + esc(m.type) + '</dd>' +
      '<dt>Права</dt><dd>' + esc(m.rights || 'не указаны') + '</dd><dt>Создан</dt><dd>' + esc(fmtDateShort(m.createdAt)) + '</dd>' +
      (m.returnReason ? '<dt>Возврат</dt><dd>' + esc(m.returnReason) + '</dd>' : '') + '</dl>' +
      '<div class="modal-section"><h4>Описание</h4><p class="material-text">' + esc(m.answer) + '</p></div>',
      '<button class="btn btn--secondary" type="button" data-action="close-modal">Закрыть</button>');
  }

  function modalModerate(materialId) {
    var m = materialById(materialId);
    if (!m) return '';
    var checks = ui.modal && ui.modal.checks ? ui.modal.checks : {};
    var allChecked = checks.rights && checks.topic && checks.quality && checks.safety;
    var items = [
      ['rights', 'Права и источник подтверждены'],
      ['topic', 'Материал соответствует выбранной теме'],
      ['quality', 'Есть описание и понятные тезисы'],
      ['safety', 'Нет диагнозов, дозировок и схем лечения'],
    ];
    var body = '<div class="modal-note">Проверьте материал вручную. Публикация откроется после всех пунктов чек-листа.</div>' +
      '<dl class="dl"><dt>Автор</dt><dd>' + esc(m.author) + '</dd><dt>Тема</dt><dd>' + esc(m.topic) + '</dd><dt>Тип</dt><dd>' + esc(m.type) + '</dd><dt>Права</dt><dd>' + esc(m.rights || 'не указаны') + '</dd></dl>' +
      '<div class="modal-section"><h4>Описание</h4><p class="material-text">' + esc(m.answer) + '</p></div>' +
      '<div class="modal-section"><h4>Чек-лист</h4><div class="checklist">' + items.map(function (it) {
        return '<label class="check-item"><input type="checkbox" data-check="' + it[0] + '"' + (checks[it[0]] ? ' checked' : '') + '><span>' + esc(it[1]) + '</span></label>';
      }).join('') + '</div></div>';
    var foot = '<button class="btn btn--secondary" type="button" data-action="return-material" data-id="' + esc(m.id) + '">Вернуть на доработку</button>' +
      '<button class="btn btn--primary" type="button" data-action="publish-material" data-id="' + esc(m.id) + '"' + (allChecked ? '' : ' disabled') + '>' + icon('check') + ' Опубликовать</button>' +
      '<button class="btn btn--ghost" type="button" data-action="close-modal">Закрыть</button>';
    return modalShell('Проверка материала', m.title, body, foot, true);
  }

  function modalReturn(materialId) {
    var m = materialById(materialId);
    if (!m) return '';
    return modalShell('Вернуть на доработку', m.title, 
      '<form data-form="return-reason"><input type="hidden" name="materialId" value="' + esc(m.id) + '">' +
      '<div class="field"><label for="return-reason">Что исправить</label><textarea class="input" id="return-reason" name="reason" placeholder="Например: не указан источник прав" required></textarea></div>' +
      '<div class="form-actions"><button class="btn btn--ghost" type="button" data-action="close-modal">Отмена</button>' +
      '<button class="btn btn--danger" type="submit">Вернуть</button></div></form>');
  }

  function modalConfirm(kind, options) {
    var opts = options || {};
    return modalShell(opts.title || 'Подтвердите действие', opts.subtitle || '', 
      '<div class="modal-note ' + (opts.tone === 'bad' ? 'bad' : '') + '">' + opts.text + '</div>',
      '<button class="btn btn--ghost" type="button" data-action="close-modal">Отмена</button>' +
      '<button class="btn ' + (opts.tone === 'bad' ? 'btn--danger' : 'btn--primary') + '" type="button" data-action="' + kind + '">' + esc(opts.confirmLabel || 'Подтвердить') + '</button>');
  }

  function renderModal() {
    if (!ui.modal) { modalEl.innerHTML = ''; document.body.classList.remove('modal-open'); return; }
    var type = ui.modal.type;
    var html = '';
    if (type === 'new-client') html = modalNewClient();
    else if (type === 'new-session') html = modalNewSession(ui.modal.clientId || state.selectedClientId || '');
    else if (type === 'upload-material') html = modalUpload();
    else if (type === 'material') html = modalMaterial(ui.modal.materialId);
    else if (type === 'moderate') html = modalModerate(ui.modal.materialId);
    else if (type === 'return-reason') html = modalReturn(ui.modal.materialId);
    else if (type === 'confirm-delete-client') {
      var c = clientById(ui.modal.clientId);
      html = modalConfirm('confirm-delete-client', {
        title: 'Удалить клиента?',
        subtitle: c ? c.alias : '',
        text: 'Будут удалены карточка клиента, его сессии и заметки. Это демо-данные, но действие необратимо до сброса демо.',
        confirmLabel: 'Удалить клиента',
        tone: 'bad',
      });
    } else if (type === 'confirm-reset') {
      html = modalConfirm('confirm-reset', {
        title: 'Сбросить демо?',
        subtitle: 'Все изменения в прототипе',
        text: 'Карточки, сессии, материалы и настройки вернутся к исходным демо-данным. Это действие нельзя отменить.',
        confirmLabel: 'Сбросить демо',
        tone: 'bad',
      });
    } else if (type === 'confirm-payout') {
      html = modalConfirm('confirm-payout', {
        title: 'Запросить выплату?',
        subtitle: fmtRub(state.expert.payouts.available),
        text: 'В демо-режиме выплата не происходит. Будет показана заявка, как это выглядело бы в кабинете эксперта.',
        confirmLabel: 'Отправить заявку',
      });
    }
    modalEl.innerHTML = html;
    document.body.classList.toggle('modal-open', !!html);
  }

  function openModal(modal) {
    ui.modal = modal;
    renderModal();
    var first = modalEl.querySelector('input, textarea, select');
    if (first && first.type !== 'hidden') setTimeout(function () { first.focus(); }, 0);
  }

  function closeModal() {
    ui.modal = null;
    renderModal();
  }

  function showToast(message, tone) {
    toastEl.textContent = message;
    toastEl.className = 'toast show' + (tone ? ' toast--' + tone : '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.className = 'toast';
    }, 4200);
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* file:// may restrict storage */ }
  }

  function loadState() {
    try {
      if (new URLSearchParams(window.location.search).has('fresh')) {
        localStorage.removeItem(STORAGE_KEY);
      }
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && parsed.psychologist && parsed.expert && parsed.materials) {
          return parsed;
        }
      }
    } catch (e) { /* ignore */ }
    return L.createInitialState();
  }

  function commit() {
    saveState();
    render();
  }

  function downloadJson(filename, data) {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function allChecksPassed() {
    var checks = ui.modal && ui.modal.checks;
    return !!(checks && checks.rights && checks.topic && checks.quality && checks.safety);
  }

  function clearTimer() {
    if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
  }

  function startTimer() {
    clearTimer();
    var el = document.getElementById('session-timer');
    var active = state.psychologist && state.psychologist.activeSession;
    if (!el || !active) return;
    function tick() {
      var diff = Math.max(0, Date.now() - active.startedAt);
      var h = String(Math.floor(diff / 3600000)).padStart(2, '0');
      var m = String(Math.floor(diff % 3600000 / 60000)).padStart(2, '0');
      var s = String(Math.floor(diff % 60000 / 1000)).padStart(2, '0');
      var node = document.getElementById('session-timer');
      if (node) node.textContent = h + ':' + m + ':' + s;
    }
    tick();
    timerHandle = setInterval(tick, 1000);
  }

  function render() {
    clearTimer();
    if (!state.role) appEl.innerHTML = renderLanding();
    else appEl.innerHTML = renderShell();
    renderModal();
    if (state.role === 'psychologist' && state.view === 'session-mode' && state.psychologist.activeSession) {
      startTimer();
    }
  }

  function handleClick(event) {
    if (event.target && event.target.classList && event.target.classList.contains('modal-overlay')) {
      closeModal();
      return;
    }
    var el = event.target.closest ? event.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');
    var active = state.psychologist && state.psychologist.activeSession;

    if ((action === 'logout' || action === 'nav') && active) {
      showToast('Сессия идёт. Завершите её или вернитесь в неё.', 'error');
      return;
    }

    if (action === 'enter-role') {
      state.role = el.getAttribute('data-role');
      state.view = defaultView(state.role);
      commit();
    } else if (action === 'logout') {
      state.role = null;
      state.view = 'overview';
      closeModal();
      commit();
    } else if (action === 'nav') {
      state.view = el.getAttribute('data-view');
      closeModal();
      commit();
    } else if (action === 'open-client') {
      state.selectedClientId = id;
      state.view = 'client';
      commit();
    } else if (action === 'open-session') {
      state.selectedSessionId = id;
      state.view = 'session';
      commit();
    } else if (action === 'new-client') {
      openModal({ type: 'new-client' });
    } else if (action === 'new-session') {
      openModal({ type: 'new-session', clientId: el.getAttribute('data-client-id') || '' });
    } else if (action === 'upload-material') {
      openModal({ type: 'upload-material' });
    } else if (action === 'delete-client') {
      openModal({ type: 'confirm-delete-client', clientId: id });
    } else if (action === 'export-client') {
      var data = L.exportClientData(state, id);
      if (!data) { showToast('Клиент не найден.', 'error'); return; }
      var safeName = String(data.client.alias || 'client').replace(/[^a-zA-Zа-яА-Я0-9_-]+/g, '-');
      downloadJson('praxis-demo-' + safeName + '.json', data);
      showToast('Демо-файл сформирован: данные клиента и его сессий.', 'info');
    } else if (action === 'start-session') {
      var started = L.startSession(state, id);
      if (started.error) { showToast(started.error, 'error'); return; }
      state.selectedSessionId = id;
      state.view = 'session-mode';
      commit();
    } else if (action === 'resume-session') {
      state.view = 'session-mode';
      commit();
    } else if (action === 'finish-session') {
      if (!active) { showToast('Активной сессии нет.', 'error'); return; }
      var ta = document.getElementById('session-mode-note');
      var finished = L.finishSession(state, active.sessionId, ta ? ta.value : '');
      if (finished.error) { showToast(finished.error, 'error'); return; }
      state.view = 'session';
      commit();
      showToast('Сессия завершена. Заметка сохранена.', 'ok');
    } else if (action === 'open-material') {
      openModal({ type: 'material', materialId: id });
    } else if (action === 'toggle-favorite') {
      var added = L.toggleFavorite(state, id);
      commit();
      showToast(added ? 'Добавлено в избранное.' : 'Убрано из избранного.', 'ok');
    } else if (action === 'submit-material') {
      var submitted = L.submitMaterial(state, id);
      if (submitted.error) { showToast(submitted.error, 'error'); return; }
      commit();
      showToast('Материал отправлен на модерацию.', 'ok');
    } else if (action === 'moderate') {
      openModal({ type: 'moderate', materialId: id, checks: { rights: false, topic: false, quality: false, safety: false } });
    } else if (action === 'publish-material') {
      if (!allChecksPassed()) { showToast('Отметьте все пункты чек-листа.', 'error'); return; }
      var published = L.publishMaterial(state, id);
      if (published.error) { showToast(published.error, 'error'); return; }
      closeModal();
      commit();
      showToast('Материал опубликован и доступен в AI-поиске.', 'ok');
    } else if (action === 'return-material') {
      openModal({ type: 'return-reason', materialId: id });
    } else if (action === 'request-payout') {
      openModal({ type: 'confirm-payout' });
    } else if (action === 'buy-tariff') {
      showToast('Это прототип: оплата не подключена. Тариф показан для примера.', 'info');
    } else if (action === 'sample-question') {
      var field = document.getElementById('ai-question');
      if (field) { field.value = el.getAttribute('data-question'); field.focus(); }
    } else if (action === 'reset-demo') {
      openModal({ type: 'confirm-reset' });
    } else if (action === 'close-modal') {
      closeModal();
    } else if (action === 'confirm-delete-client') {
      var clientId = ui.modal && ui.modal.clientId;
      if (clientId) {
        L.deleteClient(state, clientId);
        closeModal();
        state.view = 'clients';
        commit();
        showToast('Клиент и его сессии удалены из демо.', 'ok');
      }
    } else if (action === 'confirm-reset') {
      state = L.createInitialState();
      closeModal();
      saveState();
      render();
      showToast('Демо сброшено к исходным данным.', 'ok');
    } else if (action === 'confirm-payout') {
      var payout = L.requestPayout(state);
      closeModal();
      if (payout.error) {
        showToast(payout.error, 'error');
        return;
      }
      commit();
      showToast('Заявка на выплату ' + fmtRub(payout.amount) + ' отправлена (демо).', 'ok');
    }
  }

  function handleSubmit(event) {
    var form = event.target.closest ? event.target.closest('form[data-form]') : null;
    if (!form) return;
    event.preventDefault();
    var kind = form.getAttribute('data-form');
    var fd = new FormData(form);

    if (kind === 'new-client') {
      var addedClient = L.addClient(state, fd.get('alias'));
      if (addedClient.error) { showToast(addedClient.error, 'error'); return; }
      closeModal();
      state.view = 'clients';
      commit();
      showToast('Клиент добавлен под псевдонимом.', 'ok');
    } else if (kind === 'new-session') {
      var addedSession = L.addSession(state, {
        clientId: fd.get('clientId'),
        date: fd.get('date'),
        time: fd.get('time'),
        topic: fd.get('topic'),
      });
      if (addedSession.error) { showToast(addedSession.error, 'error'); return; }
      closeModal();
      state.selectedSessionId = addedSession.session.id;
      state.view = 'session';
      commit();
      showToast('Сессия создана.', 'ok');
    } else if (kind === 'add-note') {
      var addedNote = L.addNote(state, fd.get('sessionId'), fd.get('text'));
      if (addedNote.error) { showToast(addedNote.error, 'error'); return; }
      commit();
      showToast('Заметка сохранена.', 'ok');
    } else if (kind === 'session-note') {
      var modeNote = L.addNote(state, fd.get('sessionId'), fd.get('text'));
      if (modeNote.error) { showToast(modeNote.error, 'error'); return; }
      commit();
      showToast('Заметка сохранена в сессии.', 'ok');
    } else if (kind === 'ask-ai') {
      var answer = L.askAI(state, fd.get('question'));
      if (answer.error) { showToast(answer.error, 'error'); return; }
      commit();
      if (answer.found) showToast('Ответ найден в базе. Списано ' + answer.charge + ' токенов (демо).', 'ok');
      else showToast('В базе нет подходящего материала. Токены не списаны.', 'info');
      var card = document.querySelector('.answer-card');
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (kind === 'upload-material') {
      var uploaded = L.uploadMaterial(state, {
        title: fd.get('title'),
        topic: fd.get('topic'),
        type: fd.get('type'),
        rights: fd.get('rights'),
        description: fd.get('description'),
        keywords: fd.get('keywords'),
      });
      if (uploaded.error) { showToast(uploaded.error, 'error'); return; }
      closeModal();
      state.view = 'materials';
      commit();
      showToast('Черновик добавлен. Его можно отправить на модерацию.', 'ok');
    } else if (kind === 'return-reason') {
      var returned = L.returnMaterial(state, fd.get('materialId'), fd.get('reason'));
      if (returned.error) { showToast(returned.error, 'error'); return; }
      closeModal();
      commit();
      showToast('Материал возвращён эксперту на доработку.', 'ok');
    }
  }

  function handleChange(event) {
    var target = event.target;
    if (target.matches && target.matches('select[data-action="switch-role"]')) {
      var role = target.value;
      var active = state.psychologist && state.psychologist.activeSession;
      if (active && role !== 'psychologist') {
        showToast('Сессия идёт. Завершите её перед сменой кабинета.', 'error');
        render();
        return;
      }
      state.role = role;
      state.view = defaultView(role);
      closeModal();
      commit();
      return;
    }
    if (target.matches && target.matches('[data-check]') && ui.modal) {
      ui.modal.checks[target.getAttribute('data-check')] = target.checked;
      renderModal();
    }
  }

  function applyUrlState() {
    try {
      var params = new URLSearchParams(window.location.search);
      var role = params.get('role');
      var view = params.get('view');
      if (role === 'psychologist' || role === 'expert' || role === 'moderator') {
        state.role = role;
        state.view = view || defaultView(role);
      }
      var clientId = params.get('client');
      if (clientId && state.role === 'psychologist' && state.psychologist.clients.some(function (c) { return c.id === clientId; })) {
        state.selectedClientId = clientId;
        if (!view) state.view = 'client';
      }
      var sessionId = params.get('session');
      if (sessionId && state.role === 'psychologist' && state.psychologist.sessions.some(function (s) { return s.id === sessionId; })) {
        state.selectedSessionId = sessionId;
        if (!view) state.view = 'session';
      }
    } catch (e) { /* older browser without URLSearchParams */ }
  }

  document.addEventListener('click', handleClick);
  document.addEventListener('submit', handleSubmit);
  document.addEventListener('change', handleChange);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && ui.modal) closeModal();
  });

  applyUrlState();
  render();
})();
