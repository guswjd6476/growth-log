import { useState } from 'react';
import { toggleLesson } from '../lib/actions';
import { addDays, daysBetween, fmtMin, shortDay, today, weekdayName } from '../lib/date';
import { COURSES, lectureDays, MAX_DAYS, monthsOf, MY_GOAL, periodOf, planRange, planSchedule, withDays, type PlanLesson } from '../lib/lecturePlan';
import { go } from '../lib/nav';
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
    const [from, to] = planRange(p);
    const len = p.start && p.end ? daysBetween(from, to) + 1 : 0;
    const error = !p.start || !p.end ? '기본 기간을 정해 주세요' : p.start > p.end ? '끝나는 날이 시작일보다 빨라요' : len > MAX_DAYS ? '기간은 모두 합쳐 1년까지 정할 수 있어요' : !p.courses.length ? '들을 강의를 골라 주세요' : '';
    const r = error ? null : lectureDays(p, done, today());
    const byMonth = r ? monthsOf(r.days[0]?.date ?? from, to).map((m) => ({ m, days: r.days.filter((d) => d.date.startsWith(m)) })) : [];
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
                        기본 시작일
                    </label>
                    <input id="lp-start" type="date" className={inputCls} value={p.start} onChange={(e) => set({ start: e.target.value })} />
                </div>
                <div>
                    <label className={label} htmlFor="lp-end">
                        기본 끝나는 날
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

            <div className={label}>꼭 들을 강의 (고르면 강의마다 기간을 정할 수 있어요)</div>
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
                                {p.courses.includes(l.id!) && <PeriodFields name={l.name} n={lessonsOf(l).filter((x) => !done[x.key]).length} value={periodOf(p, l.id!)} custom={!!p.targets?.[l.id!]} onChange={(v) => setTarget(l.id!, v)} />}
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
                        update((d) => {
                            d.settings.lecturePlan = withDays(p, d.lessons, today());
                            delete d.settings.planFrom; // 직접 고치면 메이트 계획을 그만 따라간다
                        });
                        onDone();
                    }}
                >
                    계획 세우기
                </Btn>
            </div>
        </Card>
    );
}

function PeriodFields({ name, n, value, custom, onChange }: { name: string; n: number; value: [string, string]; custom: boolean; onChange: (v?: [string, string]) => void }) {
    const cls = `${inputCls} !w-auto min-w-0 flex-1 !px-2 !py-1.5 text-[13px]`;
    const len = daysBetween(value[0], value[1]) + 1;
    return (
        <div className="pl-9 mt-1">
            <div className="flex items-center gap-1.5">
                <input type="date" aria-label={`${name} 목표 시작일`} className={cls} value={value[0]} onChange={(e) => e.target.value && onChange([e.target.value, value[1] < e.target.value ? e.target.value : value[1]])} />
                ~
                <input type="date" aria-label={`${name} 목표 끝나는 날`} className={cls} value={value[1]} onChange={(e) => e.target.value && onChange([value[0] > e.target.value ? e.target.value : value[0], e.target.value])} />
            </div>
            <p className="flex justify-between text-[12px] text-[#8b95a1] mt-1">
                {len > 0 && (
                    <span>
                        {len}일 · 하루 약 {Math.round((n / len) * 10) / 10}강
                    </span>
                )}
                {custom && (
                    <button type="button" className="underline" onClick={() => onChange(undefined)}>
                        기본 기간으로
                    </button>
                )}
            </p>
        </div>
    );
}

function LessonRow({ x, note }: { x: PlanLesson; note?: string }) {
    const on = !!useData().lessons[x.key];
    return (
        <li className="flex items-start gap-3 py-2">
            <Check on={on} onClick={() => toggleLesson(x.key)} label={`${x.course} ${x.title}`} />
            <div className="min-w-0 flex-1">
                <div className={`text-[15px] ${on ? 'line-through text-[#b0b8c1]' : ''}`}>{x.title}</div>
                <div className="text-[12px] text-[#8b95a1]">
                    {x.teacher} · {x.course}
                </div>
            </div>
            <span className="shrink-0 text-right text-[13px] text-[#8b95a1]">
                {fmtMin(x.min)}
                {note && <span className="block text-[12px] text-[#e42939]">{note}</span>}
            </span>
        </li>
    );
}

