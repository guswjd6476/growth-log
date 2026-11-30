import { describe, expect, it } from 'vitest';
import { lectureDays, MY_GOAL, monthsOf } from './lecturePlan';
import type { LecturePlan } from './types';

// 2026-12-01 은 화요일. 월·수가 바쁜 날, 개념.ZIP 20강 + 시발점 대수 67강
const plan: LecturePlan = { start: '2026-12-01', end: '2026-12-28', courses: ['71640', '54079'], busy: [1, 3], busyMin: 1 };
const count = (r: ReturnType<typeof lectureDays>) => r.days.reduce((s, d) => s + d.lessons.length, 0);

describe('강의 계획', () => {
    it('기간 안에 빠짐없이 나누고, 바쁜 날은 최소만 듣는다', () => {
        const r = lectureDays(plan, {}, '2026-11-30');
        expect(r.days).toHaveLength(28);
        expect(count(r)).toBe(87);
        expect(r.left).toBe(0);
        expect(new Set(r.days.flatMap((d) => d.lessons.map((x) => x.key))).size).toBe(87);
        for (const d of r.days) {
            if (d.busy) expect(d.lessons.length).toBe(1);
            else expect(d.lessons.length).toBeGreaterThanOrEqual(3);
        }
    });

    it('같은 강좌는 순서대로, 두 강좌는 나란히 나간다', () => {
        const keys = lectureDays(plan, {}, '2026-12-01').days.flatMap((d) => d.lessons.map((x) => x.key));
        const zip = keys.filter((k) => k.startsWith('71640')).map((k) => Number(k.split(':')[1]));
        expect(zip).toEqual([...zip].sort((a, b) => a - b));
        expect(keys.slice(0, 20).some((k) => k.startsWith('71640'))).toBe(true);
    });

    it('오늘 들은 강의는 오늘 칸에 남고, 어제까지 들은 강의는 빠진다', () => {
        const before = lectureDays(plan, {}, '2026-12-01').days[0].lessons.length;
        const r = lectureDays(plan, { '54079:2': '2026-12-01', '54079:3': '' }, '2026-12-01');
        expect(r.days[0].lessons).toHaveLength(before);
        expect(r.days[0].lessons[0].key).toBe('54079:2');
        expect(count(lectureDays(plan, { '54079:2': '2026-12-01' }, '2026-12-02'))).toBe(86);
    });

    it('밀리면 남은 날에 다시 나눈다', () => {
        const r = lectureDays(plan, {}, '2026-12-20');
        expect(r.days).toHaveLength(9);
        expect(count(r)).toBe(87);
    });

    it('개강 전에는 넣지 않고, 기간 안에 안 열리면 남은 강의로 센다', () => {
        const p = { ...plan, end: '2027-01-31', courses: ['71661'] };
        const r = lectureDays(p, {}, '2026-12-01');
        expect(count(r)).toBe(36);
        expect(r.days.find((d) => d.lessons.length)!.date >= '2026-12-28').toBe(true);
        expect(lectureDays({ ...p, end: '2026-12-20' }, {}, '2026-12-01').left).toBe(36);
    });

    it('모든 요일이 바쁘거나, 쉬는 날(0강)이거나, 기간이 지나도 된다', () => {
        expect(count(lectureDays({ ...plan, busy: [0, 1, 2, 3, 4, 5, 6] }, {}, '2026-12-01'))).toBe(87);
        const rest = lectureDays({ ...plan, busyMin: 0 }, {}, '2026-12-01');
        expect(count(rest)).toBe(87);
        expect(rest.days.filter((d) => d.busy).every((d) => !d.lessons.length)).toBe(true);
        expect(lectureDays(plan, {}, '2027-01-01')).toEqual({ days: [], left: 87 });
    });

    it('강좌마다 목표 달을 지키고, 두 달 강좌는 반씩 나눈다', () => {
        const p: LecturePlan = { ...MY_GOAL, busy: [1, 3], busyMin: 2 };
        const r = lectureDays(p, {}, '2026-11-30');
        const months = (course: string) => {
            const n: Record<string, number> = {};
            for (const d of r.days) for (const x of d.lessons) if (x.course === course) n[d.date.slice(0, 7)] = (n[d.date.slice(0, 7)] ?? 0) + 1;
            return n;
        };
        expect(Object.keys(months('NOBAE 공통수학1'))).toEqual(['2026-12']);
        expect(Object.keys(months('ZPedia 압축개념'))).toEqual(['2026-12']);
        expect(months('시발점 대수')).toEqual({ '2027-01': 67 });
        expect(months('시발점 미적분Ⅰ')).toEqual({ '2027-01': 42, '2027-02': 41 });
        expect(Object.keys(months('시발점 확률과 통계'))).toEqual(['2027-02']);
        expect(r.left).toBe(0);
        expect(r.days.filter((d) => d.busy).every((d) => d.lessons.length <= 2)).toBe(true);
        // 강좌 순서
        const keys = r.days.flatMap((d) => d.lessons).filter((x) => x.course === '시발점 미적분Ⅰ').map((x) => Number(x.key.split(':')[1]));
        expect(keys).toEqual([...keys].sort((a, b) => a - b));
    });

    it('못 끝낸 지난달 몫은 이번 달로 넘어온다', () => {
        const r = lectureDays({ ...MY_GOAL, busy: [], busyMin: 1, courses: ['54647', '55215'] }, {}, '2027-02-10');
        expect(r.days[0].date).toBe('2027-02-10');
        expect(count(r)).toBe(83 + 49);
    });

    it('목표 달 강의를 앞서 들으면 남은 만큼만', () => {
        const done = Object.fromEntries(Array.from({ length: 43 }, (_, i) => [`54647:${i + 2}`, '2027-01-03']));
        const r = lectureDays({ ...MY_GOAL, busy: [], busyMin: 1, courses: ['54647'] }, done, '2027-01-10');
        expect(r.days.filter((d) => d.date < '2027-02-01').every((d) => !d.lessons.length)).toBe(true);
        expect(count(r)).toBe(40);
    });

    it('달 목록', () => {
        expect(monthsOf('2026-12-05', '2027-02-01')).toEqual(['2026-12', '2027-01', '2027-02']);
        expect(monthsOf('2027-01-31', '2027-01-31')).toEqual(['2027-01']);
    });
});
