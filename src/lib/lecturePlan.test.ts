import { describe, expect, it } from 'vitest';
import { lectureDays } from './lecturePlan';
import type { LecturePlan } from './types';

// 2026-12-01 은 화요일. 월·수가 바쁜 날, 개념.ZIP 20강 + 시발점 대수 68강
const plan: LecturePlan = { start: '2026-12-01', end: '2026-12-28', courses: ['71640', '54079'], busy: [1, 3], busyMin: 1 };
const count = (r: ReturnType<typeof lectureDays>) => r.days.reduce((s, d) => s + d.lessons.length, 0);

describe('강의 계획', () => {
    it('기간 안에 빠짐없이 나누고, 바쁜 날은 최소만 듣는다', () => {
        const r = lectureDays(plan, {}, '2026-11-30');
        expect(r.days).toHaveLength(28);
        expect(count(r)).toBe(88);
        expect(r.left).toBe(0);
        expect(new Set(r.days.flatMap((d) => d.lessons.map((x) => x.key))).size).toBe(88);
        for (const d of r.days) {
            if (d.busy) expect(d.lessons.length).toBe(1);
            else expect(d.lessons.length).toBeGreaterThanOrEqual(4);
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
        const r = lectureDays(plan, { '54079:1': '2026-12-01', '54079:2': '' }, '2026-12-01');
        expect(r.days[0].lessons).toHaveLength(before);
        expect(r.days[0].lessons[0].key).toBe('54079:1');
        expect(count(lectureDays(plan, { '54079:1': '2026-12-01' }, '2026-12-02'))).toBe(87);
    });

    it('밀리면 남은 날에 다시 나눈다', () => {
        const r = lectureDays(plan, {}, '2026-12-20');
        expect(r.days).toHaveLength(9);
        expect(count(r)).toBe(88);
    });

    it('개강 전에는 넣지 않고, 기간 안에 안 열리면 남은 강의로 센다', () => {
        const p = { ...plan, end: '2027-01-31', courses: ['71661'] };
        const r = lectureDays(p, {}, '2026-12-01');
        expect(count(r)).toBe(36);
        expect(r.days.find((d) => d.lessons.length)!.date >= '2026-12-28').toBe(true);
        expect(lectureDays({ ...p, end: '2026-12-20' }, {}, '2026-12-01').left).toBe(36);
    });

    it('모든 요일이 바쁘거나, 쉬는 날(0강)이거나, 기간이 지나도 된다', () => {
        expect(count(lectureDays({ ...plan, busy: [0, 1, 2, 3, 4, 5, 6] }, {}, '2026-12-01'))).toBe(88);
        const rest = lectureDays({ ...plan, busyMin: 0 }, {}, '2026-12-01');
        expect(count(rest)).toBe(88);
        expect(rest.days.filter((d) => d.busy).every((d) => !d.lessons.length)).toBe(true);
        expect(lectureDays(plan, {}, '2027-01-01')).toEqual({ days: [], left: 88 });
    });
});
