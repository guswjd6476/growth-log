export type Mode = 'plan' | 'explore'; // 계획형(ISTJ식) / 탐험형(ENTP식)

export interface Task {
    id: string;
    title: string;
    date: string | null; // 하기로 한 날 (null 이면 언젠가)
    due?: string | null; // 마감일
    time?: string; // 시작 'HH:MM'
    endTime?: string; // 끝 'HH:MM'
    done: boolean;
    doneAt?: string;
    canceled?: string; // 취소 사유 (포기 기록)
    category?: string;
    planMin?: number; // 예상 시간
    goalId?: string;
    routineId?: string; // 루틴에서 자동으로 생긴 할 일
    lessonKey?: string; // 시간표에 넣은 강의 → 끝내면 진도에도 체크
    moved?: number; // 내일로 미룬 횟수
    createdAt: string;
}

export interface Routine {
    id: string;
    title: string;
    days: number[]; // 0=일 ~ 6=토
    time?: string; // 알바 같은 고정 일정의 시작·끝 'HH:MM'
    endTime?: string;
    category?: string;
    planMin?: number;
    since: string; // 이날부터 자동 생성
}

export interface HabitCheck {
    note?: string;
    late?: boolean; // 나중에 채운 기록
}

export interface Habit {
    id: string;
    name: string;
    perWeek: number; // 7 이면 매일
    reminder?: string; // 'HH:MM'
    category?: string;
    checks: Record<string, HabitCheck>;
    archived?: boolean;
    createdAt: string;
}

export interface Session {
    id: string;
    subject: string;
    date: string;
    start: string; // ISO
    minutes: number;
    kind: 'pomodoro' | 'stopwatch' | 'manual';
}

export interface TimerState {
    kind: 'pomodoro' | 'stopwatch';
    subject: string;
    startedAt: number; // ms
    phase: 'focus' | 'break';
    focusMin: number;
    breakMin: number;
    round: number;
}

export type BookStatus = 'want' | 'reading' | 'paused' | 'done' | 'dropped';
export interface BookNote {
    id: string;
    kind: 'quote' | 'memo' | 'question';
    page?: number;
    text: string;
    date: string;
}
export interface Book {
    id: string;
    title: string;
    author?: string;
    cover?: string;
    isbn?: string;
    pages: number;
    current: number;
    status: BookStatus;
    rating?: number;
    startedAt?: string;
    finishedAt?: string;
    dropReason?: string;
    review?: string; // 독후감
    lastTouched: string;
    notes: BookNote[];
    progress: { date: string; page: number }[];
}

export type GoalPeriod = 'year' | 'month' | 'week';
export interface Goal {
    id: string;
    title: string;
    period: GoalPeriod;
    key: string; // '2026' | '2026-11' | 주 시작일
    done: boolean;
    dropped?: string; // 포기 사유
    note?: string;
    bookId?: string; // 읽고 싶은 책 목표 → 완독하면 자동 달성
    history: { date: string; text: string }[]; // 변경 이력
    createdAt: string;
}

export interface Capture {
    id: string;
    text: string;
    date: string;
    status: 'inbox' | 'task' | 'kept' | 'archived';
}

export interface DayLog {
    line?: string;
    mood?: number; // 1~5
}

// 영단어 간격 복습: 맞히면 lv 이 올라 복습 간격이 늘고, 틀리면 0 으로
export interface WordState {
    lv: number;
    due: string; // 다음 복습일
    wrong: number; // 누적 틀린 횟수
}
export interface WordLog {
    days: number[]; // 이날 테스트 통과한 DAY (0부터)
    count: number; // 이날 푼 문제 수
}

// 기간 안에 들을 강의 계획. 세울 때 날짜별 배분(days)을 고정해 두어 못 들은 강의가 밀린 강의로 남는다
export interface LecturePlan {
    start: string; // 따로 정하지 않은 강의의 기본 기간
    end: string;
    courses: string[]; // 강좌 번호
    targets?: Record<string, [string, string]>; // 강좌 번호 → 목표 기간 [시작일, 끝나는 날]. 없으면 기본 기간(start~end). 예전 기록은 'YYYY-MM'
    busy: number[]; // 바쁜 요일, 0=일 ~ 6=토
    busyMin: number; // 바쁜 날 최소 강의 수
    days?: Record<string, string[]>; // 날짜 → 들을 강의 키. 각자 진도로 만들고 메이트에게 올리지 않는다. 예전 기록엔 없음
}

export interface Settings {
    lecturePlan?: LecturePlan;
    planFrom?: { id: string; name: string }; // 이 메이트의 강의 계획을 그대로 따라감. 진도는 각자
    mode: Mode;
    theme: 'system' | 'light' | 'dark';
    wipLimit: number; // 동시에 읽는 책·진행 목표 수 제한
    closeHour: number; // 마감 점검 시각
    staleDays: number; // 이만큼 그대로면 방치 알림
    dayStart: number; // 시간표에 보이는 시각 (0~24시)
    dayEnd: number;
    focusMin: number;
    breakMin: number;
    subjects: string[];
    categories: string[];
    lastBackup?: string;
    notify: boolean;
    nickname: string; // 메이트에게 보이는 이름
    shareTasks: boolean; // 메이트에게 오늘 할 일 목록도 보여 줌
    sharePlan: boolean; // 메이트가 내 강의 계획을 그대로 따라 할 수 있음
    shareBooks: boolean; // 메이트에게 읽는 책·완독 책·독후감도 보여 줌
}

export interface Data {
    version: 1;
    tasks: Task[];
    routines: Routine[];
    habits: Habit[];
    sessions: Session[];
    timer: TimerState | null;
    plans: Record<string, Record<string, number>>; // 날짜 → 과목 → 계획 분
    books: Book[];
    goals: Goal[];
    captures: Capture[];
    days: Record<string, DayLog>;
    reviews: Record<string, Record<string, string>>; // 주 시작일 → 질문 → 답
    words: Record<string, WordState>; // 영단어 → 암기 상태
    wordLog: Record<string, WordLog>; // 날짜 → 그날 영단어 공부
    lessons: Record<string, string>; // '강좌번호:순서' → 들은 날. 체크를 풀면 '' (합칠 때 다른 기기 값이 되살아나지 않게)
    settings: Settings;
}
