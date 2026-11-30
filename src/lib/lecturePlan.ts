import { addDays, daysBetween, parseDay } from './date';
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

// 남은 강의를 남은 날에 나눈다. 매일 다시 계산하므로 밀린 강의는 뒤 날짜로 흩어지고, 오늘 들은 강의는 오늘 칸에 남는다
export function lectureDays(p: LecturePlan, done: Record<string, string>, day: string) {
    const first = day > p.start ? day : p.start;
    const total = daysBetween(first, p.end) + 1;
    const days = Array.from({ length: Math.max(0, Math.min(total, MAX_DAYS)) }, (_, i) => addDays(first, i));
    const last = days.at(-1) ?? first;
    let left = 0;
    const pool = COURSES.filter((c) => p.courses.includes(c.l.id!)).flatMap(({ t, l }) => {
        const rest = lessonsIn(l).filter((x) => !done[x.key] || done[x.key] === first);
        const open = l.open && l.open > first ? l.open : first;
        if (open > last || !days.length) {
            left += rest.length;
            return [];
        }
        const from = daysBetween(first, open);
        // due: 이 강좌를 기간 전체에 고르게 펼쳤을 때 들을 때. 여러 강좌가 섞여 나란히 나간다
        return rest.map((x, i) => ({ lesson: { key: x.key, title: x.title, min: x.min, course: l.name, teacher: t.name } as PlanLesson, open, due: from + ((days.length - from) * (i + 0.5)) / rest.length, today: !!done[x.key] }));
    });
    pool.sort((a, b) => Number(b.today) - Number(a.today) || a.due - b.due);

    let busyLeft = days.filter((d) => isBusy(p, d)).length;
    let freeLeft = days.length - busyLeft;
    const out = days.map((date) => {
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
    return { days: out, left: left + pool.length };
}
