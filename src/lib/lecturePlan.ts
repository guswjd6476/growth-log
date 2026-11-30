import { addDays, daysBetween, monthKey, parseDay } from './date';
import { lessonsOf, TEACHERS, type Lecture } from '../data/lectures';
import type { LecturePlan } from './types';

export const MAX_DAYS = 366;

// 강의 수가 공개된 강좌만 계획에 넣을 수 있다
export const COURSES = TEACHERS.flatMap((t) => [...t.now, ...t.mar, ...t.after].filter((l) => l.id && l.n).map((l) => ({ t, l })));

const isBusy = (p: LecturePlan, day: string) => p.busy.includes(parseDay(day).getDay());

export interface PlanLesson {
    key: string;
    title: string;
    min: number;
    course: string;
    teacher: string;
}
const lessonsIn = (l: Lecture) => lessonsOf(l).map((x) => ({ ...x, min: x.min ?? l.min ?? 0 }));

// 2026-11-30 에 정한 목표. 강좌마다 들을 기간
export const MY_GOAL: Pick<LecturePlan, 'start' | 'end' | 'courses'> & { targets: Record<string, [string, string]> } = (() => {
    const dec = ['52402', '52403', '47328', '58349', '58213', '58445', '60732'];
    const targets: Record<string, [string, string]> = { 54079: ['2027-01-01', '2027-01-31'], 54647: ['2027-01-01', '2027-02-28'], 55215: ['2027-02-01', '2027-02-28'] };
    for (const id of dec) targets[id] = ['2026-12-01', '2026-12-31'];
    return { start: '2026-12-01', end: '2027-02-28', courses: [...dec, '54079', '54647', '55215'], targets };
})();

// 시작일~끝나는 날에 걸친 달들
export function monthsOf(start: string, end: string) {
    const out: string[] = [];
    for (let m = monthKey(start); m <= monthKey(end) && out.length <= 13; m = monthKey(addDays(`${m}-28`, 4))) out.push(m);
    return out;
}

// 강좌의 목표 기간. 달로 저장된 예전 목표는 그 달의 첫날~마지막 날로
export function periodOf(p: LecturePlan, id: string): [string, string] {
    const t = p.targets?.[id];
    if (!t) return [p.start, p.end];
    return [t[0].length === 7 ? `${t[0]}-01` : t[0], t[1].length === 7 ? addDays(`${monthKey(addDays(`${t[1]}-28`, 4))}-01`, -1) : t[1]];
}

// 고른 강의들의 가장 이른 시작일과 가장 늦은 끝나는 날
export function planRange(p: LecturePlan): [string, string] {
    const all = p.courses.map((id) => periodOf(p, id));
    if (!all.length) return [p.start, p.end];
    return [all.map((x) => x[0]).sort()[0], all.map((x) => x[1]).sort().at(-1)!];
}

const isDay = (x: unknown): x is string => typeof x === 'string' && /^20\d\d-\d\d-\d\d$/.test(x) && addDays(x, 0) === x;

// 메이트가 올린 계획은 믿을 수 없으니 검사하고 칸 순서를 맞춘다 (서버를 거치면 순서가 바뀌므로 비교도 이 결과로). 못 쓰면 null
export function cleanPlan(raw: unknown): LecturePlan | null {
    const x = raw as LecturePlan | null | undefined;
    if (!x || !isDay(x.start) || !isDay(x.end) || x.start > x.end || !Array.isArray(x.courses)) return null;
    const courses = COURSES.map((c) => c.l.id!).filter((id) => x.courses.includes(id));
    if (!courses.length) return null;
    const targets: Record<string, [string, string]> = {};
    for (const id of courses) {
        const t = x.targets?.[id];
        if (!Array.isArray(t) || typeof t[0] !== 'string' || typeof t[1] !== 'string') continue;
        const [a, b] = periodOf(x, id);
        if (isDay(a) && isDay(b) && a <= b) targets[id] = [a, b];
    }
    const busyMin = Number.isInteger(x.busyMin) ? Math.max(0, Math.min(20, x.busyMin)) : 1;
    const busy = [0, 1, 2, 3, 4, 5, 6].filter((i) => Array.isArray(x.busy) && x.busy.includes(i));
    const p: LecturePlan = { start: x.start, end: x.end, courses, targets, busy, busyMin };
    const [from, to] = planRange(p);
    return daysBetween(from, to) < MAX_DAYS ? p : null;
}

// 따라가는 메이트의 계획이 내 것과 다르면 새 계획, 같거나 못 쓰면 null
export function newerPlan(mine: LecturePlan | undefined, raw: unknown) {
    const p = cleanPlan(raw);
    return p && JSON.stringify(p) !== JSON.stringify(cleanPlan(mine)) ? p : null;
}

