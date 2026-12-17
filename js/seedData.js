// js/seedData.js
// Multi-certification schema + ServiceNow CAD (Real 11 Udemy Sets · 604 Questions · 3-Round Plan)

(function (global) {
  'use strict';

  const THEME_PRESETS = [
    { id: 'servicenow', name: 'ServiceNow 네이비 & 민트', primary: '#032D42', accent: '#22C55E', accentBright: '#62D84E', soft: 'rgba(98, 216, 78, 0.14)' },
    { id: 'emerald', name: '딥 슬레이트 & 에메랄드', primary: '#0F2937', accent: '#10B981', accentBright: '#34D399', soft: 'rgba(16, 185, 129, 0.14)' },
    { id: 'aws', name: '클라우드 네이비 & 앰버', primary: '#1E293B', accent: '#F59E0B', accentBright: '#FBBF24', soft: 'rgba(245, 158, 11, 0.14)' },
    { id: 'azure', name: '딥 블루 & 스카이', primary: '#0C2340', accent: '#0EA5E9', accentBright: '#38BDF8', soft: 'rgba(14, 165, 233, 0.14)' },
    { id: 'violet', name: '미드나잇 & 바이올렛', primary: '#1E1B4B', accent: '#8B5CF6', accentBright: '#A78BFA', soft: 'rgba(139, 92, 246, 0.14)' },
    { id: 'rose', name: '차콜 & 코랄 로즈', primary: '#27272A', accent: '#F43F5E', accentBright: '#FB7185', soft: 'rgba(244, 63, 94, 0.14)' }
  ];

  function createCadPracticeTests() {
    return [
      // Course A: Pass ServiceNow Certified Application Developer CAD 12/2026 (320문항)
      { id: 'pt-a1', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 1: Practice Test', totalQuestions: 29, rounds: [null, null, null], note: '' },
      { id: 'pt-a2', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 2: Practice Test', totalQuestions: 29, rounds: [null, null, null], note: '' },
      { id: 'pt-a3', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 3: Practice Test', totalQuestions: 29, rounds: [null, null, null], note: '' },
      { id: 'pt-a4', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 4: Practice Test', totalQuestions: 29, rounds: [null, null, null], note: '' },
      { id: 'pt-a5', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 5: Practice Test', totalQuestions: 80, rounds: [null, null, null], note: '' },
      { id: 'pt-a6', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 6: Practice Test', totalQuestions: 124, rounds: [null, null, null], note: '' },
      // Course B: Pass ServiceNow CAD Exam 2026 | 280+ Mock Tests & Practice (284문항)
      { id: 'pt-b1', courseGroup: '강의 B · 280+ Mock & Zurich', name: '[강의B] Real Exam 1', totalQuestions: 60, rounds: [null, null, null], note: '' },
      { id: 'pt-b2', courseGroup: '강의 B · 280+ Mock & Zurich', name: '[강의B] Real Exam 2', totalQuestions: 60, rounds: [null, null, null], note: '' },
      { id: 'pt-b3', courseGroup: '강의 B · 280+ Mock & Zurich', name: '[강의B] Real Exam 3', totalQuestions: 60, rounds: [null, null, null], note: '' },
      { id: 'pt-b4', courseGroup: '강의 B · 280+ Mock & Zurich', name: '[강의B] Additional 1 (JAN 2026 Zurich)', totalQuestions: 60, rounds: [null, null, null], note: '' },
      { id: 'pt-b5', courseGroup: '강의 B · 280+ Mock & Zurich', name: '[강의B] Additional 2 (NOV 2026 Zurich)', totalQuestions: 44, rounds: [null, null, null], note: '' }
    ];
  }

  function createCadSchedule() {
    const weekTitles = {
      1: '1주차 (12/3~12/6) · 가벼운 스타트 & 1회독 기초 (완료)',
      2: '2주차 (12/7~12/13) · 12/9 재조정 · 남은 1회독 완주 (604문항)',
      3: '3주차 (12/14~12/20) · 12/16 휴식 이월 · 컨디션 회복 2회독 분산',
      4: '4주차 (12/21~12/23) · 최종 리허설 & 다회 오답 3회독 · 12/23 D-Day'
    };

    const schedule = [
      // Week 1 (12/3 ~ 12/6, 완료 반영)
      {
        id: 'day-2026-12-03',
        date: '2026-12-03',
        week: 1,
        hoursLabel: '1~2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1203-1', text: '[강의A] Exam 1 (29문항) 1회독 완료', done: true },
          { id: 't-1203-2', text: '유데미 분석기 붙여넣기 & 오답 복습', done: true }
        ]
      },
      {
        id: 'day-2026-12-04',
        date: '2026-12-04',
        week: 1,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1204-1', text: '[강의A] Exam 2 (29문항) 1회독 완료', done: true },
          { id: 't-1204-2', text: '[강의A] Exam 3 (29문항) 1회독 완료', done: true },
          { id: 't-1204-3', text: '유데미 분석기 반영', done: true }
        ]
      },
      {
        id: 'day-2026-12-05',
        date: '2026-12-05',
        week: 1,
        hoursLabel: '휴무',
        isOffDay: true,
        isExamDay: false,
        offReason: '시댁 일정 — 공부 제외',
        memo: '',
        tasks: []
      },
      {
        id: 'day-2026-12-06',
        date: '2026-12-06',
        week: 1,
        hoursLabel: '1h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1206-1', text: '[강의A] Exam 4 (29문항) 1회독 완료 (목표 현실 조정)', done: true }
        ]
      },

      // Week 2 (12/7 ~ 12/13, 12/7~8 미진행 반영 -> 12/9~12/13 남은 1회독 완주)
      {
        id: 'day-2026-12-07',
        date: '2026-12-07',
        week: 2,
        hoursLabel: '미진행',
        isOffDay: true,
        isExamDay: false,
        offReason: '월요일 미진행 — 12/9 재조정 일정으로 이월',
        memo: '',
        tasks: []
      },
      {
        id: 'day-2026-12-08',
        date: '2026-12-08',
        week: 2,
        hoursLabel: '미진행',
        isOffDay: true,
        isExamDay: false,
        offReason: '화요일 미진행 — 12/9 재조정 일정으로 이월',
        memo: '',
        tasks: []
      },
      {
        id: 'day-2026-12-09',
        date: '2026-12-09',
        week: 2,
        hoursLabel: '2~2.5h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1209-1', text: '[강의A] Exam 5 (80문항) 1회독 + 유데미 분석기 반영', done: false },
          { id: 't-1209-2', text: '자동 분류된 오답 복습', done: false }
        ]
      },
      {
        id: 'day-2026-12-10',
        date: '2026-12-10',
        week: 2,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1210-1', text: '[강의B] Real Exam 1 (60문항) 1회독 — 90분 타이머 & 분석기 반영', done: false },
          { id: 't-1210-2', text: '오답 복습 & 취약점 NotebookLM 팟캐스트 청취', done: false }
        ]
      },
      {
        id: 'day-2026-12-11',
        date: '2026-12-11',
        week: 2,
        hoursLabel: '휴무',
        isOffDay: true,
        isExamDay: false,
        offReason: '친구 일정 — 공부 제외',
        memo: '',
        tasks: []
      },
      {
        id: 'day-2026-12-12',
        date: '2026-12-12',
        week: 2,
        hoursLabel: '3~4h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1212-1', text: '[강의A] Exam 6 (124문항) 1회독 + 유데미 분석기 반영', done: false },
          { id: 't-1212-2', text: '[강의B] Additional 2: NOV 2026 Zurich (44문항) 1회독 & 오답 복습', done: false }
        ]
      },
      {
        id: 'day-2026-12-13',
        date: '2026-12-13',
        week: 2,
        hoursLabel: '3~4h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1213-1', text: '[강의B] Real Exam 2 (60문항) 1회독 & 분석기 반영', done: false },
          { id: 't-1213-2', text: '[강의B] Real Exam 3 (60문항) 1회독 & 분석기 반영', done: false },
          { id: 't-1213-3', text: '[강의B] Additional 1: JAN 2026 Zurich (60문항) 1회독 (★전체 604문항 1회독 완주!)', done: false }
        ]
      },

      // Week 3 (12/14 ~ 12/20, 컨디션 회복 고려 · 전 세트 2회독 분산)
      {
        id: 'day-2026-12-14',
        date: '2026-12-14',
        week: 3,
        hoursLabel: '2~2.5h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1214-1', text: '[강의A] Exam 1 (29문항) 2회독 속도전', done: false },
          { id: 't-1214-2', text: '[강의A] Exam 2 (29문항) 2회독 속도전', done: false },
          { id: 't-1214-3', text: '[강의A] Exam 3 (29문항) 2회독 속도전', done: false },
          { id: 't-1214-4', text: '[강의A] Exam 4 (29문항) 2회독 속도전 + 2중 오답 확인', done: false }
        ]
      },
      {
        id: 'day-2026-12-15',
        date: '2026-12-15',
        week: 3,
        hoursLabel: '2~2.5h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1215-1', text: '[강의A] Exam 5 (80문항) 2회독', done: false },
          { id: 't-1215-2', text: '[강의B] Additional 2: NOV 2026 Zurich (44문항) 2회독', done: false }
        ]
      },
      {
        id: 'day-2026-12-16',
        date: '2026-12-16',
        week: 3,
        hoursLabel: '휴식',
        isOffDay: true,
        isExamDay: false,
        offReason: '휴식 · 컨디션 난조로 12/17~12/22 이월',
        memo: '',
        tasks: []
      },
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
          { id: 't-1217-1', text: '[강의B] Real Exam 1 (60문항) 2회독 (속도전)', done: false },
          { id: 't-1217-2', text: '컨디션 회복 · 오답 15분 가벼운 복습 & 휴식', done: false }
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
          { id: 't-1218-1', text: '[강의B] Real Exam 2 (60문항) 2회독 (속도전)', done: false },
          { id: 't-1218-2', text: '2중 오답 노트 20개 플래시카드 가볍게 스캔', done: false }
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
          { id: 't-1219-1', text: '[강의B] Real Exam 3 (60문항) 2회독', done: false },
          { id: 't-1219-2', text: '[강의B] Additional 1: JAN 2026 Zurich (60문항) 2회독', done: false },
          { id: 't-1219-3', text: '취약 영역 2중 오답 복습', done: false }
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
          { id: 't-1220-1', text: '[강의A] Exam 6 (124문항) 2회독 (★전체 604문항 2회독 완주!)', done: false },
          { id: 't-1220-2', text: '전 세트 정답률 90% 이상 도달 확인 & 다회 오답 정리', done: false },
          { id: 't-1220-3', text: 'NotebookLM 팟캐스트 청취 & 일찍 취침(컨디션 회복)', done: false }
        ]
      },

      // Week 4 (12/21 ~ 12/23, 최종 리허설 + 다회 오답 3회독 · 12/23 D-Day)
      {
        id: 'day-2026-12-21',
        date: '2026-12-21',
        week: 4,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1221-1', text: '오전 10:00 맞춰 최종 모의고사 리허설 ([강의B] 최저점 60문항 90분 엄수)', done: false },
          { id: 't-1221-2', text: '리허설 오답 즉시 점검 & 핵심 암기 포인트 정리', done: false }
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
          { id: 't-1222-1', text: '새 문제 금지 — 최우선 2중·3중 다회 오답 전체 3회독 소거', done: false },
          { id: 't-1222-2', text: '객관식 플래시카드 2회 스캔 & NotebookLM 팟캐스트', done: false },
          { id: 't-1222-3', text: '시험 환경·신분증 점검 & 충분한 수면', done: false }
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

    return { weekTitles, schedule };
  }

  function createCadSeedExam() {
    const domains = [
      { id: 'dom-1', number: 1, name: 'Designing and Creating an Application', weight: 20 },
      { id: 'dom-2', number: 2, name: 'Application User Interface', weight: 20 },
      { id: 'dom-3', number: 3, name: 'Security and Restricting Access', weight: 20 },
      { id: 'dom-4', number: 4, name: 'Application Automation', weight: 20 },
      { id: 'dom-5', number: 5, name: 'Working with External Data', weight: 10 },
      { id: 'dom-6', number: 6, name: 'Managing Applications', weight: 10 }
    ];

    const { weekTitles, schedule } = createCadSchedule();
    const practiceTests = createCadPracticeTests();
    const wrongNotes = [];

    return {
      id: 'exam-servicenow-cad',
      cadPlanVersion: 8,
      title: 'ServiceNow CAD',
      fullName: 'ServiceNow Certified Application Developer',
      badge: 'CAD',
      description: '12/17 재조정(12/23 시험 · 12/16 휴식 이월) · 유데미 11세트(604문항) 2회독 + 다회 오답 집중 3회독',
      targetDateTime: '2026-12-23T10:00:00+09:00',
      startDate: '2026-12-03',
      endDate: '2026-12-23',
      targetPassRate: 90,
      mockQuestionCount: 60,
      mockDurationMin: 90,
      routinePhase1Label: '문제 풀이',
      routinePhase1Min: 50,
      routinePhase2Label: '오답·이론 암기',
      routinePhase2Min: 70,
      roundCount: 3,
      themeId: 'servicenow',
      domains,
      weekTitles,
      schedule,
      practiceTests,
      wrongNotes,
      udemyCourses: [
        {
          id: 'udemy-cad-1',
          title: 'Pass ServiceNow Certified Application Developer CAD 12/2026 (320문항)',
          url: 'https://www.udemy.com/course-dashboard-redirect/?course_id=5473998'
        },
        {
          id: 'udemy-cad-2',
          title: 'Pass ServiceNow CAD Exam 2026 | 280+ Mock & Zurich (284문항)',
          url: 'https://www.udemy.com/course-dashboard-redirect/?course_id=5678586'
        }
      ]
    };
  }

  function createInitialAppData() {
    const cadExam = createCadSeedExam();
    return {
      schemaVersion: 1,
      themeMode: 'light',
      activeExamId: cadExam.id,
      exams: [cadExam]
    };
  }

  global.CertSeed = {
    THEME_PRESETS,
    createCadPracticeTests,
    createCadSchedule,
    createCadSeedExam,
    createInitialAppData
  };
})(window);
