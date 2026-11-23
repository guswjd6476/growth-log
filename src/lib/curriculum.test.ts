import { describe, expect, it } from 'vitest';
import { emptyData } from './store';
import { applyCurriculum, CURRICULA, dayPlan } from './curriculum';
import type { Curriculum } from './types';

const cur: Curriculum = { days: 100, start: '2026-11-24' };

describe('커리큘럼', () => {
    it('구간 경계와 기간 밖 날짜', () => {
        expect(dayPlan(cur, '2026-11-23')).toBeNull();
        expect(dayPlan(cur, '2026-12-28')?.stage.until).toBe(35);
        expect(dayPlan(cur, '2026-12-29')?.stage.until).toBe(70);
        expect(dayPlan(cur, '2027-03-03')?.n).toBe(100);
        expect(dayPlan(cur, '2027-03-04')).toBeNull();
    });

    it('두 플랜 모두 마지막 구간이 기간 끝까지 간다', () => {
        for (const days of [100, 150] as const) expect(CURRICULA[days].stages.at(-1)?.until).toBe(days);
    });

    it('7일째는 복습일', () => {
        expect(dayPlan(cur, '2026-11-30')?.review).toBe(true);
        expect(dayPlan(cur, '2026-11-30')?.items[0].title).toContain('밀린 강의');
    });

    it('다시 넣어도 겹치지 않고, 끝낸 할 일과 다른 과목 계획은 그대로', () => {
        const d = emptyData();
        d.plans['2026-11-24'] = { 코딩: 30 };
        expect(applyCurriculum(d, cur, '2026-11-24', 1)).toBe(5);
        expect(d.plans['2026-11-24']).toEqual({ 코딩: 30, 수학: 180, 국어: 150, 영어: 90, 사회: 60 });
        d.tasks[0].done = true;
        const title = d.tasks[0].title;
        expect(applyCurriculum(d, { ...cur, days: 150 }, '2026-11-24', 1)).toBe(0);
        expect(d.tasks).toHaveLength(5);
        expect(d.tasks[0].title).toBe(title);
        expect(d.tasks[1].title).toContain('기본 독서·문학');
    });
});
