/* Praxis demo logic: pure-ish state helpers, usable in browser and Node tests. */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'praxis-demo-v1';
  var DEMO_TOKEN_COST = 5;
  var MIN_PAYOUT = 5000;
  var FIXED_MEDICAL_LINE =
    'Часть вопроса касается диагностики и лечения — это вне компетенции Praxis. Рекомендуется консультация врача.';

  var TARIFFS = [
    {
      id: 'demo',
      name: 'Демо',
      price: 0,
      tokens: 500,
      days: 21,
      note: 'Бесплатно 21 день.',
    },
    {
      id: 'basic',
      name: 'Базовый',
      price: 3000,
      tokens: 3000,
      days: 30,
      note: '3 000 ₽ = 3 000 токенов.',
    },
    {
      id: 'pro',
      name: 'Профессиональный',
      price: 5000,
      tokens: 6000,
      days: 30,
      note: '5 000 ₽ = 5 000 токенов + 1 000 бонусных.',
    },
  ];

  var TOPICS = [
    'Процесс терапии',
    'Отношения и пары',
    'Тревога и паника',
    'Горе и утрата',
    'Границы',
  ];

  var MEDICAL_RE =
    /депресс|диагноз|диагностик|таблет|лекарств|дозиров|симптом|лечени|психиатр|психотерапевт|выпадени|аппетит|бессонниц/i;

  var STOP_WORDS = {
    работает: 1, работа: 1, этапы: 1, этап: 1, задачи: 1, задача: 1, важно: 1, знать: 1,
    первые: 1, шаги: 1, при: 1, для: 1, как: 1, или: 1, это: 1, его: 1, она: 1, они: 1,
    клиент: 1, клиента: 1, клиенту: 1, материал: 1, материала: 1, видео: 1, аудио: 1,
    текст: 1, что: 1, чем: 1, когда: 1, после: 1, перед: 1, чтобы: 1, можно: 1, нужно: 1,
    помощь: 1, помочь: 1, работе: 1, работы: 1, случае: 1,
  };

  function normalize(value) {
    return String(value == null ? '' : value)
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/\u00a0/g, ' ');
  }

  function stem(word) {
    var w = normalize(word).replace(/[^a-zа-я0-9]/g, '');
    if (w.length <= 3) return w;
    return w.slice(0, Math.max(3, w.length - 2));
  }

  function extractKeywords(value) {
    var words = normalize(value).split(/[^a-zа-я0-9]+/).filter(function (w) {
      return w.length >= 3 && !STOP_WORDS[w];
    });
    var out = [];
    words.forEach(function (w) {
      var s = stem(w);
      if (s && out.indexOf(s) === -1) out.push(s);
    });
    return out.slice(0, 14);
  }

  function unique(list) {
    var out = [];
    list.forEach(function (item) {
      if (item && out.indexOf(item) === -1) out.push(item);
    });
    return out;
  }

  function isoOffset(days) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + Number(days || 0));
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }

  function isMedicalQuestion(text) {
    return MEDICAL_RE.test(normalize(text));
  }

  function materialScore(material, tokens) {
    var score = 0;
    var keywords = (material.keywords || []).map(stem);
    tokens.forEach(function (token) {
      if (keywords.some(function (keyword) {
        return keyword && (keyword.indexOf(token) !== -1 || token.indexOf(keyword) !== -1);
      })) {
        score += 1;
      }
    });
    return score;
  }

  function findMaterials(state, question) {
    var tokens = extractKeywords(question);
    return (state.materials || [])
      .filter(function (m) { return m.status === 'published'; })
      .map(function (m) { return { material: m, score: materialScore(m, tokens) }; })
      .filter(function (entry) { return entry.score > 0; })
      .sort(function (a, b) {
        return b.score - a.score || String(a.material.createdAt).localeCompare(String(b.material.createdAt));
      })
      .slice(0, 2)
      .map(function (entry) { return entry.material; });
  }

  function answerQuestion(state, question) {
    var q = String(question == null ? '' : question).trim();
    if (!q) return { error: 'Введите вопрос.' };
    var picked = findMaterials(state, q);
    var medical = isMedicalQuestion(q);
    var medicalLine = medical ? FIXED_MEDICAL_LINE : null;

    if (!picked.length) {
      return {
        found: false,
        question: q,
        answer: 'В проверенной базе нет материала по этому запросу. Я не буду отвечать по общим знаниям.',
        sources: [],
        medical: medical,
        medicalLine: medicalLine,
        charge: 0,
      };
    }

    return {
      found: true,
      question: q,
      answer: picked.map(function (m) { return m.title + '. ' + m.answer; }).join('\n\n'),
      sources: picked.map(function (m) { return { id: m.id, title: m.title }; }),
      medical: medical,
      medicalLine: medicalLine,
      charge: DEMO_TOKEN_COST,
    };
  }

  function askAI(state, question) {
    var result = answerQuestion(state, question);
    if (result.error) return result;
    var p = state.psychologist;
    if (result.found && p.profile.tokens < DEMO_TOKEN_COST) {
      return {
        error: 'Недостаточно токенов. В демо-режиме пополнение не подключено.',
        tokens: p.profile.tokens,
      };
    }

    if (result.found) {
      p.profile.tokens -= DEMO_TOKEN_COST;
    }
    result.id = uid('ai');
    result.createdAt = Date.now();
    result.tokensAfter = p.profile.tokens;
    p.aiHistory = p.aiHistory || [];
    p.aiHistory.unshift({
      id: result.id,
      question: result.question,
      answer: result.answer,
      sources: result.sources,
      medical: result.medical,
      medicalLine: result.medicalLine,
      charge: result.charge,
      found: result.found,
      createdAt: result.createdAt,
    });
    p.aiCurrent = result;
    return result;
  }

  function toggleFavorite(state, materialId) {
    var p = state.psychologist;
    var index = p.favorites.indexOf(materialId);
    if (index === -1) p.favorites.push(materialId);
    else p.favorites.splice(index, 1);
    return index === -1;
  }

  function addClient(state, alias) {
    var clean = String(alias == null ? '' : alias).trim();
    if (!clean) return { error: 'Укажите псевдоним клиента.' };
    if (clean.length > 40) return { error: 'Псевдоним слишком длинный — до 40 символов.' };
    if (state.psychologist.clients.some(function (c) {
      return normalize(c.alias) === normalize(clean);
    })) {
      return { error: 'Клиент с таким псевдонимом уже есть.' };
    }
    var client = {
      id: uid('client'),
      alias: clean,
      topic: 'Уточняется',
      createdAt: isoOffset(0),
    };
    state.psychologist.clients.push(client);
    return { client: client };
  }

  function deleteClient(state, clientId) {
    var before = state.psychologist.clients.length;
    state.psychologist.clients = state.psychologist.clients.filter(function (c) {
      return c.id !== clientId;
    });
    state.psychologist.sessions = state.psychologist.sessions.filter(function (s) {
      return s.clientId !== clientId;
    });
    if (state.selectedClientId === clientId) {
      state.selectedClientId = null;
    }
    return before !== state.psychologist.clients.length;
  }

  function addSession(state, data) {
    var client = state.psychologist.clients.find(function (c) {
      return c.id === data.clientId;
    });
    if (!client) return { error: 'Выберите клиента.' };
    if (!data.date) return { error: 'Укажите дату.' };
    if (!data.topic || !String(data.topic).trim()) return { error: 'Укажите тему сессии.' };
    var session = {
      id: uid('session'),
      clientId: client.id,
      date: data.date,
      time: data.time || '10:00',
      topic: String(data.topic).trim(),
      status: 'planned',
      notes: [],
    };
    state.psychologist.sessions.push(session);
    return { session: session };
  }

  function addNote(state, sessionId, text) {
    var clean = String(text == null ? '' : text).trim();
    if (!clean) return { error: 'Заметка пустая.' };
    var session = state.psychologist.sessions.find(function (s) {
      return s.id === sessionId;
    });
    if (!session) return { error: 'Сессия не найдена.' };
    var note = { id: uid('note'), text: clean, createdAt: isoOffset(0) };
    session.notes = session.notes || [];
    session.notes.push(note);
    return { note: note };
  }

  function startSession(state, sessionId) {
    var p = state.psychologist;
    if (p.activeSession) return { error: 'Сначала завершите текущую сессию.' };
    var session = p.sessions.find(function (s) { return s.id === sessionId; });
    if (!session) return { error: 'Сессия не найдена.' };
    if (session.status === 'completed') return { error: 'Сессия уже завершена.' };
    session.status = 'in_progress';
    p.activeSession = { sessionId: session.id, startedAt: Date.now() };
    return { session: session };
  }

  function finishSession(state, sessionId, noteText) {
    var p = state.psychologist;
    var session = p.sessions.find(function (s) { return s.id === sessionId; });
    if (!session) return { error: 'Сессия не найдена.' };
    if (noteText && String(noteText).trim()) {
      addNote(state, sessionId, noteText);
    }
    session.status = 'completed';
    p.activeSession = null;
    return { session: session };
  }

  function publishMaterial(state, materialId) {
    var material = state.materials.find(function (m) { return m.id === materialId; });
    if (!material) return { error: 'Материал не найден.' };
    if (material.status !== 'under_review') return { error: 'Материал уже не на модерации.' };
    material.status = 'published';
    material.returnReason = null;
    material.publishedAt = isoOffset(0);
    return { material: material };
  }

  function returnMaterial(state, materialId, reason) {
    var material = state.materials.find(function (m) { return m.id === materialId; });
    if (!material) return { error: 'Материал не найден.' };
    if (material.status !== 'under_review') return { error: 'Материал уже не на модерации.' };
    var clean = String(reason == null ? '' : reason).trim();
    if (!clean) return { error: 'Укажите причину возврата.' };
    material.status = 'returned';
    material.returnReason = clean;
    return { material: material };
  }

  function submitMaterial(state, materialId) {
    var material = state.materials.find(function (m) { return m.id === materialId; });
    if (!material) return { error: 'Материал не найден.' };
    if (material.status !== 'draft' && material.status !== 'returned') {
      return { error: 'Отправить на модерацию можно только черновик или возвращённый материал.' };
    }
    material.status = 'under_review';
    material.returnReason = null;
    return { material: material };
  }

  function uploadMaterial(state, data) {
    if (!data.title || !String(data.title).trim()) return { error: 'Укажите название материала.' };
    if (!data.topic) return { error: 'Выберите тему.' };
    if (!data.type) return { error: 'Выберите тип материала.' };
    if (!data.rights || !String(data.rights).trim()) return { error: 'Укажите источник прав.' };
    var title = String(data.title).trim();
    var topic = String(data.topic).trim();
    var extra = extractKeywords(data.keywords || '');
    var keywords = unique(extractKeywords(title + ' ' + topic).concat(extra)).slice(0, 16);
    var material = {
      id: uid('material'),
      title: title,
      topic: topic,
      type: data.type,
      author: 'Демо-эксперт',
      status: 'draft',
      rights: String(data.rights).trim(),
      answer: String(data.description || '').trim() || 'Материал добавлен в демо-базу.',
      keywords: keywords,
      createdAt: isoOffset(0),
      returnReason: null,
      publishedAt: null,
    };
    state.materials.push(material);
    return { material: material };
  }

  function requestPayout(state) {
    var payouts = state.expert.payouts;
    if (payouts.requestedAmount > 0) {
      return { error: 'Заявка на выплату уже отправлена.' };
    }
    if (payouts.available < MIN_PAYOUT) {
      return { error: 'Минимальная сумма выплаты — 5 000 ₽.' };
    }
    payouts.requestedAmount = payouts.available;
    payouts.available = 0;
    return { amount: payouts.requestedAmount };
  }

  function exportClientData(state, clientId) {
    var client = state.psychologist.clients.find(function (c) { return c.id === clientId; });
    if (!client) return null;
    return {
      exportedAt: new Date().toISOString(),
      note: 'Демо-экспорт. Данные вымышлены.',
      client: client,
      sessions: state.psychologist.sessions
        .filter(function (s) { return s.clientId === clientId; })
        .map(function (s) { return { date: s.date, time: s.time, topic: s.topic, status: s.status, notes: s.notes || [] }; }),
    };
  }

  function createInitialState() {
    var state = {
      version: 1,
      role: null,
      view: 'overview',
      selectedClientId: null,
      selectedSessionId: null,
      psychologist: {
        profile: { name: 'Демо-психолог', plan: 'Демо', tokens: 500, demoDaysLeft: 17 },
        clients: [
          { id: 'client-a', alias: 'Клиент А.', topic: 'Тревога и паника', createdAt: isoOffset(-40) },
          { id: 'client-b', alias: 'Клиент Б.', topic: 'Отношения и пары', createdAt: isoOffset(-26) },
          { id: 'client-v', alias: 'Клиент В.', topic: 'Горе и утрата', createdAt: isoOffset(-12) },
        ],
        sessions: [
          {
            id: 'session-1', clientId: 'client-a', date: isoOffset(-5), time: '10:00',
            topic: 'Тревога перед выступлением', status: 'completed',
            notes: [{ id: 'note-1', text: 'Клиент отмечает, что тревога сильнее перед публичными выступлениями. Дыхание и подготовка помогают.', createdAt: isoOffset(-5) }],
          },
          {
            id: 'session-2', clientId: 'client-b', date: isoOffset(-3), time: '15:00',
            topic: 'Границы в отношениях', status: 'completed',
            notes: [{ id: 'note-2', text: 'Обсуждали конкретную ситуацию и формулировку просьбы вместо обвинения.', createdAt: isoOffset(-3) }],
          },
          {
            id: 'session-3', clientId: 'client-v', date: isoOffset(-1), time: '11:00',
            topic: 'Как пережить утрату', status: 'completed',
            notes: [],
          },
          {
            id: 'session-4', clientId: 'client-a', date: isoOffset(1), time: '18:00',
            topic: 'Продолжение работы с тревогой', status: 'planned', notes: [],
          },
        ],
        aiHistory: [],
        aiCurrent: null,
        favorites: [],
        activeSession: null,
        tariffs: TARIFFS,
      },
      expert: {
        profile: { name: 'Демо-эксперт' },
        payouts: { total: 18400, paid: 10000, available: 8400, requestedAmount: 0 },
        payoutHistory: [
          { id: 'payout-1', date: isoOffset(-62), amount: 4000, status: 'выплачено' },
          { id: 'payout-2', date: isoOffset(-31), amount: 6000, status: 'выплачено' },
        ],
      },
      materials: [
        {
          id: 'm1', title: 'Работа с утратой: задачи и этапы', topic: 'Горе и утрата', type: 'Видео',
          author: 'Демо-эксперт', status: 'published', rights: 'Права подтверждены (демо)', createdAt: isoOffset(-45),
          answer: 'В работе с утратой помогают задачи: признать реальность потери, пережить боль, приспособиться к жизни без близкого и продолжить движение. Не торопите клиента и не обесценивайте его чувства.',
          keywords: ['утрат', 'потер', 'горе', 'горю', 'смерт', 'утрата'],
        },
        {
          id: 'm2', title: 'Стадии горевания', topic: 'Горе и утрата', type: 'Видео',
          author: 'Демо-эксперт', status: 'published', rights: 'Права подтверждены (демо)', createdAt: isoOffset(-41),
          answer: 'Горевание — не линейная лестница, а колебание между «жить дальше» и «помнить». Клиент может возвращаться к прошлым стадиям — это нормально.',
          keywords: ['горев', 'стади', 'утрат', 'горе', 'потер'],
        },
        {
          id: 'm3', title: 'Тревога: телесные техники', topic: 'Тревога и паника', type: 'Текст',
          author: 'Эксперт Б.', status: 'published', rights: 'Права подтверждены (демо)', createdAt: isoOffset(-33),
          answer: 'При тревоге сначала помогают телесные техники: замедлить дыхание, заземлиться, назвать ощущения. Только после этого переходите к разбору мыслей.',
          keywords: ['трево', 'паник', 'страх', 'телесн', 'дыхан', 'заземл'],
        },
        {
          id: 'm4', title: 'Границы в отношениях', topic: 'Отношения и пары', type: 'Аудио',
          author: 'Демо-эксперт', status: 'published', rights: 'Права подтверждены (демо)', createdAt: isoOffset(-28),
          answer: 'Границы — это не запрет, а договорённость о том, что допустимо. Начинайте с конкретной ситуации и формулируйте просьбу вместо обвинения.',
          keywords: ['границ', 'отношен', 'пар', 'договор', 'просьб'],
        },
        {
          id: 'm9', title: 'Подавленное состояние: первые шаги', topic: 'Процесс терапии', type: 'Текст',
          author: 'Эксперт Б.', status: 'published', rights: 'Права подтверждены (демо)', createdAt: isoOffset(-20),
          answer: 'При подавленном состоянии важно не давить на клиента и не ставить диагноз: обсудите сон, поддержку и маленькие шаги. Медицинскую часть вопроса оставьте врачу.',
          keywords: ['депресс', 'подавлен', 'состояни', 'настроени', 'сон', 'апати'],
        },
        {
          id: 'm5', title: 'Сон и тревога', topic: 'Тревога и паника', type: 'Текст',
          author: 'Демо-эксперт', status: 'under_review', rights: 'Права подтверждены (демо)', createdAt: isoOffset(-4),
          answer: 'Если тревога мешает спать, сначала обсудите режим и вечерние привычки; при стойких проблемах со сном направьте к врачу.',
          keywords: ['сон', 'бессон', 'спать', 'засып', 'трево'],
        },
        {
          id: 'm7', title: 'Работа с конфликтом', topic: 'Отношения и пары', type: 'Текст',
          author: 'Демо-эксперт', status: 'returned', rights: '', createdAt: isoOffset(-7),
          answer: 'В конфликте полезно разделять позиции и интересы сторон.',
          keywords: ['конфликт', 'ссор', 'отношен', 'спор'],
          returnReason: 'Не указан источник прав.',
        },
        {
          id: 'm8', title: 'Дыхание и тревога', topic: 'Тревога и паника', type: 'Аудио',
          author: 'Демо-эксперт', status: 'draft', rights: 'Права подтверждены (демо)', createdAt: isoOffset(-2),
          answer: 'Дыхание с удлинённым выдохом помогает снизить возбуждение.',
          keywords: ['дыхан', 'трево', 'выдох', 'техник'],
        },
        {
          id: 'm6', title: 'Панические атаки: что важно знать', topic: 'Тревога и паника', type: 'Видео',
          author: 'Эксперт Б.', status: 'under_review', rights: 'Права подтверждены (демо)', createdAt: isoOffset(-1),
          answer: 'При панической атаке важно объяснить, что это не опасно для жизни, и не подкреплять избегание.',
          keywords: ['паник', 'атак', 'трево', 'страх'],
        },
      ],
    };

    // One pre-filled demo answer so the AI page is not empty on first open.
    askAI(state, 'Как помочь клиенту пережить утрату?');
    return state;
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    DEMO_TOKEN_COST: DEMO_TOKEN_COST,
    MIN_PAYOUT: MIN_PAYOUT,
    FIXED_MEDICAL_LINE: FIXED_MEDICAL_LINE,
    TARIFFS: TARIFFS,
    TOPICS: TOPICS,
    createInitialState: createInitialState,
    answerQuestion: answerQuestion,
    askAI: askAI,
    toggleFavorite: toggleFavorite,
    addClient: addClient,
    deleteClient: deleteClient,
    addSession: addSession,
    addNote: addNote,
    startSession: startSession,
    finishSession: finishSession,
    publishMaterial: publishMaterial,
    returnMaterial: returnMaterial,
    submitMaterial: submitMaterial,
    uploadMaterial: uploadMaterial,
    requestPayout: requestPayout,
    exportClientData: exportClientData,
    extractKeywords: extractKeywords,
    normalize: normalize,
    isMedicalQuestion: isMedicalQuestion,
    isoOffset: isoOffset,
  };

  root.PraxisLogic = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
