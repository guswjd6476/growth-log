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

// 2026-11-30 에 정한 목표. 강좌마다 들을 달
export const MY_GOAL: Pick<LecturePlan, 'start' | 'end' | 'courses'> & { targets: Record<string, [string, string]> } = (() => {
    const dec = ['52402', '52403', '47328', '58349', '58213', '58445', '60732'];
    const targets: Record<string, [string, string]> = { 54079: ['2027-01', '2027-01'], 54647: ['2027-01', '2027-02'], 55215: ['2027-02', '2027-02'] };
    for (const id of dec) targets[id] = ['2026-12', '2026-12'];
    return { start: '2026-12-01', end: '2027-02-28', courses: [...dec, '54079', '54647', '55215'], targets };
})();

// 시작일~끝나는 날에 걸친 달들
export function monthsOf(start: string, end: string) {
    const out: string[] = [];
    for (let m = monthKey(start); m <= monthKey(end) && out.length <= 13; m = monthKey(addDays(`${m}-28`, 4))) out.push(m);
    return out;
}

interface Item {
    lesson: PlanLesson;
    open: string;
    due: number; // 같은 달 안에서의 순서. 강좌들이 섞여 나란히 나가게 함
    today: boolean;
}

// 남은 강의를 남은 날에 나눈다. 매일 다시 계산하므로 밀린 강의는 뒤 날짜로 흩어지고, 오늘 들은 강의는 오늘 칸에 남는다
export function lectureDays(p: LecturePlan, done: Record<string, string>, day: string) {
    const first = day > p.start ? day : p.start;
    const total = daysBetween(first, p.end) + 1;
    const days = Array.from({ length: Math.max(0, Math.min(total, MAX_DAYS)) }, (_, i) => addDays(first, i));
    const last = days.at(-1) ?? first;
    let left = 0;
    const byMonth = new Map<string, Item[]>(monthsOf(first, last).map((m) => [m, []]));
    const clamp = (m: string) => (m < monthKey(first) ? monthKey(first) : m > monthKey(last) ? monthKey(last) : m);

    for (const { t, l } of COURSES.filter((c) => p.courses.includes(c.l.id!))) {
        const all = lessonsIn(l);
        const rest = all.map((x, i) => ({ x, i })).filter(({ x }) => !done[x.key] || done[x.key] === first);
        const open = l.open && l.open > first ? l.open : first;
        if (open > last || !days.length) {
            left += rest.length;
            continue;
        }
        const target = p.targets?.[l.id!];
        const months = target && monthsOf(`${target[0]}-01`, `${target[1]}-01`);
        const from = daysBetween(first, open);
        const groups = new Map<string, typeof rest>();
        rest.forEach((r, k) => {
            // 목표 달이 있으면 강좌 전체를 달 수로 똑같이 나눈 몫(지난달 몫은 이번 달로), 없으면 남은 날에 고르게
            const m = months?.length ? clamp(months[Math.floor((r.i * months.length) / all.length)]) : monthKey(days[Math.floor(from + ((days.length - from) * (k + 0.5)) / rest.length)]);
            const key = done[r.x.key] ? monthKey(first) : m < monthKey(open) ? monthKey(open) : m;
            groups.set(key, [...(groups.get(key) ?? []), r]);
        });
        for (const [m, list] of groups)
            list.forEach(({ x }, k) => byMonth.get(m)!.push({ lesson: { key: x.key, title: x.title, min: x.min, course: l.name, teacher: t.name }, open, due: (k + 0.5) / list.length, today: !!done[x.key] }));
    }

    const out = [...byMonth].flatMap(([m, pool]) => spread(days.filter((d) => monthKey(d) === m), pool, p));
    return { days: out, left };
}

// 한 달치 강의를 그달 날짜에 나눈다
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
