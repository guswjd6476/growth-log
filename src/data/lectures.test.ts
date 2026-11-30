import { describe, expect, it } from 'vitest';
import { lessonsOf, TEACHERS } from './lectures';
import { emptyData } from '../lib/store';
import { mergeData } from '../lib/logic';

const all = TEACHERS.flatMap((t) => [...t.now, ...t.mar, ...t.after]).filter((l) => l.n);

describe('강의 리스트', () => {
    it('모든 강좌의 강의 수가 공식 강의 수와 같고(Road Map·선배 추천은 빼고) 진도 키가 안 겹친다', () => {
        for (const l of all) expect([l.name, lessonsOf(l).length]).toEqual([l.name, l.n! - (['54079', '54647', '55215', '52402', '52403', '47328'].includes(l.id!) ? 1 : 0)]);
        expect(lessonsOf(all.find((l) => l.id === '54079')!)[0]).toMatchObject({ key: '54079:2', title: 'Theme 1. 거듭제곱근의 뜻과 성질 ①' }); // 기존 진도 번호 그대로
        const keys = all.flatMap(lessonsOf).map((x) => x.key);
        expect(new Set(keys).size).toBe(keys.length);
    });

    it('묶음 이름은 강의로 세지 않고, 안 올라온 강의는 자리만 만든다', () => {
        const zip = lessonsOf(all.find((l) => l.id === '71640')!);
        expect(zip[0].group).toContain('문학');
        expect(zip[13].title).toContain('독서 독해의 기초');
        const v = lessonsOf(all.find((l) => l.id === '60981')!);
        expect(v[9].min).toBeGreaterThan(0);
        expect(v[10].title).toContain('공개 전');
    });

    it('진도는 기기끼리 합쳐지고, 여기서 푼 체크는 되살아나지 않는다', () => {
        const a = { ...emptyData(), lessons: { '1:1': '', '1:2': '2026-12-01' } };
        const b = { ...emptyData(), lessons: { '1:1': '2026-11-30', '1:3': '2026-12-02' } };
        expect(mergeData(a, b).lessons).toEqual({ '1:1': '', '1:2': '2026-12-01', '1:3': '2026-12-02' });
    });
});
