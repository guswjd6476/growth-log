import { planSchedule } from './lecturePlan';
import { parseDay, today } from './date';
import type { Data, Routine, Task } from './types';

export const toMin = (hm: string) => {
    const [h, m] = hm.split(':').map(Number);
    return h * 60 + m;
};
export const toHM = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

const DAY = 1440;
export interface Block {
    key: string;
    title: string;
    start: number; // 분
    end: number;
    category?: string;
    done: boolean;
    task?: Task;
    routine?: Routine; // 아직 할 일로 안 깔린 매주 일정
}

const span = (t: { time?: string; endTime?: string; planMin?: number }) => {
    const start = toMin(t.time!);
    const end = t.endTime ? toMin(t.endTime) : start;
    // shortcut: 자정을 넘기는 일정은 그날 밤까지만 그림, 새벽 일정을 다음 날에도 보려면 블록을 둘로 나누기
    return { start, end: end > start ? end : end < start ? DAY : Math.min(DAY, start + (t.planMin || 60)) };
};

// 그날 시간표: 시간이 있는 할 일 + 아직 안 깔린 매주 일정
export function blocksOn(d: Data, day: string, now = today()): Block[] {
    const tasks = d.tasks.filter((t) => t.date === day && t.time && !t.canceled).map((t): Block => ({ key: t.id, title: t.title, ...span(t), category: t.category, done: t.done, task: t }));
    const dow = parseDay(day).getDay();
    const routines =
        day < now
            ? []
            : d.routines
                  .filter((r) => r.time && r.since <= day && r.days.includes(dow) && !d.tasks.some((t) => t.routineId === r.id && t.date === day))
                  .map((r): Block => ({ key: r.id, title: r.title, ...span(r), category: r.category, done: false, routine: r }));
    return [...tasks, ...routines].sort((a, b) => a.start - b.start || b.end - a.end);
}

// 겹치는 일정은 나란히: lane 번째 칸 / 모두 lanes 칸. blocks 는 시작 순
export function lay(blocks: Block[]) {
    const out: (Block & { lane: number; lanes: number })[] = [];
    let group: typeof out = [];
    let ends: number[] = [];
    let groupEnd = -1;
    for (const b of blocks) {
        if (b.start >= groupEnd) {
            group = [];
            ends = [];
        }
        const free = ends.findIndex((e) => e <= b.start);
        const lane = free < 0 ? ends.length : free;
        ends[lane] = b.end;
        groupEnd = Math.max(...ends);
        const x = { ...b, lane, lanes: 1 };
        group.push(x);
        out.push(x);
        group.forEach((g) => (g.lanes = ends.length));
    }
    return out;
}

// from ~ to 사이에서 len 분이 들어가는 첫 빈 시간
export function freeSlot(blocks: { start: number; end: number }[], len: number, from: number, to: number) {
    let at = from;
    for (const b of [...blocks].sort((x, y) => x.start - y.start)) {
        if (b.start - at >= len) break;
        at = Math.max(at, b.end);
    }
    return at + len <= to ? at : null;
}

export interface TrayItem {
    key: string;
    title: string;
    sub?: string;
    min: number;
    task?: Task;
    lessonKey?: string;
}

// 아직 시간을 안 정한 것: 그날(오늘이면 밀린 것까지) 할 일 + 내 강의 계획의 그날 강의(오늘이면 밀린 강의 먼저)
export function trayOn(d: Data, day: string, now = today()): TrayItem[] {
    if (day < now) return [];
    const tasks = d.tasks
        .filter((t) => t.date && (t.date === day || (day === now && t.date < day)) && !t.done && !t.canceled && (!t.time || t.date < day))
        .map((t): TrayItem => ({ key: t.id, title: t.title, sub: t.category, min: t.planMin || 60, task: t }));
    const plan = d.settings.lecturePlan;
    const placed = new Set(d.tasks.filter((t) => t.lessonKey && !t.canceled).map((t) => t.lessonKey));
    const sch = plan && planSchedule(plan, d.lessons, now);
    const lessons = (sch ? [...(day === now ? sch.missed : []), ...(sch.days.find((x) => x.date === day)?.lessons ?? [])] : [])
        .filter((x) => !d.lessons[x.key] && !placed.has(x.key))
        .map((x): TrayItem => ({ key: x.key, title: x.title, sub: `${x.teacher} · ${x.course}`, min: x.min || 60, lessonKey: x.key }));
    return [...tasks, ...lessons];
}

export const roundUp = (min: number) => Math.ceil(min / 10) * 10;

// 빈 시간을 찾을 범위. 오늘은 지금부터
export function dayRange(d: Data, day: string, now = new Date(), nowDay = today()) {
    const from = d.settings.dayStart * 60;
    return { from: day === nowDay ? Math.max(from, roundUp(now.getHours() * 60 + now.getMinutes())) : from, to: d.settings.dayEnd * 60 };
}

export function place(d: Data, item: TrayItem, day: string, start: number, end: number, id: string) {
    const time = toHM(start);
    const endTime = end >= DAY ? '23:59' : toHM(end);
    const t = item.task && d.tasks.find((x) => x.id === item.task!.id);
    if (t) {
        if (t.date && t.date < day) t.moved = (t.moved ?? 0) + 1;
        Object.assign(t, { date: day, time, endTime });
    } else d.tasks.push({ id, title: item.title, date: day, time, endTime, planMin: item.min, category: '공부', lessonKey: item.lessonKey, done: false, createdAt: new Date().toISOString() });
}

// 남은 것을 빈 시간에 차례로 넣고, 넣은 개수를 돌려준다
export function placeAll(d: Data, day: string, range: { from: number; to: number }, newId: () => string, now = today()) {
    let n = 0;
    const full = new Set<string>();
    for (const item of trayOn(d, day, now)) {
        const len = roundUp(item.min);
        const blocks = blocksOn(d, day, now);
        const course = item.lessonKey?.split(':')[0];
        if (course && full.has(course)) continue; // 앞 강의가 안 들어갔으면 뒤 강의도 넣지 않는다
        // 같은 강좌는 앞 강의가 끝난 뒤에만
        const after = blocks.filter((b) => course && b.task?.lessonKey?.split(':')[0] === course).map((b) => b.end);
        const at = freeSlot(blocks, len, Math.max(range.from, ...after), range.to);
        if (at === null) {
            if (course) full.add(course);
            continue;
        }
        place(d, item, day, at, at + len, newId());
        n++;
    }
    return n;
}
