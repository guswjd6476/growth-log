import { useState } from 'react';
import { toggleLesson } from '../lib/actions';
import { addDays, daysBetween, fmtMin, shortDay, today, weekdayName } from '../lib/date';
import { COURSES, lectureDays, MAX_DAYS, monthsOf, MY_GOAL } from '../lib/lecturePlan';
import { update, useData } from '../lib/store';
import type { LecturePlan } from '../lib/types';
import { lessonsOf, TEACHERS } from '../data/lectures';
import { Check } from './items';
import { Badge, Btn, Card, Chip, Empty, inputCls, label } from './ui';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

function PlanForm({ init, onDone }: { init?: LecturePlan; onDone: () => void }) {
    const done = useData().lessons;
    const [p, setP] = useState<LecturePlan>(init ?? { start: today(), end: addDays(today(), 30), courses: [], busy: [], busyMin: 1 });
    const set = (x: Partial<LecturePlan>) => setP({ ...p, ...x });
    const len = p.start && p.end ? daysBetween(p.start, p.end) + 1 : 0;
    const error = !p.start || !p.end ? '기간을 정해 주세요' : len < 1 ? '끝나는 날이 시작일보다 빨라요' : len > MAX_DAYS ? '기간은 1년까지 정할 수 있어요' : !p.courses.length ? '들을 강의를 골라 주세요' : '';
    const r = error ? null : lectureDays(p, done, today());
    const months = len > 0 && len <= MAX_DAYS ? monthsOf(p.start, p.end) : [];
    const byMonth = r ? monthsOf(r.days[0]?.date ?? p.start, p.end).map((m) => ({ m, days: r.days.filter((d) => d.date.startsWith(m)) })) : [];
    const setTarget = (id: string, v?: [string, string]) => {
        const targets = { ...p.targets };
        if (v) targets[id] = v;
        else delete targets[id];
        set({ targets });
    };

    return (
        <Card title="내 강의 계획">
            <Btn kind="soft" className="w-full" onClick={() => set(MY_GOAL)}>
                12~2월 내 목표로 채우기
            </Btn>
            <div className="grid grid-cols-2 gap-2">
                <div>
                    <label className={label} htmlFor="lp-start">
                        시작일
                    </label>
                    <input id="lp-start" type="date" className={inputCls} value={p.start} onChange={(e) => set({ start: e.target.value })} />
                </div>
                <div>
                    <label className={label} htmlFor="lp-end">
                        끝나는 날
                    </label>
                    <input id="lp-end" type="date" className={inputCls} value={p.end} onChange={(e) => set({ end: e.target.value })} />
                </div>
            </div>

            <div className={label}>바쁜 요일 (최소만 들어요)</div>
            <div className="flex gap-1">
                {[1, 2, 3, 4, 5, 6, 0].map((i) => (
                    <button
                        key={i}
                        type="button"
                        aria-pressed={p.busy.includes(i)}
                        onClick={() => set({ busy: toggle(p.busy, i) })}
                        className={`flex-1 py-2 rounded-xl text-[14px] font-semibold ${p.busy.includes(i) ? 'bg-brand text-white' : 'bg-[#f2f4f6] dark:bg-[#26292e] text-[#8b95a1]'}`}
                    >
                        {WEEK[i]}
                    </button>
                ))}
            </div>
            {p.busy.length > 0 && (
                <>
                    <label className={label} htmlFor="lp-min">
                        바쁜 날 최소 강의 수 (0이면 쉬는 날)
                    </label>
                    <input id="lp-min" type="number" inputMode="numeric" min={0} max={20} className={inputCls} value={p.busyMin} onChange={(e) => set({ busyMin: Math.max(0, Math.min(20, Math.floor(Number(e.target.value)) || 0)) })} />
                </>
            )}

            <div className={label}>꼭 들을 강의</div>
            {TEACHERS.map((t) => (
                <section key={t.name} className="mb-3">
                    <h3 className="text-[14px] font-bold text-brand mt-2">
                        {t.subject} {t.name}
                    </h3>
                    <ul>
                        {COURSES.filter((c) => c.t === t).map(({ l }) => (
                            <li key={l.id} className="py-1.5">
                                <div className="flex items-start gap-3">
                                <Check on={p.courses.includes(l.id!)} onClick={() => set({ courses: toggle(p.courses, l.id!) })} label={l.name} />
                                <span className="flex-1 text-[15px]">
                                    {l.name}
                                    {l.open && l.open > today() && <span className="text-[13px] text-[#8b95a1]"> {shortDay(l.open)} 개강</span>}
                                </span>
                                <span className="shrink-0 text-[13px] text-[#8b95a1]">{lessonsOf(l).filter((x) => !done[x.key]).length}강 남음</span>
                                </div>
                                {p.courses.includes(l.id!) && months.length > 1 && <TargetSelect name={l.name} months={months} value={p.targets?.[l.id!]} onChange={(v) => setTarget(l.id!, v)} />}
                            </li>
                        ))}
                    </ul>
                </section>
            ))}

            <p role="status" className="text-[14px] text-[#6b7684] dark:text-[#9aa1aa] mt-3">
                {error ||
                    (r!.days.length
                        ? `${r!.days.length}일 동안 ${r!.days.reduce((s, d) => s + d.lessons.length, 0)}강`
                        : '이미 지난 기간이에요')}
                {r && r.days.length > 0 && r.left > 0 && ` · ${r.left}강은 기간 안에 개강하지 않아요`}
            </p>
            <ul className="text-[14px] mt-1">
                {byMonth.map(({ m, days }) => {
                    const most = (busy: boolean) => Math.max(0, ...days.filter((d) => d.busy === busy).map((d) => d.lessons.length));
                    const min = days.flatMap((d) => d.lessons).reduce((s, x) => s + x.min, 0);
                    return (
                        <li key={m}>
                            <b>{Number(m.slice(5))}월</b> {days.reduce((s, d) => s + d.lessons.length, 0)}강 · 하루 평균 {fmtMin(min / Math.max(1, days.length))} · 최대 {most(false)}강{p.busy.length > 0 && ` (바쁜 날 ${most(true)}강)`}
                        </li>
                    );
                })}
            </ul>
            <div className="flex gap-2 mt-3">
                {init && (
                    <Btn kind="ghost" className="flex-1" onClick={onDone}>
                        그만두기
                    </Btn>
                )}
                <Btn
                    className="flex-1"
                    disabled={!r?.days.length}
                    onClick={() => {
                        update((d) => void (d.settings.lecturePlan = p));
                        onDone();
                    }}
                >
                    계획 세우기
                </Btn>
            </div>
        </Card>
    );
}

