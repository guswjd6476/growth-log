import { addDays, daysBetween } from './date';
import type { Curriculum, Data } from './types';

type Subject = '수학' | '국어' | '영어' | '사회';
interface Stage {
    until: number; // 이 구간의 마지막 날 (1부터)
    items: Record<Subject, string>;
}

const TEACHER: Record<Subject, string> = { 수학: '현우진', 국어: '강민철', 영어: '김지영', 사회: '이다지' };
const WORD_MIN = 30;

// shortcut: 2028 강의 수가 미확정이라 구간만 나눔, 강의 수가 나오면 강 단위 진도로 바꾸기
export const CURRICULA: Record<Curriculum['days'], { goal: string; minutes: Record<Subject, number>; stages: Stage[] }> = {
    100: {
        goal: '시발점 완강, 국어 기본·독서 기출, V 올인원, 통합사회 1회독',
        minutes: { 수학: 180, 국어: 150, 영어: 60, 사회: 60 },
        stages: [
            { until: 35, items: { 수학: '시발점 대수', 국어: '기본 독서', 영어: 'V 올인원 전반', 사회: '통합사회 1~14강' } },
            { until: 70, items: { 수학: '시발점 미적분Ⅰ', 국어: '기본 문학', 영어: 'V 올인원 후반', 사회: '통합사회 15~28강' } },
            { until: 90, items: { 수학: '시발점 확통', 국어: '강기분 독서', 영어: '올인원 지문 복습', 사회: '통합사회 29~40강' } },
            { until: 100, items: { 수학: '전 범위 오답', 국어: '독서 오답', 영어: '기출 시간 재고 풀기', 사회: '통합사회 전체 회독' } },
        ],
    },
    150: {
        goal: '시발점·뉴런 완강, 강기분 독서·문학, 유형독해, 통합사회·한국사',
        minutes: { 수학: 270, 국어: 150, 영어: 60, 사회: 90 },
        stages: [
            { until: 50, items: { 수학: '시발점 대수·미적분Ⅰ', 국어: '기본 독서·문학', 영어: 'V 올인원', 사회: '통합사회 1~20강' } },
            { until: 100, items: { 수학: '시발점 확통, 뉴런 대수', 국어: '강기분 독서', 영어: 'V 유형독해', 사회: '통합사회 21~40강' } },
            { until: 135, items: { 수학: '뉴런 미적분Ⅰ·확통', 국어: '강기분 문학', 영어: 'V 어법, 기출 복습', 사회: '한국사 개념' } },
            { until: 150, items: { 수학: '뉴런 오답 회독', 국어: '독서·문학 오답', 영어: '기출 시간 재고 풀기', 사회: '사회·한국사 회독' } },
        ],
    },
};

const SUBJECTS = Object.keys(TEACHER) as Subject[];

// 그날 할 공부. 7일마다 하루는 밀린 강의와 오답을 처리하는 날
export function dayPlan(cur: Curriculum, date: string) {
    const n = daysBetween(cur.start, date) + 1;
    const c = CURRICULA[cur.days];
    if (n < 1 || n > cur.days) return null;
    const stage = c.stages.find((s) => n <= s.until)!;
    const review = n % 7 === 0;
    const items = SUBJECTS.map((subject) => ({
        key: subject as string,
        subject,
        title: `${TEACHER[subject]} ${review ? '밀린 강의·오답' : stage.items[subject]}`,
        min: c.minutes[subject],
    }));
    items.push({ key: '단어', subject: '영어', title: '워드마스터 영단어', min: WORD_MIN });
    return { n, review, stage, items };
}

// 할 일과 과목별 계획에 넣는다. id 가 날짜별로 같아서 다시 눌러도, 다른 기기에서 눌러도 겹치지 않음
export function applyCurriculum(d: Data, cur: Curriculum, from: string, count: number) {
    let added = 0;
    for (let i = 0; i < count; i++) {
        const date = addDays(from, i);
        const plan = dayPlan(cur, date);
        if (!plan) continue;
        const mins: Record<string, number> = {};
        for (const it of plan.items) {
            mins[it.subject] = (mins[it.subject] ?? 0) + it.min;
            if (!d.settings.subjects.includes(it.subject)) d.settings.subjects.push(it.subject);
            const id = `cur-${date}-${it.key}`;
            const title = `D${plan.n} ${it.title}`;
            const old = d.tasks.find((t) => t.id === id);
            if (!old) {
                d.tasks.push({ id, title, date, done: false, category: '공부', planMin: it.min, createdAt: new Date().toISOString() });
                added++;
            } else if (!old.done && !old.canceled) {
                old.title = title; // 플랜을 바꿨을 때 아직 안 한 일만 새 내용으로
                old.planMin = it.min;
            }
        }
        d.plans[date] = { ...d.plans[date], ...mins };
    }
    return added;
}