const CATCH_UP = 7; // 목표 기간이 지난 강의를 몰아 들을 날 수

interface Item {
    lesson: PlanLesson;
    open: string;
    due: number; // 들을 날(소수). 강좌들이 섞여 나란히 나가게 함
    today: boolean;
}

// 강좌마다 남은 강의를 그 강좌의 남은 기간에 고르게 나눈다. 매일 다시 계산하므로 밀리면 뒤 날짜로 흩어지고, 오늘 들은 강의는 오늘 칸에 남는다
export function lectureDays(p: LecturePlan, done: Record<string, string>, day: string) {
    const [start, end] = planRange(p);
    const first = day > start ? day : start;
    const days = Array.from({ length: Math.max(0, Math.min(daysBetween(first, end) + 1, MAX_DAYS)) }, (_, i) => addDays(first, i));
    let left = 0;

    const courses = COURSES.filter((c) => p.courses.includes(c.l.id!)).flatMap(({ t, l }) => {
        const rest = lessonsIn(l).filter((x) => !done[x.key] || done[x.key] === first);
        const [a, b] = periodOf(p, l.id!);
        const late = b < first;
        const to = late ? addDays(first, CATCH_UP - 1) : b;
        const from = [a, l.open ?? first, first].sort().at(-1)!;
        const win = days.filter((d) => d >= from && d <= to);
        if (!win.length) {
            left += rest.length;
            return [];
        }
        return [{ t, l, rest, win, open: l.open && l.open > first ? l.open : first }];
    });

    // 바쁜 날 몫: 하루 평균보다 최소 강의 수가 적은 만큼 덜 배정
    const perDay = courses.reduce((s, c) => s + c.rest.length / c.win.length, 0);
    const busyWeight = perDay ? Math.min(1, p.busyMin / perDay) : 1;
    // 강좌가 시작하거나 끝나는 날마다 구간을 끊는다. 한 구간 안에서는 모든 강좌가 구간 내내 이어짐
    const cuts = new Set(courses.flatMap((c) => [c.win[0], addDays(c.win.at(-1)!, 1)]));
    const segs: { days: string[]; pool: Item[] }[] = [];
    const segOf = new Map<string, Item[]>();
    for (const d of days) {
        if (!segs.length || cuts.has(d)) segs.push({ days: [], pool: [] });
        segs.at(-1)!.days.push(d);
        segOf.set(d, segs.at(-1)!.pool);
    }

    for (const { t, l, rest, win, open } of courses) {
        let sum = 0;
        let ends = win.map((d) => (sum += isBusy(p, d) ? busyWeight : 1));
        if (!sum) {
            sum = win.length; // 쉬는 날뿐인 기간이면 그냥 고르게
            ends = win.map((_, i) => i + 1);
        }
        const offset = daysBetween(first, win[0]);
        rest.forEach((x, k) => {
            const at = (sum * (k + 0.5)) / rest.length;
            const i = ends.findIndex((e) => at < e);
            const item = { lesson: { key: x.key, title: x.title, min: x.min, course: l.name, teacher: t.name }, open, due: offset + i + (at - (ends[i - 1] ?? 0)) / (ends[i] - (ends[i - 1] ?? 0)), today: !!done[x.key] };
            (item.today ? segs[0].pool : segOf.get(win[i])!).push(item);
        });
    }
    return { days: segs.flatMap((s) => spread(s.days, s.pool, p)), left };
}

// 한 구간의 강의를 그 구간 날짜에 나눈다
function spread(days: string[], pool: Item[], p: LecturePlan) {
    pool.sort((a, b) => Number(b.today) - Number(a.today) || a.due - b.due);
    let busyLeft = days.filter((d) => isBusy(p, d)).length;
    let freeLeft = days.length - busyLeft;
    return days.map((date) => {
        const busy = isBusy(p, date);
        // 바쁜 날은 최소 강의 수까지만. 고르게 나눈 몫이 그보다 적으면 그만큼만
        const busyQ = Math.min(p.busyMin, Math.floor(pool.length / (busyLeft + freeLeft)));
        const quota = !freeLeft ? Math.ceil(pool.length / busyLeft) : busy ? busyQ : Math.ceil((pool.length - busyQ * busyLeft) / freeLeft);
        if (busy) busyLeft--;
        else freeLeft--;
        const lessons: PlanLesson[] = [];
        for (let i = 0; i < pool.length; ) {
            const x = pool[i];
            if (x.today || (lessons.length < quota && x.open <= date)) {
                lessons.push(x.lesson);
                pool.splice(i, 1);
            } else i++;
        }
        return { date, busy, lessons };
    });
}