function TargetSelect({ name, months, value, onChange }: { name: string; months: string[]; value?: [string, string]; onChange: (v?: [string, string]) => void }) {
    const opt = (m: string) => (
        <option key={m} value={m}>
            {Number(m.slice(5))}월
        </option>
    );
    const cls = `${inputCls} !w-auto !py-1 text-[13px]`;
    const list = [...new Set([...months, ...(value ?? [])])].sort(); // 기간 밖으로 밀려난 목표도 보이게
    return (
        <div className="flex items-center gap-2 pl-9 mt-1 text-[13px]">
            <select aria-label={`${name} 시작 달`} className={cls} value={value?.[0] ?? ''} onChange={(e) => onChange(e.target.value ? [e.target.value, value && value[1] > e.target.value ? value[1] : e.target.value] : undefined)}>
                <option value="">기간 전체</option>
                {list.map(opt)}
            </select>
            {value && (
                <>
                    ~
                    <select aria-label={`${name} 끝 달`} className={cls} value={value[1]} onChange={(e) => onChange([value[0], e.target.value])}>
                        {list.filter((m) => m >= value[0]).map(opt)}
                    </select>
                </>
            )}
        </div>
    );
}

export function LecturePlanCard() {
    const data = useData();
    // 목록에서 빠진 강사의 강좌는 계획에서도 뺀다
    const saved = data.settings.lecturePlan;
    const p = saved && { ...saved, courses: saved.courses.filter((id) => COURSES.some((c) => c.l.id === id)) };
    const [edit, setEdit] = useState(false);
    const [show, setShow] = useState(7);
    if (!p?.courses.length || edit) return <PlanForm init={p} onDone={() => setEdit(false)} />;

    const r = lectureDays(p, data.lessons, today());
    const left = r.left;
    const days = r.days.some((d) => d.lessons.length) ? r.days : [];
    return (
        <Card title="내 강의 계획" extra={<Chip onClick={() => setEdit(true)}>바꾸기</Chip>}>
            <p className="text-[14px] text-[#6b7684] dark:text-[#9aa1aa]">
                {shortDay(p.start)} ~ {shortDay(p.end)}
                {p.busy.length > 0 && ` · 바쁜 날 ${[1, 2, 3, 4, 5, 6, 0].filter((i) => p.busy.includes(i)).map((i) => WEEK[i]).join('·')}`}
            </p>
            {left > 0 && <p className="text-[13px] font-semibold text-[#e42939] mt-1">{r.days.length ? `${left}강은 기간 안에 개강하지 않아요` : `기간이 끝났고 ${left}강이 남았어요`}</p>}
            {!days.length && !left && <Empty>고른 강의를 다 들었어요</Empty>}
            {days.slice(0, show).map((d) => (
                <section key={d.date} className="mt-5">
                    <h3 className="flex items-center gap-2 text-[14px] font-bold">
                        {d.date === today() ? '오늘' : `${shortDay(d.date)}(${weekdayName(d.date)})`}
                        {d.busy && <Badge>바쁜 날</Badge>}
                        <span className="ml-auto font-normal text-[13px] text-[#8b95a1]">
                            {d.lessons.length}강 · {fmtMin(d.lessons.reduce((s, x) => s + x.min, 0))}
                        </span>
                    </h3>
                    <ul>
                        {d.lessons.map((x) => (
                            <li key={x.key} className="flex items-start gap-3 py-2">
                                <Check on={!!data.lessons[x.key]} onClick={() => toggleLesson(x.key)} label={`${x.course} ${x.title}`} />
                                <div className="min-w-0 flex-1">
                                    <div className={`text-[15px] ${data.lessons[x.key] ? 'line-through text-[#b0b8c1]' : ''}`}>{x.title}</div>
                                    <div className="text-[12px] text-[#8b95a1]">
                                        {x.teacher} · {x.course}
                                    </div>
                                </div>
                                <span className="shrink-0 text-[13px] text-[#8b95a1]">{fmtMin(x.min)}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
            {days.length > show && (
                <Btn kind="ghost" small className="w-full mt-3" onClick={() => setShow(show + 14)}>
                    더 보기
                </Btn>
            )}
        </Card>
    );
}
