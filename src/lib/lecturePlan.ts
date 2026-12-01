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

// 2026-11-30 에 시작하던 계획을 12/1 시작으로. 그날 몫도 12/1 로 옮긴다. 바꿀 게 없으면 같은 객체
// shortcut: 한 번 쓰는 변환, 모든 기기가 새 버전을 열고 나면 지우기
export function moveStart(p: LecturePlan): LecturePlan {
    const OLD = '2026-11-30';
    const NEW = '2026-12-01';
    const move = (d: string) => (d === OLD ? NEW : d);
    const targets = Object.entries(p.targets ?? {});
    if (p.start !== OLD && !targets.some(([, [a]]) => a === OLD) && !p.days?.[OLD]) return p;
    const out: LecturePlan = { ...p, start: move(p.start), end: p.start === OLD ? move(p.end) : p.end };
    if (p.targets) out.targets = Object.fromEntries(targets.map(([id, [a, b]]) => [id, [move(a), a === OLD ? move(b) : b]]));
    if (p.days?.[OLD]) {
        const { [OLD]: old, ...rest } = p.days;
        out.days = { ...rest, [NEW]: [...old, ...(rest[NEW] ?? [])] };
    }
    return out;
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
    const p = moveStart({ start: x.start, end: x.end, courses, targets, busy, busyMin });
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

// 강좌마다 남은 강의를 그 강좌의 남은 기간에 고르게 나눈다. 오늘 들은 강의는 오늘 칸에 남는다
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

// 남은 강의를 day 부터 나눠 날짜를 고정한다
export const withDays = (p: LecturePlan, done: Record<string, string>, day: string): LecturePlan => ({
    ...p,
    days: Object.fromEntries(lectureDays(p, done, day).days.filter((d) => d.lessons.length).map((d) => [d.date, d.lessons.map((x) => x.key)])),
});

// 고정한 날짜대로: 오늘부터의 강의, 지난 날짜에 못 들은 강의(missed), 날짜를 못 받은 강의 수(left)
export function planSchedule(p: LecturePlan, done: Record<string, string>, day: string) {
    const fixed = p.days ?? withDays(p, done, day).days!;
    const lessons = new Map<string, PlanLesson>();
    for (const { t, l } of COURSES.filter((c) => p.courses.includes(c.l.id!)))
        for (const x of lessonsIn(l)) lessons.set(x.key, { key: x.key, title: x.title, min: x.min, course: l.name, teacher: t.name });

    const missed: (PlanLesson & { date: string })[] = [];
    const days: { date: string; busy: boolean; lessons: PlanLesson[] }[] = [];
    const todays = new Set<string>(); // 오늘 칸: 오늘 몫 + 오늘 들은 것(밀린 것·앞당긴 것 포함)
    const dated = new Set<string>();
    for (const [date, keys] of Object.entries(fixed).sort(([a], [b]) => a.localeCompare(b))) {
        const list = keys.filter((k) => lessons.has(k) && !dated.has(k));
        list.forEach((k) => dated.add(k));
        const open = list.filter((k) => !done[k]);
        if (date < day) open.forEach((k) => missed.push({ ...lessons.get(k)!, date }));
        else if (date === day) open.concat(list.filter((k) => done[k] === day)).sort((a, b) => list.indexOf(a) - list.indexOf(b)).forEach((k) => todays.add(k));
        else if (open.length) days.push({ date, busy: isBusy(p, date), lessons: open.map((k) => lessons.get(k)!) });
    }
    for (const k of lessons.keys()) if (done[k] === day) todays.add(k);
    if (todays.size) days.unshift({ date: day, busy: isBusy(p, day), lessons: [...todays].map((k) => lessons.get(k)!) });
    const left = [...lessons.keys()].filter((k) => !done[k] && !dated.has(k)).length;
    return { days, missed, left };
}

// 강좌별로 묶는다. 강좌는 강사 목록 순서, 강좌 안에서는 받은 순서
export function byCourse<T extends PlanLesson>(lessons: T[]) {
    const groups = COURSES.map(({ t, l }) => ({ id: l.id!, t, l, lessons: lessons.filter((x) => x.key.startsWith(`${l.id}:`)) }));
    return groups.filter((g) => g.lessons.length);
}

// 메이트에게 보일 진도: 강좌마다 들은 강의 수와 밀린 강의 수
export interface PlanProgress {
    courses: Record<string, number>;
    missed: number;
}
export function planProgress(p: LecturePlan, done: Record<string, string>, day: string): PlanProgress {
    const courses = COURSES.filter((c) => p.courses.includes(c.l.id!)).map(({ l }) => [l.id!, lessonsOf(l).filter((x) => done[x.key]).length] as const);
    return { courses: Object.fromEntries(courses), missed: planSchedule(p, done, day).missed.length };
}

const count = (x: unknown, max: number) => (typeof x === 'number' && x > 0 ? Math.min(Math.floor(x), max) : 0);

// 메이트가 올린 진도도 믿을 수 없으니 숫자만 꺼낸다
export function readProgress(raw: unknown) {
    const x = raw as PlanProgress | null | undefined;
    if (!x || typeof x !== 'object' || !x.courses || typeof x.courses !== 'object') return null;
    const courses = COURSES.filter((c) => Object.hasOwn(x.courses, c.l.id!)).map(({ t, l }) => {
        const total = lessonsOf(l).length;
        return { id: l.id!, name: l.name, teacher: t.name, total, done: count(x.courses[l.id!], total) };
    });
    if (!courses.length) return null;
    const sum = (k: 'done' | 'total') => courses.reduce((s, c) => s + c[k], 0);
    return { courses, done: sum('done'), total: sum('total'), missed: count(x.missed, 9999) };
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
