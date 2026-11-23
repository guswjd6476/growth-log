import { useState } from 'react';
import { update, useData } from '../lib/store';
import { addDays, fmtMin, shortDay, today, weekdayName } from '../lib/date';
import { applyCurriculum, CURRICULA, dayPlan } from '../lib/curriculum';
import type { Curriculum } from '../lib/types';
import { Bar, Btn, Card, Chip, Empty, inputCls, label, PageTitle } from '../components/ui';

const DAYS: Curriculum['days'][] = [100, 150];

export default function CurriculumPage() {
    const data = useData();
    const cur = data.settings.curriculum;
    const [pick, setPick] = useState<Curriculum['days']>(150);
    const [start, setStart] = useState(addDays(today(), 1));
    const [tomorrow, setTomorrow] = useState(false);
    const [msg, setMsg] = useState('');

    const save = (next: Curriculum) => update((d) => void (d.settings.curriculum = next));
    const apply = (from: string, count: number) => {
        if (!cur) return;
        let added = 0;
        update((d) => void (added = applyCurriculum(d, cur, from, count)));
        setMsg(added ? `할 일 ${added}개와 과목별 계획을 넣었어요` : '이미 들어 있어서 계획만 최신으로 맞췄어요');
    };

    if (!cur)
        return (
            <>
                <PageTitle sub="현우진·강민철·김지영·이다지">기본기 커리큘럼</PageTitle>
                <Card title="플랜 고르기">
                    <div className="flex gap-2">
                        {DAYS.map((x) => (
                            <Chip key={x} active={pick === x} onClick={() => setPick(x)}>
                                {x}일
                            </Chip>
                        ))}
                    </div>
                    <p className="text-[14px] text-[#6b7684] dark:text-[#9aa1aa] mt-3">{CURRICULA[pick].goal}</p>
                    <label className={label} htmlFor="cur-start">
                        시작일
                    </label>
                    <input id="cur-start" type="date" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} />
                    <Btn className="w-full mt-4" disabled={!start} onClick={() => save({ days: pick, start })}>
                        시작하기
                    </Btn>
                </Card>
            </>
        );

    const day = tomorrow ? addDays(today(), 1) : today();
    const plan = dayPlan(cur, day);
    const c = CURRICULA[cur.days];
    const nowN = Math.max(0, Math.min(cur.days, dayPlan(cur, today())?.n ?? (today() < cur.start ? 0 : cur.days)));
    const total = plan?.items.reduce((s, x) => s + x.min, 0) ?? 0;

    return (
        <>
            <PageTitle sub={c.goal}>{cur.days}일 커리큘럼</PageTitle>
            <div className="space-y-3">
                <Card>
                    <div className="flex justify-between text-[14px] font-semibold mb-2">
                        <span>{nowN ? `${nowN}일째` : `${shortDay(cur.start)} 시작`}</span>
                        <span className="text-[#8b95a1]">
                            {shortDay(cur.start)} ~ {shortDay(addDays(cur.start, cur.days - 1))}
                        </span>
                    </div>
                    <Bar value={nowN / cur.days} />
                </Card>

                <Card title={`${shortDay(day)}(${weekdayName(day)}) 공부`} extra={plan ? <span className="text-[13px] text-[#8b95a1]">{fmtMin(total)}</span> : undefined}>
                    <div className="flex gap-2 mb-3">
                        <Chip active={!tomorrow} onClick={() => setTomorrow(false)}>
                            오늘
                        </Chip>
                        <Chip active={tomorrow} onClick={() => setTomorrow(true)}>
                            내일
                        </Chip>
                    </div>
                    {plan ? (
                        <>
                            {plan.review && <p className="text-[13px] font-semibold text-brand mb-2">이번 주 복습일이에요</p>}
                            <ul className="space-y-2">
                                {plan.items.map((x) => (
                                    <li key={x.key} className="flex justify-between gap-3 text-[15px]">
                                        <span>{x.title}</span>
                                        <span className="shrink-0 text-[13px] text-[#8b95a1]">{fmtMin(x.min)}</span>
                                    </li>
                                ))}
                            </ul>
                            <div className="flex gap-2 mt-4">
                                <Btn small className="flex-1" onClick={() => apply(day, 1)}>
                                    이날 넣기
                                </Btn>
                                <Btn small kind="soft" className="flex-1" onClick={() => apply(day, 7)}>
                                    7일치 넣기
                                </Btn>
                            </div>
                            {msg && (
                                <p role="status" className="text-[13px] text-[#6b7684] dark:text-[#9aa1aa] mt-2 text-center">
                                    {msg}
                                </p>
                            )}
                        </>
                    ) : (
                        <Empty>이날은 커리큘럼 기간이 아니에요</Empty>
                    )}
                </Card>

                <Card title="전체 구간">
                    <ol className="space-y-4">
                        {c.stages.map((s, i) => {
                            const from = i ? c.stages[i - 1].until + 1 : 1;
                            const now = nowN >= from && nowN <= s.until;
                            return (
                                <li key={s.until} className={now ? '' : 'opacity-60'}>
                                    <div className="text-[14px] font-bold">
                                        {from}~{s.until}일 <span className="font-normal text-[#8b95a1]">~{shortDay(addDays(cur.start, s.until - 1))}</span>
                                    </div>
                                    <div className="text-[13px] mt-0.5">{Object.values(s.items).join(' · ')}</div>
                                </li>
                            );
                        })}
                    </ol>
                </Card>

                <Btn kind="ghost" className="w-full" onClick={() => save({ days: cur.days === 100 ? 150 : 100, start: cur.start })}>
                    {cur.days === 100 ? 150 : 100}일 플랜으로 바꾸기
                </Btn>
            </div>
        </>
    );
}
