import { describe, expect, it } from 'vitest';
import { setLesson, setTaskDone } from './actions';
import { emptyData } from './store';
import { blocksOn, dayRange, freeSlot, lay, placeAll, trayOn } from './timetable';
import type { Task } from './types';

const D = '2026-12-01'; // 화
const task = (id: string, x: Partial<Task> = {}): Task => ({ id, title: id, date: D, done: false, createdAt: '', ...x });

describe('시간표', () => {
    it('할 일과 매주 일정을 함께, 이미 깔렸거나 뺀 매주 일정은 한 번만', () => {
        const d = emptyData();
        d.routines = [{ id: 'r', title: '학교', days: [2], time: '08:30', endTime: '16:00', since: '2026-11-01' }];
        d.tasks = [task('a', { time: '19:00', planMin: 90 }), task('b'), task('c', { time: '22:00', endTime: '02:00' })];
        expect(blocksOn(d, D, D).map((b) => [b.title, b.start, b.end])).toEqual([
            ['학교', 510, 960],
            ['a', 1140, 1230],
            ['c', 1320, 1440],
        ]);
        expect(blocksOn(d, D, '2026-12-02').some((b) => b.routine)).toBe(false); // 지난 날엔 안 만듦
        d.tasks.push(task('r-r', { routineId: 'r', time: '08:30', canceled: '뺌' }));
        expect(blocksOn(d, D, D).some((b) => b.title === '학교')).toBe(false);
    });

    it('겹치면 나란히, 안 겹치면 한 칸', () => {
        const b = (key: string, start: number, end: number) => ({ key, title: key, start, end, done: false });
        expect(lay([b('a', 0, 100), b('b', 50, 80), b('c', 80, 120), b('d', 200, 260)]).map((x) => [x.lane, x.lanes])).toEqual([
            [0, 2],
            [1, 2],
            [1, 2],
            [0, 1],
        ]);
    });

    it('빈 시간 찾기', () => {
        const busy = [{ start: 600, end: 700 }, { start: 560, end: 580 }];
        expect(freeSlot(busy, 60, 540, 1440)).toBe(700);
        expect(freeSlot(busy, 20, 540, 1440)).toBe(540);
        expect(freeSlot(busy, 60, 540, 750)).toBeNull();
        expect(freeSlot(busy, 60, 650, 1440)).toBe(700); // 일정 한가운데서 시작
        const d = emptyData();
        expect(dayRange(d, D, new Date(2026, 11, 1, 14, 3), D).from).toBe(850);
        expect(dayRange(d, '2026-12-02', new Date(2026, 11, 1, 14, 3), D).from).toBe(d.settings.dayStart * 60);
    });

    it('강의 계획과 할 일을 빈 시간에 넣고, 안 들어가는 건 남긴다', () => {
        const d = emptyData();
        d.settings.lecturePlan = { start: D, end: '2026-12-10', courses: ['71640'], busy: [], busyMin: 1 };
        d.tasks = [task('밀림', { date: '2026-11-30', time: '10:00' }), task('학원', { time: '09:00', endTime: '10:00' })];
        expect(trayOn(d, D, D)).toHaveLength(3); // 밀린 일 1 + 강의 2
        let i = 0;
        expect(placeAll(d, D, { from: 480, to: 720 }, () => `n${i++}`, D)).toBe(3);
        const b = blocksOn(d, D, D);
        expect(lay(b).every((x) => x.lanes === 1)).toBe(true);
        expect(b.filter((x) => x.task?.lessonKey)).toHaveLength(2);
        expect(d.tasks.find((t) => t.id === '밀림')).toMatchObject({ date: D, time: '08:00', moved: 1 });
        expect(trayOn(d, D, D)).toHaveLength(0);
    });

    it('짧은 강의가 앞 빈 시간에 들어가더라도 같은 강좌 순서는 지킨다', () => {
        const d = emptyData();
        d.settings.lecturePlan = { start: D, end: D, courses: ['54079'], busy: [], busyMin: 1 };
        d.tasks = [task('학교', { time: '09:00', endTime: '16:00' })]; // 앞엔 60분만 비어 있음. 2번 86분, 3번 35분, 4번 90분
        placeAll(d, D, { from: 480, to: 1140 }, () => String(Math.random()), D);
        const order = blocksOn(d, D, D).flatMap((b) => (b.task?.lessonKey ? [Number(b.task.lessonKey.split(':')[1])] : []));
        expect(order).toEqual([2, 3]); // 4번은 19시 안에 안 들어감
    });

    it('강의 블록을 끝내면 진도에, 진도를 체크하면 블록에', () => {
        const d = emptyData();
        d.tasks = [task('x', { lessonKey: '71640:1' })];
        setTaskDone(d, d.tasks[0], true, D);
        expect(d.lessons['71640:1']).toBe(D);
        setLesson(d, '71640:1', '');
        expect(d.tasks[0].done).toBe(false);
    });
});
