import { describe, expect, it } from 'vitest';
import { lessonsOf } from '../data/lectures';
import { cleanPlan, COURSES, lectureDays, MY_GOAL, monthsOf, newerPlan, periodOf, planRange } from './lecturePlan';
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

    const goal: LecturePlan = { ...MY_GOAL, busy: [1, 3], busyMin: 2 };
    const dates = (r: ReturnType<typeof lectureDays>, course: string) => r.days.flatMap((d) => d.lessons.filter((x) => x.course === course).map(() => d.date));

    it('강좌마다 목표 기간 안에 다 들어가고 순서를 지킨다', () => {
        for (const now of ['2026-11-30', '2026-12-15', '2026-12-31', '2027-01-20', '2027-02-27']) {
            const r = lectureDays(goal, {}, now);
            expect(r.left).toBe(0);
            for (const { l } of COURSES.filter((c) => goal.courses.includes(c.l.id!))) {
                const got = dates(r, l.name);
                expect([now, l.name, got.length]).toEqual([now, l.name, lessonsOf(l).length]);
                const [a, b] = periodOf(goal, l.id!);
                if (b >= now) expect(got[0] >= a && got.at(-1)! <= b).toBe(true);
                const keys = r.days.flatMap((d) => d.lessons).filter((x) => x.course === l.name).map((x) => Number(x.key.split(':')[1]));
                expect(keys).toEqual([...keys].sort((x, y) => x - y));
            }
        }
    });

    it('기간에 고르게: 강좌가 겹쳐도 하루 강의 수가 튀지 않고, 긴 기간 강좌는 절반 지점에서 절반쯤', () => {
        const r = lectureDays({ ...goal, busy: [] }, {}, '2026-11-30');
        for (const m of ['2026-12', '2027-01', '2027-02']) {
            const n = r.days.filter((d) => d.date.startsWith(m)).map((d) => d.lessons.length);
            expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(1);
        }
        const half = dates(r, '시발점 미적분Ⅰ').filter((d) => d <= '2027-01-30').length;
        expect(Math.abs(half - 83 / 2)).toBeLessThanOrEqual(3);
    });

    it('기간이 어긋나게 겹쳐도 바쁜 날은 최소만', () => {
        const p: LecturePlan = { ...plan, busyMin: 1, targets: { 71640: ['2026-12-03', '2026-12-13'], 54079: ['2026-12-08', '2027-01-20'] } };
        const r = lectureDays(p, {}, '2026-12-01');
        expect(count(r)).toBe(87);
        expect(r.days.filter((d) => d.busy).every((d) => d.lessons.length <= 1)).toBe(true);
        expect(dates(r, '2028 개념.ZIP').at(-1)! <= '2026-12-13').toBe(true);
    });

    it('목표 기간이 지난 강의는 일주일 안에 몰아서, 전체가 끝나면 남은 강의로', () => {
        const r = lectureDays({ ...goal, busy: [] }, {}, '2027-01-10');
        expect(dates(r, 'V 단어')).toHaveLength(22);
        expect(dates(r, 'V 단어').at(-1)! <= '2027-01-16').toBe(true);
        expect(lectureDays(goal, {}, '2027-03-01').days).toEqual([]);
    });

    it('달로 저장된 예전 목표도 읽는다', () => {
        const old: LecturePlan = { ...plan, targets: { 54079: ['2026-12', '2027-02'] } };
        expect(periodOf(old, '54079')).toEqual(['2026-12-01', '2027-02-28']);
        expect(periodOf(old, '71640')).toEqual([plan.start, plan.end]);
        expect(periodOf({ ...old, targets: { 54079: ['2026-12', '2026-12'] } }, '54079')[1]).toBe('2026-12-31');
        expect(planRange(old)).toEqual(['2026-12-01', '2027-02-28']);
    });

    it('달 목록', () => {
        expect(monthsOf('2026-12-05', '2027-02-01')).toEqual(['2026-12', '2027-01', '2027-02']);
        expect(monthsOf('2027-01-31', '2027-01-31')).toEqual(['2027-01']);
    });

    it('메이트 계획: 같은 날짜에 같은 강의, 칸 순서만 다르면 같은 계획, 이상한 값은 거른다', () => {
        const mine: LecturePlan = { ...goal };
        const got = cleanPlan(JSON.parse(JSON.stringify(mine)))!;
        expect(lectureDays(got, {}, '2026-11-30')).toEqual(lectureDays(mine, {}, '2026-11-30'));
        // 서버(jsonb)를 거치면 칸 순서가 바뀐다
        const shuffled = { ...Object.fromEntries(Object.entries(got).reverse()), targets: Object.fromEntries(Object.entries(got.targets!).reverse()) };
        expect(newerPlan(got, shuffled)).toBeNull();
        expect(newerPlan(mine, got)).toBeNull();
        expect(newerPlan(mine, { ...got, busy: [5] })?.busy).toEqual([5]);
        expect(newerPlan(undefined, got)).toEqual(got);
        // 공유를 껐거나 망가진 계획이면 내 계획을 그대로 둔다
        for (const bad of [undefined, null, 'x', {}, { ...got, courses: ['없음'] }, { ...got, courses: 3 }, { ...got, start: '2026-13-40' }, { ...got, start: null }, { ...got, targets: { 54079: ['2026-01-01', '2029-01-01'] } }])
            expect(newerPlan(mine, bad)).toBeNull();
        expect(cleanPlan({ ...got, busy: 'x', busyMin: 'x', targets: { 54079: [1, 2], 54647: ['a', 'b'] } })).toEqual({ ...got, busy: [], busyMin: 1, targets: {} });
        expect(cleanPlan({ ...plan, targets: { 54079: ['2026-12', '2027-02'] } })!.targets).toEqual({ 54079: ['2026-12-01', '2027-02-28'] });
    });
});