// 오늘 화면: 못 들은 강의가 남아 있으면 알려 준다
export function MissedLectures() {
    const data = useData();
    const p = data.settings.lecturePlan;
    const missed = p ? planSchedule(p, data.lessons, today()).missed : [];
    if (!missed.length) return null;
    return (
        <Card title={`밀린 강의 ${missed.length}강`} extra={<button type="button" className="text-sm text-brand font-semibold" onClick={() => go('curriculum')}>모두 보기</button>}>
            <ul>
                {missed.slice(0, 3).map((x) => (
                    <LessonRow key={x.key} x={x} note={`${shortDay(x.date)} 몫`} />
                ))}
            </ul>
        </Card>
    );
}

export function LecturePlanCard() {
    const data = useData();
    // 목록에서 빠진 강사의 강좌는 계획에서도 뺀다
    const saved = data.settings.lecturePlan;
    const p = saved && { ...saved, courses: saved.courses.filter((id) => COURSES.some((c) => c.l.id === id)) };
    const [edit, setEdit] = useState(false);
    const from = data.settings.planFrom;
    const [show, setShow] = useState(7);
    const [showMissed, setShowMissed] = useState(false);
    if (!p?.courses.length || edit) return <PlanForm init={p} onDone={() => setEdit(false)} />;

    const { days, missed, left } = planSchedule(p, data.lessons, today());
    const over = planRange(p)[1] < today();
    return (
        <Card title="내 강의 계획" extra={<Chip onClick={() => setEdit(true)}>바꾸기</Chip>}>
            <p className="text-[14px] text-[#6b7684] dark:text-[#9aa1aa]">
                {shortDay(planRange(p)[0])} ~ {shortDay(planRange(p)[1])}
                {p.busy.length > 0 && ` · 바쁜 날 ${[1, 2, 3, 4, 5, 6, 0].filter((i) => p.busy.includes(i)).map((i) => WEEK[i]).join('·')}`}
            </p>
            {from && (
                <p className="flex items-center justify-between gap-2 text-[13px] text-[#8b95a1] mt-1">
                    {from.name}님 계획과 같이 바뀌어요. 진도는 각자 체크하고, 직접 바꾸면 따로 하게 돼요.
                    <button type="button" className="shrink-0 underline" onClick={() => update((d) => void delete d.settings.planFrom)}>
                        따로 하기
                    </button>
                </p>
            )}
            {left > 0 && <p className="text-[13px] font-semibold text-[#e42939] mt-1">{left}강은 들을 날짜가 없어요. 바꾸기에서 기간을 늘려 주세요</p>}
            {!days.length && !left && !missed.length && <Empty>고른 강의를 다 들었어요</Empty>}
            {missed.length > 0 && (
                <section className="mt-5">
                    <h3 className="flex items-center gap-2 text-[14px] font-bold text-[#e42939]">
                        밀린 강의 {missed.length}강
                        {!over && (
                            <button type="button" className="ml-auto text-[13px] font-semibold text-brand" onClick={() => update((d) => void (d.settings.lecturePlan = withDays(d.settings.lecturePlan!, d.lessons, today())))}>
                                남은 날에 다시 나누기
                            </button>
                        )}
                    </h3>
                    <ul>
                        {missed.slice(0, showMissed ? undefined : 5).map((x) => (
                            <LessonRow key={x.key} x={x} note={`${shortDay(x.date)} 몫`} />
                        ))}
                    </ul>
                    {missed.length > 5 && !showMissed && (
                        <Btn kind="ghost" small className="w-full" onClick={() => setShowMissed(true)}>
                            {missed.length - 5}강 더 보기
                        </Btn>
                    )}
                </section>
            )}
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
                            <LessonRow key={x.key} x={x} />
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
