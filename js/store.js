// js/store.js
// Multi-certification persistent state store with localStorage + JSON Backup/Import

(function (global) {
  'use strict';

  const STORAGE_KEY = 'certprep_studio_state_v1';
  const listeners = new Set();
  let state = null;

  const SET_TOKEN_RE = /^(\[[^\]]+\]\s*)?((?:Real\s+Exam\s+\d+|Exam\s+\d+(?:\s*~\s*\d+)?|Additional\s+\d+(?:\s*:\s*[^()+\n]+?)?))\s*\(\s*(\d+)\s*(?:문항)?\s*\)(?:\s*:\s*((?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\s+\d{4}\s+[A-Za-z]+))?/i;

  function parseBundledSetTexts(rawText) {
    const text = (rawText || '').trim();
    if (!text || (!text.includes('+') && !text.includes('~'))) return null;

    let pos = 0;
    let currentPrefix = '';
    const tokens = [];

    const first = text.match(SET_TOKEN_RE);
    if (!first) return null;
    if (first[1]) currentPrefix = first[1].trim();
    tokens.push({
      prefix: currentPrefix,
      name: first[2].trim(),
      count: Number(first[3]),
      afterLabel: (first[4] || '').trim()
    });
    pos += first[0].length;

    while (pos < text.length) {
      const rest = text.slice(pos);
      const sep = rest.match(/^\s*\+\s*/);
      if (!sep) break;
      const afterSep = rest.slice(sep[0].length);
      const next = afterSep.match(SET_TOKEN_RE);
      if (!next) break;
      if (next[1]) currentPrefix = next[1].trim();
      tokens.push({
        prefix: currentPrefix,
        name: next[2].trim(),
        count: Number(next[3]),
        afterLabel: (next[4] || '').trim()
      });
      pos += sep[0].length + next[0].length;
    }

    // Propagate trailing shared ": DEC 2026 Australia" label to adjacent Additional sets without a label
    for (let i = tokens.length - 1; i >= 0; i--) {
      if (tokens[i].afterLabel) {
        const shared = tokens[i].afterLabel;
        if (!tokens[i].name.includes(':')) {
          tokens[i].name = `${tokens[i].name}: ${shared}`;
        }
        for (let j = i - 1; j >= 0; j--) {
          if (/^Additional\s+\d+$/i.test(tokens[j].name)) {
            tokens[j].name = `${tokens[j].name}: ${shared}`;
          } else {
            break;
          }
        }
      }
    }

    const expanded = [];
    tokens.forEach((tok) => {
      const rangeMatch = tok.name.match(/^Exam\s+(\d+)\s*~\s*(\d+)$/i);
      if (rangeMatch) {
        const startNum = Number(rangeMatch[1]);
        const endNum = Number(rangeMatch[2]);
        const nSets = endNum - startNum + 1;
        if (nSets > 1 && nSets <= 20) {
          const perQ = tok.count > 0 ? Math.round(tok.count / nSets) : 29;
          for (let n = startNum; n <= endNum; n++) {
            expanded.push({ prefix: tok.prefix, name: `Exam ${n}`, count: perQ });
          }
          return;
        }
      }
      expanded.push({ prefix: tok.prefix, name: tok.name, count: tok.count });
    });

    if (expanded.length <= 1) return null;

    const fullSuffix = text.slice(pos).trim();
    let baseSuffix = fullSuffix
      .replace(/\s*\(★[^)]+\)\s*$/, '')
      .replace(/\s*\+\s*.*$/, '')
      .trim();
    if (!baseSuffix) baseSuffix = fullSuffix;

    return {
      items: expanded.map((item, idx) => {
        const useSuffix = idx === expanded.length - 1 ? fullSuffix : baseSuffix;
        const head = item.prefix ? `${item.prefix} ${item.name}` : item.name;
        const countPart = item.count > 0 ? ` (${item.count}문항)` : '';
        return {
          prefix: item.prefix,
          name: item.name,
          text: `${head}${countPart}${useSuffix ? ' ' + useSuffix : ''}`
        };
      }),
      fullSuffix
    };
  }

  function splitBundledScheduleTasks(schedule) {
    if (!Array.isArray(schedule)) return false;
    let changed = false;

    schedule.forEach((day) => {
      if (!day || !Array.isArray(day.tasks) || day.tasks.length === 0) return;
      const usedIds = new Set(day.tasks.map((t) => t.id));
      const createdIds = new Set();
      const redundantStubTexts = new Set();
      const nextTasks = [];
      let dayChanged = false;

      day.tasks.forEach((task) => {
        const parsed = parseBundledSetTexts(task && task.text);
        if (!parsed) {
          nextTasks.push(task);
          return;
        }
        dayChanged = true;
        const doneState = Boolean(task.done);
        parsed.items.forEach((item, idx) => {
          let newId = task.id || global.CertUtils.generateId('t');
          if (idx > 0) {
            let suffixIdx = idx + 1;
            newId = `${task.id || 't'}-s${suffixIdx}`;
            while (usedIds.has(newId)) {
              suffixIdx++;
              newId = `${task.id || 't'}-s${suffixIdx}`;
            }
          }
          usedIds.add(newId);
          createdIds.add(newId);
          nextTasks.push({
            id: newId,
            text: item.text,
            done: doneState
          });

          const head = item.prefix ? `${item.prefix} ${item.name}` : item.name;
          redundantStubTexts.add(head.toLowerCase());
        });
        if (parsed.fullSuffix.includes('분석기 반영')) {
          redundantStubTexts.add('분석기 반영');
        }
      });

      if (dayChanged) {
        day.tasks = nextTasks.filter((t) => {
          if (t.done || createdIds.has(t.id)) return true;
          const lower = (t.text || '').trim().toLowerCase();
          if (lower === '분석기 반영' && redundantStubTexts.has('분석기 반영')) return false;
          for (const stubHead of redundantStubTexts) {
            if (stubHead === '분석기 반영') continue;
            if (lower.startsWith(stubHead + ' (') && !lower.includes('문항)')) {
              return false;
            }
          }
          return true;
        });
        changed = true;
      }
    });

    return changed;
  }

  function migrateCadPlanIfNeeded(data) {
    if (!data || !Array.isArray(data.exams)) return false;
    const cad = data.exams.find((e) => e.id === 'exam-servicenow-cad');
    if (!cad) return false;
    const freshCad = global.CertSeed.createCadSeedExam();
    let changed = false;
    if (!Array.isArray(cad.udemyCourses) || cad.udemyCourses.length === 0) {
      cad.udemyCourses = freshCad.udemyCourses;
      changed = true;
    }
    if ((cad.cadPlanVersion || 1) < 5) {
      cad.cadPlanVersion = 5;
      cad.startDate = freshCad.startDate;
      cad.description = freshCad.description;
      cad.udemyCourses = freshCad.udemyCourses;
      if (!cad.practiceTests || cad.practiceTests.length < 11) {
        cad.practiceTests = freshCad.practiceTests;
      }
      cad.weekTitles = freshCad.weekTitles;
      cad.schedule = freshCad.schedule;
      changed = true;
    }
    if ((cad.cadPlanVersion || 1) < 6) {
      // Preserve ALL user schedule edits, done states, practiceTests, and wrongNotes!
      // Only split '+' / '~' bundled problem-solving tasks into individual checkboxes.
      if (splitBundledScheduleTasks(cad.schedule)) {
        changed = true;
      }
      cad.cadPlanVersion = 6;
      changed = true;
    }
    if ((cad.cadPlanVersion || 1) < 8) {
      // Non-destructive v8 reschedule:
      // - Exam moved to 2026-12-23 10:00 KST
      // - Preserve 12/03~12/15, ALL done: true tasks, memo, practiceTests, wrongNotes, roundCount, themeId
      // - Mark 2026-12-16 as rest/carry-over if no done tasks, and distribute 12/17~12/22 recovery schedule
      const existingSchedule = Array.isArray(cad.schedule) ? cad.schedule : [];
      const preservedPast = existingSchedule.filter((d) => d && d.date && d.date < '2026-12-16');

      const ex16 = existingSchedule.find((d) => d && d.date === '2026-12-16');
      const done16 = ex16 && Array.isArray(ex16.tasks) ? ex16.tasks.filter((t) => t && t.done) : [];
      const undone16 = ex16 && Array.isArray(ex16.tasks) ? ex16.tasks.filter((t) => t && !t.done) : [];

      const day16 =
        done16.length > 0
          ? {
              ...ex16,
              tasks: done16
            }
          : {
              id: (ex16 && ex16.id) || 'day-2026-12-16',
              date: '2026-12-16',
              week: 3,
              hoursLabel: '휴식',
              isOffDay: true,
              isExamDay: false,
              offReason: '휴식 · 컨디션 난조로 12/17~12/22 이월',
              memo: (ex16 && ex16.memo) || '',
              tasks: []
            };

      const existingFutureByDate = new Map();
      const globalDoneTexts = new Set(done16.map((t) => (t.text || '').trim()).filter(Boolean));
      existingSchedule.forEach((d) => {
        if (d && d.date && d.date >= '2026-12-17') {
          existingFutureByDate.set(d.date, d);
          if (Array.isArray(d.tasks)) {
            d.tasks.forEach((t) => {
              if (t && t.done && t.text) globalDoneTexts.add(t.text.trim());
            });
          }
        }
      });

      const is633Plan =
        (Array.isArray(cad.practiceTests) && cad.practiceTests.length >= 12) ||
        Boolean(cad.description && (cad.description.includes('631문항') || cad.description.includes('633문항'))) ||
        existingSchedule.some(
          (d) =>
            d &&
            Array.isArray(d.tasks) &&
            d.tasks.some((t) => t && t.text && t.text.includes('Additional 3'))
        );

      let targetFutureTemplates;
      if (is633Plan) {
        const flashReview16 = undone16.find((t) => t && t.text && t.text.includes('오답노트·플래시카드'));
        const flashReviewText = flashReview16
          ? flashReview16.text
          : '2회독 전 오답노트·플래시카드 1회전 집중 암기 (다회 오답 최우선 → 미암기 전체)';

        targetFutureTemplates = [
          {
            id: 'day-2026-12-17',
            date: '2026-12-17',
            week: 3,
            hoursLabel: '1.5~2h',
            isOffDay: false,
            isExamDay: false,
            offReason: '',
            memo: '',
            tasks: [
              { id: 't-1217-1', text: flashReviewText, done: false },
              { id: 't-1217-2', text: '[강의A] Exam 1 (29문항) 2회독 속도전', done: false },
              { id: 't-1217-3', text: '[강의A] Exam 2 (29문항) 2회독 속도전', done: false }
            ]
          },
          {
            id: 'day-2026-12-18',
            date: '2026-12-18',
            week: 3,
            hoursLabel: '2h',
            isOffDay: false,
            isExamDay: false,
            offReason: '',
            memo: '',
            tasks: [
              { id: 't-1218-1', text: '[강의A] Exam 3 (29문항) 2회독 속도전', done: false },
              { id: 't-1218-2', text: '[강의A] Exam 4 (29문항) 2회독 속도전', done: false },
              { id: 't-1218-3', text: '[강의A] Exam 5 (80문항) 2회독 속도전 + 2중 오답 확인', done: false }
            ]
          },
          {
            id: 'day-2026-12-19',
            date: '2026-12-19',
            week: 3,
            hoursLabel: '2.5~3h',
            isOffDay: false,
            isExamDay: false,
            offReason: '',
            memo: '',
            tasks: [
              { id: 't-1219-1', text: '[강의A] Exam 6 (124문항) 2회독 속도전 + 취약 영역 2중 오답 복습 (★강의A 2회독 완주!)', done: false },
              { id: 't-1219-2', text: '[강의B] Additional 3: DEC 2026 Australia (13문항) 2회독 속도전 + 2중 오답 복습', done: false }
            ]
          },
          {
            id: 'day-2026-12-20',
            date: '2026-12-20',
            week: 3,
            hoursLabel: '2.5~3h',
            isOffDay: false,
            isExamDay: false,
            offReason: '',
            memo: '',
            tasks: [
              { id: 't-1220-1', text: '[강의B] Real Exam 1 (60문항) 2회독 속도전', done: false },
              { id: 't-1220-2', text: '[강의B] Real Exam 2 (60문항) 2회독 속도전', done: false },
              { id: 't-1220-3', text: '[강의B] Additional 1: OCT 2026 Zurich (60문항) 2회독', done: false }
            ]
          },
          {
            id: 'day-2026-12-21',
            date: '2026-12-21',
            week: 4,
            hoursLabel: '2~2.5h',
            isOffDay: false,
            isExamDay: false,
            offReason: '',
            memo: '',
            tasks: [
              { id: 't-1221-1', text: '오전 10:00 맞춰 최종 모의고사 리허설 ([강의B] Real Exam 3 60문항 90분 엄수)', done: false },
              { id: 't-1221-2', text: '[강의B] Additional 2: DEC 2026 Australia (60문항) 2회독 (★전체 633문항 2회독 완주!)', done: false },
              { id: 't-1221-3', text: '전 세트 정답률 90% 이상 도달 확인 & 2중·3중 다회 오답 정리', done: false }
            ]
          },
          {
            id: 'day-2026-12-22',
            date: '2026-12-22',
            week: 4,
            hoursLabel: '1.5~2h',
            isOffDay: false,
            isExamDay: false,
            offReason: '',
            memo: '',
            tasks: [
              { id: 't-1222-1', text: '새 문제 금지 — 최우선 2중·3중 다회 오답 전체 3회독 소거 & 객관식 플래시카드 2회 스캔 + NotebookLM 팟캐스트', done: false },
              { id: 't-1222-2', text: '시험 환경·신분증 점검 & 충분한 수면', done: false }
            ]
          },
          {
            id: 'day-2026-12-23',
            date: '2026-12-23',
            week: 4,
            hoursLabel: 'D-Day',
            isOffDay: false,
            isExamDay: true,
            offReason: '',
            memo: '',
            tasks: [
              { id: 't-1223-1', text: '08:30~09:10 객관식 플래시카드 가벼운 워밍업', done: false },
              { id: 't-1223-2', text: '10:00~11:30 ServiceNow CAD 시험 응시', done: false }
            ]
          }
        ];
      } else {
        targetFutureTemplates = (freshCad.schedule || []).filter((sd) => sd.date >= '2026-12-17');
      }

      const nextFuture = [];
      targetFutureTemplates.forEach((sd) => {
        const ex = existingFutureByDate.get(sd.date);
        const doneTasks = ex && Array.isArray(ex.tasks) ? ex.tasks.filter((t) => t && t.done) : [];
        const hasMemo = Boolean(ex && ex.memo && ex.memo.trim());
        const mergedTasks = [...doneTasks];
        const daySeen = new Set(doneTasks.map((t) => (t.text || '').trim()));
        (sd.tasks || []).forEach((st) => {
          const txt = (st.text || '').trim();
          if (!daySeen.has(txt) && !globalDoneTexts.has(txt)) {
            mergedTasks.push({ ...st, done: false });
          }
        });
        nextFuture.push({
          ...sd,
          memo: hasMemo ? ex.memo : '',
          tasks: mergedTasks
        });
        existingFutureByDate.delete(sd.date);
      });

      // Preserve any custom user-added dates beyond 2026-12-23
      existingFutureByDate.forEach((ex, dateStr) => {
        if (dateStr > '2026-12-23') {
          nextFuture.push(ex);
        }
      });

      cad.schedule = [...preservedPast, day16, ...nextFuture].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      cad.targetDateTime = freshCad.targetDateTime;
      cad.endDate = freshCad.endDate;
      if (is633Plan) {
        cad.description = '12/17 재조정(12/23 시험 · 12/16 휴식 이월) · 유데미 12세트(633문항) 2회독 + 다회 오답 집중 3회독';
      } else {
        cad.description = freshCad.description;
      }
      cad.weekTitles = {
        ...(cad.weekTitles || {}),
        3: freshCad.weekTitles[3],
        4: freshCad.weekTitles[4]
      };
      cad.cadPlanVersion = 8;
      changed = true;
    }
    return changed;
  }

  function normalizeAdditional3Count(data) {
    if (!data || !Array.isArray(data.exams)) return false;
    const cad = data.exams.find((e) => e.id === 'exam-servicenow-cad');
    if (!cad) return false;
    let fixed = false;

    if (Array.isArray(cad.practiceTests)) {
      cad.practiceTests.forEach((pt) => {
        if (pt && (pt.id === 'pt-b6' || (pt.name && pt.name.includes('Additional 3'))) && pt.totalQuestions === 11) {
          pt.totalQuestions = 13;
          fixed = true;
        }
      });
    }
    if (Array.isArray(cad.udemyCourses)) {
      cad.udemyCourses.forEach((uc) => {
        if (uc && typeof uc.title === 'string' && uc.title.includes('311문항')) {
          uc.title = uc.title.replace(/311문항/g, '313문항');
          fixed = true;
        }
      });
    }
    if (typeof cad.description === 'string' && cad.description.includes('631문항')) {
      cad.description = cad.description.replace(/631문항/g, '633문항');
      fixed = true;
    }
    if (Array.isArray(cad.schedule)) {
      cad.schedule.forEach((d) => {
        if (!d || !Array.isArray(d.tasks)) return;
        d.tasks.forEach((t) => {
          if (!t || typeof t.text !== 'string') return;
          let nextText = t.text;
          if (nextText.includes('Additional 3') && nextText.includes('11문항')) {
            nextText = nextText.replace(/11문항/g, '13문항');
          }
          if (nextText.includes('631문항')) {
            nextText = nextText.replace(/631문항/g, '633문항');
          }
          if (nextText !== t.text) {
            t.text = nextText;
            fixed = true;
          }
        });
      });
    }
    return fixed;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.exams) && parsed.exams.length > 0) {
          if (!parsed.exams.some((e) => e.id === parsed.activeExamId)) {
            parsed.activeExamId = parsed.exams[0].id;
          }
          // Migrate ServiceNow CAD plan while preserving ALL user progress, wrongNotes & practiceTests!
          const didMigrate = migrateCadPlanIfNeeded(parsed);
          const didNormalize = normalizeAdditional3Count(parsed);
          if (didMigrate) {
            parsed.updatedAt = new Date().toISOString();
          }
          if (didMigrate || didNormalize) {
            saveState(parsed);
          }
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to load state from localStorage, using seed data:', e);
    }
    const seed = global.CertSeed.createInitialAppData();
    seed.updatedAt = '2026-11-30T00:00:00.000Z';
    saveState(seed);
    return seed;
  }

  function saveState(nextState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }
  }

  function notify(fromRemote) {
    if (!fromRemote) {
      state.updatedAt = new Date().toISOString();
    }
    saveState(state);
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch (e) {
        console.error('Store listener error:', e);
      }
    });
    if (!fromRemote && global.CertCloudSync) {
      global.CertCloudSync.scheduleAutoPush();
    }
  }

  function applyRemoteState(remoteState) {
    if (!remoteState || !Array.isArray(remoteState.exams) || remoteState.exams.length === 0) return;
    const prevTheme = state ? state.themeMode : 'light';
    state = {
      schemaVersion: 1,
      themeMode: remoteState.themeMode || prevTheme || 'light',
      activeExamId: remoteState.exams.some((e) => e.id === remoteState.activeExamId)
        ? remoteState.activeExamId
        : remoteState.exams[0].id,
      updatedAt: remoteState.updatedAt || new Date().toISOString(),
      exams: remoteState.exams
    };
    const didMigrate = migrateCadPlanIfNeeded(state);
    normalizeAdditional3Count(state);
    if (didMigrate) {
      state.updatedAt = new Date().toISOString();
    }
    notify(true);
    if (global.CertTimer) {
      global.CertTimer.syncFromExam(getActiveExam(), false);
    }
    if (didMigrate && global.CertCloudSync) {
      setTimeout(() => {
        if (global.CertCloudSync) {
          global.CertCloudSync.scheduleAutoPush();
        }
      }, 50);
    }
  }

  function init() {
    state = loadState();
    return state;
  }

  function getState() {
    if (!state) init();
    return state;
  }

  function getActiveExam() {
    const s = getState();
    return s.exams.find((e) => e.id === s.activeExamId) || s.exams[0];
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  // Theme Mode
  function toggleThemeMode() {
    const s = getState();
    s.themeMode = s.themeMode === 'dark' ? 'light' : 'dark';
    notify();
  }

  // Exam Management
  function setActiveExam(examId) {
    const s = getState();
    if (s.exams.some((e) => e.id === examId)) {
      s.activeExamId = examId;
      notify();
    }
  }

  function addExam(examData) {
    const s = getState();
    s.exams.push(examData);
    s.activeExamId = examData.id;
    notify();
  }

  function updateExam(examId, updater) {
    const s = getState();
    const idx = s.exams.findIndex((e) => e.id === examId);
    if (idx === -1) return;
    if (typeof updater === 'function') {
      updater(s.exams[idx]);
    } else {
      s.exams[idx] = { ...s.exams[idx], ...updater };
    }
    notify();
  }

  function deleteExam(examId) {
    const s = getState();
    if (s.exams.length <= 1) return false;
    s.exams = s.exams.filter((e) => e.id !== examId);
    if (s.activeExamId === examId) {
      s.activeExamId = s.exams[0].id;
    }
    notify();
    return true;
  }

  function updateActiveExam(updater) {
    const exam = getActiveExam();
    if (!exam) return;
    updater(exam);
    notify();
  }

  // Schedule Actions
  function toggleTask(dayId, taskId) {
    updateActiveExam((exam) => {
      const day = exam.schedule.find((d) => d.id === dayId);
      if (!day) return;
      const task = day.tasks.find((t) => t.id === taskId);
      if (task) task.done = !task.done;
    });
  }

  function toggleAllDayTasks(dayId) {
    updateActiveExam((exam) => {
      const day = exam.schedule.find((d) => d.id === dayId);
      if (!day || !day.tasks.length) return;
      const allDone = day.tasks.every((t) => t.done);
      day.tasks.forEach((t) => {
        t.done = !allDone;
      });
    });
  }

  function addTaskToDay(dayId, text) {
    const trimmed = (text || '').trim();
    if (!trimmed) return;
    updateActiveExam((exam) => {
      const day = exam.schedule.find((d) => d.id === dayId);
      if (!day) return;
      day.tasks.push({ id: global.CertUtils.generateId('t'), text: trimmed, done: false });
    });
  }

  function deleteTaskFromDay(dayId, taskId) {
    updateActiveExam((exam) => {
      const day = exam.schedule.find((d) => d.id === dayId);
      if (!day) return;
      day.tasks = day.tasks.filter((t) => t.id !== taskId);
    });
  }

  function updateDayMemo(dayId, memo) {
    updateActiveExam((exam) => {
      const day = exam.schedule.find((d) => d.id === dayId);
      if (day) day.memo = memo;
    });
  }

  function upsertScheduleDay(dayPayload) {
    updateActiveExam((exam) => {
      const idx = exam.schedule.findIndex((d) => d.id === dayPayload.id);
      if (idx >= 0) {
        exam.schedule[idx] = { ...exam.schedule[idx], ...dayPayload };
      } else {
        exam.schedule.push(dayPayload);
      }
      exam.schedule.sort((a, b) => a.date.localeCompare(b.date));
      if (!exam.weekTitles) exam.weekTitles = {};
      if (!exam.weekTitles[dayPayload.week]) {
        exam.weekTitles[dayPayload.week] = `${dayPayload.week}주차 학습 플랜`;
      }
    });
  }

  function deleteScheduleDay(dayId) {
    updateActiveExam((exam) => {
      exam.schedule = exam.schedule.filter((d) => d.id !== dayId);
    });
  }

  // Practice Tests (Dumps) Actions
  function updatePracticeScore(testId, roundIdx, scoreValue) {
    updateActiveExam((exam) => {
      const test = exam.practiceTests.find((t) => t.id === testId);
      if (!test) return;
      while (test.rounds.length <= roundIdx) test.rounds.push(null);
      if (scoreValue === '' || scoreValue === null || isNaN(Number(scoreValue))) {
        test.rounds[roundIdx] = null;
      } else {
        const clamped = Math.max(0, Math.min(test.totalQuestions || exam.mockQuestionCount || 60, Math.round(Number(scoreValue))));
        test.rounds[roundIdx] = clamped;
      }
    });
  }

  function updatePracticeNote(testId, note) {
    updateActiveExam((exam) => {
      const test = exam.practiceTests.find((t) => t.id === testId);
      if (test) test.note = note;
    });
  }

  function addPracticeTest(name, totalQuestions) {
    updateActiveExam((exam) => {
      const nextNum = exam.practiceTests.length + 1;
      const rounds = Array.from({ length: exam.roundCount || 3 }, () => null);
      exam.practiceTests.push({
        id: global.CertUtils.generateId('pt'),
        name: (name || '').trim() || `실전 테스트 ${nextNum}회차`,
        totalQuestions: Number(totalQuestions) || exam.mockQuestionCount || 60,
        rounds,
        note: ''
      });
    });
  }

  function deletePracticeTest(testId) {
    updateActiveExam((exam) => {
      exam.practiceTests = exam.practiceTests.filter((t) => t.id !== testId);
    });
  }

  function addPracticeRound() {
    updateActiveExam((exam) => {
      exam.roundCount = (exam.roundCount || 3) + 1;
      exam.practiceTests.forEach((t) => {
        while (t.rounds.length < exam.roundCount) t.rounds.push(null);
      });
    });
  }

  function markRelapsed(note, nowIso) {
    note.relapsedAfterMastery = true;
    note.relapseCount = (Number(note.relapseCount) || 0) + 1;
    note.lastRelapsedAt = nowIso || new Date().toISOString();
  }

  function applyRelapsedFlag(note, flag) {
    if (flag) {
      note.relapsedAfterMastery = true;
      note.relapseCount = Math.max(1, Number(note.relapseCount) || 0);
      note.lastRelapsedAt = note.lastRelapsedAt || new Date().toISOString();
    } else {
      note.relapsedAfterMastery = false;
    }
  }

  // Wrong Notes & Flashcards Actions
  function upsertWrongNote(noteData) {
    updateActiveExam((exam) => {
      const idx = exam.wrongNotes.findIndex((n) => n.id === noteData.id);
      if (idx >= 0) {
        exam.wrongNotes[idx] = { ...exam.wrongNotes[idx], ...noteData };
      } else {
        const relapsed = Boolean(noteData.relapsedAfterMastery);
        exam.wrongNotes.unshift({
          id: global.CertUtils.generateId('wn'),
          domainId: noteData.domainId || (exam.domains[0] ? exam.domains[0].id : ''),
          question: noteData.question || '',
          correctAnswer: noteData.correctAnswer || '',
          myWrongAnswer: noteData.myWrongAnswer || '',
          keyPoint: noteData.keyPoint || '',
          options: Array.isArray(noteData.options) ? noteData.options : [],
          wrongCount: Math.max(1, Number(noteData.wrongCount) || 1),
          mastery: noteData.mastery || 'review',
          relapsedAfterMastery: relapsed,
          relapseCount: Math.max(relapsed ? 1 : 0, Number(noteData.relapseCount) || 0),
          ...(noteData.lastRelapsedAt || relapsed
            ? { lastRelapsedAt: noteData.lastRelapsedAt || new Date().toISOString() }
            : {}),
          source: noteData.source || '',
          createdAt: new Date().toISOString()
        });
      }
    });
  }

  function applyUdemyImport(payload) {
    const result = { added: 0, incremented: 0, promotedDouble: 0, relapsedCount: 0, dumpRecorded: false };
    const nowIso = new Date().toISOString();
    updateActiveExam((exam) => {
      // 1. Record score into Dump Tracker if enabled
      if (payload.recordDump && payload.totalQuestions > 0) {
        const roundIdx = Math.max(0, Number(payload.roundIdx) || 0);
        if (roundIdx + 1 > (exam.roundCount || 3)) {
          exam.roundCount = roundIdx + 1;
          exam.practiceTests.forEach((t) => {
            while (t.rounds.length < exam.roundCount) t.rounds.push(null);
          });
        }
        let targetTest = null;
        if (payload.testId === '__new__') {
          const nextNum = exam.practiceTests.length + 1;
          const rounds = Array.from({ length: exam.roundCount || 3 }, () => null);
          targetTest = {
            id: global.CertUtils.generateId('pt'),
            name: payload.sourceTag || `실전 테스트 ${nextNum}회차`,
            totalQuestions: payload.totalQuestions,
            rounds,
            note: ''
          };
          exam.practiceTests.push(targetTest);
        } else {
          targetTest = exam.practiceTests.find((t) => t.id === payload.testId);
        }
        if (targetTest) {
          // Never overwrite an existing test's configured totalQuestions (e.g. 29, 60, 80, 124) when pasting partial snippets
          while (targetTest.rounds.length <= roundIdx) targetTest.rounds.push(null);
          targetTest.rounds[roundIdx] = Math.min(targetTest.totalQuestions, payload.correctCount);
          if (payload.weakSummary) {
            targetTest.note = payload.weakSummary;
          }
          result.dumpRecorded = true;
        }
      }

      // 2. Import / Merge selected wrong notes
      (payload.items || []).forEach((item) => {
        if (!item.includeInImport) return;
        if (item.mergeWithExisting && item.matchedNoteId) {
          const existing = exam.wrongNotes.find((n) => n.id === item.matchedNoteId);
          if (existing) {
            const prev = existing.wrongCount || 1;
            const wasMastered = existing.mastery === 'mastered';
            existing.wrongCount = prev + 1;
            existing.mastery = 'review';
            if (wasMastered) {
              markRelapsed(existing, nowIso);
              result.relapsedCount++;
            }
            if (item.formattedWrong && !existing.myWrongAnswer) {
              existing.myWrongAnswer = item.formattedWrong;
            }
            if ((!Array.isArray(existing.options) || existing.options.length === 0) && Array.isArray(item.options) && item.options.length > 0) {
              existing.options = item.options.map((o) => ({ ...o }));
            }
            if (payload.sourceTag && !(existing.source || '').includes(payload.sourceTag)) {
              existing.source = existing.source ? `${existing.source}, ${payload.sourceTag}` : payload.sourceTag;
            }
            result.incremented++;
            if (prev === 1 && existing.wrongCount >= 2) result.promotedDouble++;
            return;
          }
        }

        exam.wrongNotes.unshift({
          id: global.CertUtils.generateId('wn'),
          domainId: item.domainId || (exam.domains[0] ? exam.domains[0].id : ''),
          question: item.question,
          correctAnswer: item.formattedCorrect,
          myWrongAnswer: item.formattedWrong || '',
          keyPoint: item.keyPoint || '',
          options: Array.isArray(item.options) ? item.options.map((o) => ({ ...o })) : [],
          wrongCount: 1,
          mastery: 'review',
          relapsedAfterMastery: false,
          relapseCount: 0,
          source: payload.sourceTag || 'Udemy',
          createdAt: nowIso
        });
        result.added++;
      });
    });
    return result;
  }

  function deleteWrongNote(noteId) {
    updateActiveExam((exam) => {
      exam.wrongNotes = exam.wrongNotes.filter((n) => n.id !== noteId);
    });
  }

  function adjustWrongCount(noteId, delta) {
    updateActiveExam((exam) => {
      const note = exam.wrongNotes.find((n) => n.id === noteId);
      if (!note) return;
      note.wrongCount = Math.max(1, (note.wrongCount || 1) + delta);
      if (delta > 0) {
        const wasMastered = note.mastery === 'mastered';
        note.mastery = 'review';
        if (wasMastered) {
          markRelapsed(note);
        }
      }
    });
  }

  function setNoteMastery(noteId, mastery) {
    updateActiveExam((exam) => {
      const note = exam.wrongNotes.find((n) => n.id === noteId);
      if (!note) return;
      const wasMastered = note.mastery === 'mastered';
      note.mastery = mastery;
      if (wasMastered && mastery === 'review') {
        markRelapsed(note);
      }
    });
  }

  function setNoteRelapsed(noteId, flag) {
    updateActiveExam((exam) => {
      const note = exam.wrongNotes.find((n) => n.id === noteId);
      if (note) {
        applyRelapsedFlag(note, Boolean(flag));
      }
    });
  }

  function toggleNoteRelapsed(noteId) {
    updateActiveExam((exam) => {
      const note = exam.wrongNotes.find((n) => n.id === noteId);
      if (note) {
        applyRelapsedFlag(note, !note.relapsedAfterMastery);
      }
    });
  }

  function resetAllMastery() {
    updateActiveExam((exam) => {
      exam.wrongNotes.forEach((n) => {
        n.mastery = 'review';
      });
    });
  }

  // Statistics Helpers
  function computeExamStats(exam) {
    const totalTasks = exam.schedule.reduce((acc, d) => acc + (d.tasks ? d.tasks.length : 0), 0);
    const doneTasks = exam.schedule.reduce(
      (acc, d) => acc + (d.tasks ? d.tasks.filter((t) => t.done).length : 0),
      0
    );
    const taskProgressPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    // Practice test averages
    const allScoresPct = [];
    const latestScoresPct = [];
    let passedTestsCount = 0;
    const targetRate = exam.targetPassRate || 90;

    exam.practiceTests.forEach((pt) => {
      const totalQ = pt.totalQuestions || exam.mockQuestionCount || 60;
      let latest = null;
      let maxPct = 0;
      (pt.rounds || []).forEach((score) => {
        if (score !== null && score !== undefined && !isNaN(score)) {
          const pct = (score / totalQ) * 100;
          allScoresPct.push(pct);
          latest = pct;
          if (pct > maxPct) maxPct = pct;
        }
      });
      if (latest !== null) latestScoresPct.push(latest);
      if (maxPct >= targetRate) passedTestsCount++;
    });

    const avgDumpPct =
      latestScoresPct.length > 0
        ? Math.round((latestScoresPct.reduce((a, b) => a + b, 0) / latestScoresPct.length) * 10) / 10
        : null;

    const totalWrongNotes = exam.wrongNotes.length;
    const doubleWrongCount = exam.wrongNotes.filter((n) => (n.wrongCount || 1) >= 2).length;
    const relapsedCount = exam.wrongNotes.filter((n) => Boolean(n.relapsedAfterMastery)).length;
    const masteredCount = exam.wrongNotes.filter((n) => n.mastery === 'mastered').length;
    const masteryPct = totalWrongNotes > 0 ? Math.round((masteredCount / totalWrongNotes) * 100) : 0;

    const domainCounts = {};
    const domainDoubleCounts = {};
    exam.domains.forEach((d) => {
      domainCounts[d.id] = 0;
      domainDoubleCounts[d.id] = 0;
    });
    exam.wrongNotes.forEach((n) => {
      if (domainCounts[n.domainId] !== undefined) {
        domainCounts[n.domainId]++;
        if ((n.wrongCount || 1) >= 2) domainDoubleCounts[n.domainId]++;
      }
    });

    return {
      totalTasks,
      doneTasks,
      taskProgressPct,
      avgDumpPct,
      recordedTestsCount: latestScoresPct.length,
      totalTestsCount: exam.practiceTests.length,
      passedTestsCount,
      totalWrongNotes,
      doubleWrongCount,
      relapsedCount,
      masteredCount,
      masteryPct,
      domainCounts,
      domainDoubleCounts
    };
  }

  // Backup & Import
  function exportAllJson() {
    return JSON.stringify(getState(), null, 2);
  }

  function exportActiveExamJson() {
    return JSON.stringify({ type: 'single_exam', schemaVersion: 1, exam: getActiveExam() }, null, 2);
  }

  function importJson(jsonText, mode) {
    const parsed = JSON.parse(String(jsonText || '').replace(/^\uFEFF/, ''));
    if (parsed && parsed.type === 'single_exam' && parsed.exam && parsed.exam.title) {
      const s = getState();
      const importedExam = { ...parsed.exam };
      // Ensure unique ID if merging
      if (s.exams.some((e) => e.id === importedExam.id)) {
        if (mode === 'replace_same') {
          s.exams = s.exams.map((e) => (e.id === importedExam.id ? importedExam : e));
        } else {
          importedExam.id = global.CertUtils.generateId('exam');
          importedExam.title = `${importedExam.title} (가져옴)`;
          s.exams.push(importedExam);
        }
      } else {
        s.exams.push(importedExam);
      }
      s.activeExamId = importedExam.id;
      migrateCadPlanIfNeeded(s);
      notify();
      return { ok: true, message: `'${importedExam.title}' 자격증 데이터를 가져왔습니다.` };
    }

    if (parsed && Array.isArray(parsed.exams) && parsed.exams.length > 0) {
      state = {
        schemaVersion: 1,
        themeMode: parsed.themeMode || state.themeMode || 'light',
        activeExamId: parsed.activeExamId || parsed.exams[0].id,
        exams: parsed.exams
      };
      migrateCadPlanIfNeeded(state);
      notify();
      return { ok: true, message: `전체 백업(${parsed.exams.length}개 자격증)을 복원했습니다.` };
    }

    throw new Error('올바른 스터디 플래너 JSON 백업 파일 형식이 아닙니다.');
  }

  function restoreCadSeedExam() {
    const s = getState();
    const freshCad = global.CertSeed.createCadSeedExam();
    const existingIdx = s.exams.findIndex((e) => e.id === freshCad.id);
    if (existingIdx >= 0) {
      s.exams[existingIdx] = freshCad;
    } else {
      s.exams.unshift(freshCad);
    }
    s.activeExamId = freshCad.id;
    notify();
  }

  global.CertStore = {
    init,
    getState,
    getActiveExam,
    subscribe,
    toggleThemeMode,
    setActiveExam,
    addExam,
    updateExam,
    deleteExam,
    updateActiveExam,
    toggleTask,
    toggleAllDayTasks,
    addTaskToDay,
    deleteTaskFromDay,
    updateDayMemo,
    upsertScheduleDay,
    deleteScheduleDay,
    updatePracticeScore,
    updatePracticeNote,
    addPracticeTest,
    deletePracticeTest,
    addPracticeRound,
    upsertWrongNote,
    applyUdemyImport,
    deleteWrongNote,
    adjustWrongCount,
    setNoteMastery,
    setNoteRelapsed,
    toggleNoteRelapsed,
    resetAllMastery,
    computeExamStats,
    exportAllJson,
    exportActiveExamJson,
    importJson,
    restoreCadSeedExam,
    applyRemoteState
  };
})(window);
