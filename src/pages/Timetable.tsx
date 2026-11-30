import { useEffect, useState } from 'react';
import { cancelTask, deleteTask, toggleTask } from '../lib/actions';
import { addDays, fmtMin, parseDay, shortDay, today, weekdayName, weekStart } from '../lib/date';
import { refreshDay, uid, update, useData } from '../lib/store';
import { blocksOn, dayRange, freeSlot, lay, place, placeAll, roundUp, toHM, toMin, trayOn, type Block, type TrayItem } from '../lib/timetable';
import { Check, TimeFields } from '../components/items';
import { Btn, Card, Chip, Empty, inputCls, label, PageTitle, Sheet } from '../components/ui';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const COLORS = [
    'bg-[#dbeafe] text-[#1e40af] dark:bg-[#1e3a5f] dark:text-[#bfdbfe]',
    'bg-[#dcfce7] text-[#166534] dark:bg-[#1c3f2b] dark:text-[#bbf7d0]',
    'bg-[#fef3c7] text-[#92400e] dark:bg-[#453514] dark:text-[#fde68a]',
    'bg-[#fce7f3] text-[#9d174d] dark:bg-[#4a1f35] dark:text-[#fbcfe8]',
    'bg-[#ede9fe] text-[#5b21b6] dark:bg-[#35275c] dark:text-[#ddd6fe]',
    'bg-[#ccfbf1] text-[#115e59] dark:bg-[#173f3b] dark:text-[#99f6e4]',
];
const NO_COLOR = 'bg-[#e5e8eb] text-[#4e5968] dark:bg-[#33363b] dark:text-[#c5cad1]';

interface Draft {
    title: string;
    date: string;
    time: string;
    endTime: string;
    category: string;
    weekly: boolean;
    days: number[];
    taskId?: string;
    routineId?: string;
    item?: TrayItem; // 시간을 안 정했던 할 일·강의
}

export default function TimetablePage() {
    const data = useData();
    const [view, setView] = useState<'day' | 'week'>('day');
    const [day, setDay] = useState(today());
    const [draft, setDraft] = useState<Draft | null>(null);
    const [msg, setMsg] = useState('');
    const step = view === 'day' ? 1 : 7;
    const days = view === 'day' ? [day] : Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));
    const tray = view === 'day' ? trayOn(data, day) : [];
    const move = (d: string) => {
        setDay(d);
        setMsg('');
    };

    const blank = (date: string, start: number): Draft => ({ title: '', date, time: toHM(start), endTime: toHM(Math.min(1439, start + 60)), category: '', weekly: false, days: [parseDay(date).getDay()] });
    const openBlock = (b: Block, date: string) => {
        const src = b.task ?? b.routine!;
        setDraft({
            ...blank(date, b.start),
            title: b.title,
            time: src.time!,
            endTime: src.endTime ?? '',
            category: b.category ?? '',
            weekly: !!b.routine,
            days: b.routine?.days ?? [],
            taskId: b.task?.id,
            routineId: b.task?.routineId ?? b.routine?.id,
        });
    };
    const openItem = (item: TrayItem) => {
        const { from, to } = dayRange(data, day);
        const len = roundUp(item.min);
        const at = freeSlot(blocksOn(data, day), len, from, to) ?? Math.min(from, 1380);
        setDraft({ ...blank(day, at), title: item.title, endTime: toHM(Math.min(1439, at + len)), item });
    };
    const fill = () => {
        let n = 0;
        update((d) => void (n = placeAll(d, day, dayRange(d, day), uid)));
        const left = tray.length - n;
        setMsg(left ? `${n}개를 넣었고, ${left}개는 들어갈 빈 시간이 없어요` : `${n}개를 모두 넣었어요`);
    };

    return (
        <>
            <PageTitle sub="빈 칸을 누르면 일정을 넣을 수 있어요" extra={<Btn onClick={() => setDraft(blank(day, Math.min(1380, dayRange(data, day).from)))}>+ 추가</Btn>}>
                시간표
            </PageTitle>
            <div className="space-y-3">
                <Card className="!p-4">
                    <div className="flex items-center gap-2 mb-3">
                        <Chip active={view === 'day'} onClick={() => setView('day')}>
                            하루
                        </Chip>
                        <Chip active={view === 'week'} onClick={() => setView('week')}>
                            주간
                        </Chip>
                        <div className="ml-auto flex items-center gap-1">
                            <Btn small kind="ghost" className="!px-3" aria-label={view === 'day' ? '전날' : '지난주'} onClick={() => move(addDays(day, -step))}>
                                ‹
                            </Btn>
                            <button type="button" className="text-[14px] font-bold px-1" onClick={() => move(today())}>
                                {view === 'day' ? `${shortDay(day)}(${weekdayName(day)})` : `${shortDay(days[0])}~${shortDay(days[6])}`}
                            </button>
                            <Btn small kind="ghost" className="!px-3" aria-label={view === 'day' ? '다음 날' : '다음 주'} onClick={() => move(addDays(day, step))}>
                                ›
                            </Btn>
                        </div>
                    </div>
                    <Grid
                        days={days}
                        onSlot={(d, m) => setDraft(blank(d, m))}
                        onBlock={openBlock}
                        onDay={(d) => {
                            move(d);
                            setView('day');
                        }}
                    />
                </Card>

                {view === 'day' && day >= today() && (
                    <Card title="시간을 안 정한 것" extra={<span className="text-sm text-[#8b95a1]">{tray.length}개</span>}>
                        {tray.length ? (
                            <ul className="divide-y divide-[#f2f4f6] dark:divide-[#26292e]">
                                {tray.map((x) => (
                                    <li key={x.key}>
                                        <button type="button" className="w-full flex justify-between gap-3 py-2.5 text-left" onClick={() => openItem(x)}>
                                            <span className="min-w-0">
                                                <span className="block text-[15px]">{x.title}</span>
                                                {x.sub && <span className="block text-[12px] text-[#8b95a1]">{x.sub}</span>}
                                            </span>
                                            <span className="shrink-0 text-[13px] text-[#8b95a1]">{fmtMin(x.min)}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <Empty>시간을 정할 할 일이나 강의가 없어요</Empty>
                        )}
                        <div className="grid grid-cols-2 gap-2">
                            <HourSelect text="시작 시각" value={data.settings.dayStart} from={0} to={data.settings.dayEnd - 1} onChange={(v) => update((d) => void (d.settings.dayStart = v))} />
                            <HourSelect text="끝 시각" value={data.settings.dayEnd} from={data.settings.dayStart + 1} to={24} onChange={(v) => update((d) => void (d.settings.dayEnd = v))} />
                        </div>
                        <Btn className="w-full mt-3" disabled={!tray.length} onClick={fill}>
                            빈 시간에 모두 넣기
                        </Btn>
                        {msg && (
                            <p role="status" className="text-[13px] text-[#6b7684] dark:text-[#9aa1aa] mt-2 text-center">
                                {msg}
                            </p>
                        )}
                    </Card>
                )}
            </div>
            {draft && <EditSheet key={`${draft.taskId}${draft.routineId}${draft.weekly}`} init={draft} onSwitch={setDraft} onClose={() => setDraft(null)} />}
        </>
    );
}

function HourSelect({ text, value, from, to, onChange }: { text: string; value: number; from: number; to: number; onChange: (v: number) => void }) {
    return (
        <label>
            <span className={label}>{text}</span>
            <select className={inputCls} value={value} onChange={(e) => onChange(Number(e.target.value))}>
                {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((h) => (
                    <option key={h} value={h}>
                        {h}시
                    </option>
                ))}
            </select>
        </label>
    );
}

function Grid({ days, onSlot, onBlock, onDay }: { days: string[]; onSlot: (day: string, min: number) => void; onBlock: (b: Block, day: string) => void; onDay: (day: string) => void }) {
    const data = useData();
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 60000);
        return () => clearInterval(id);
    }, []);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const cols = days.map((d) => ({ day: d, blocks: lay(blocksOn(data, d)) }));
    const all = cols.flatMap((c) => c.blocks);
    // 정한 시각 밖의 일정도 보이게 늘린다
    const h0 = Math.min(data.settings.dayStart, ...all.map((b) => Math.floor(b.start / 60)));
    const h1 = Math.max(data.settings.dayEnd, ...all.map((b) => Math.ceil(b.end / 60)));
    const week = days.length > 1;
    const px = week ? 44 : 56;
    const top = (min: number) => ((min - h0 * 60) / 60) * px;
    const hours = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
    const color = (c?: string) => {
        const i = c ? data.settings.categories.indexOf(c) : -1;
        return i < 0 ? NO_COLOR : COLORS[i % COLORS.length];
    };

    return (
        <div className="flex">
            <div className={`w-6 shrink-0 ${week ? 'pt-9' : ''}`}>
                {hours.map((h) => (
                    <div key={h} style={{ height: px }} className="text-[11px] text-[#8b95a1] tabular-nums -translate-y-1.5">
                        {h}
                    </div>
                ))}
            </div>
            {cols.map(({ day, blocks }) => (
                <div key={day} className="flex-1 min-w-0">
                    {week && (
                        <button type="button" className={`w-full h-9 text-[11px] font-bold leading-tight ${day === today() ? 'text-brand' : 'text-[#8b95a1]'}`} onClick={() => onDay(day)}>
                            {weekdayName(day)}
                            <br />
                            {Number(day.slice(8))}
                        </button>
                    )}
                    <div className="relative border-l border-[#f2f4f6] dark:border-[#26292e]" style={{ height: hours.length * px }}>
                        {hours.map((h) => (
                            <button
                                key={h}
                                type="button"
                                aria-label={`${shortDay(day)} ${h}시에 일정 넣기`}
                                style={{ height: px }}
                                className="block w-full border-t border-[#f2f4f6] dark:border-[#26292e]"
                                onClick={() => onSlot(day, h * 60)}
                            />
                        ))}
                        {blocks.map((b) => (
                            <button
                                key={b.key}
                                type="button"
                                aria-label={`${toHM(b.start)} ${b.title}`}
                                onClick={() => onBlock(b, day)}
                                style={{ top: top(b.start), height: Math.max(18, ((b.end - b.start) / 60) * px - 2), left: `${(b.lane / b.lanes) * 100}%`, width: `calc(${100 / b.lanes}% - 2px)` }}
                                className={`absolute overflow-hidden rounded-lg text-left flex flex-col justify-start font-semibold leading-tight ${week ? 'p-0.5 text-[10px] break-all' : 'px-2 py-1 text-[13px]'} ${color(b.category)} ${b.done ? 'opacity-50 line-through' : ''}`}
                            >
                                <span>{b.title}</span>
                                {!week && b.end - b.start >= 45 && (
                                    <span className="font-normal text-[12px] opacity-80">
                                        {toHM(b.start)}~{toHM(b.end)}
                                    </span>
                                )}
                            </button>
                        ))}
                        {day === today() && nowMin >= h0 * 60 && nowMin <= h1 * 60 && <div className="absolute inset-x-0 h-0.5 bg-[#f04452] pointer-events-none" style={{ top: top(nowMin) }} />}
                    </div>
                </div>
            ))}
        </div>
    );
}

function EditSheet({ init, onSwitch, onClose }: { init: Draft; onSwitch: (d: Draft) => void; onClose: () => void }) {
    const data = useData();
    const [f, setF] = useState(init);
    const set = (x: Partial<Draft>) => setF({ ...f, ...x });
    const isNew = !f.taskId && !f.routineId && !f.item;
    const task = data.tasks.find((t) => t.id === f.taskId);
    const editRoutine = f.weekly && !!f.routineId;
    const ok = !!f.title.trim() && !!f.time && (f.weekly ? f.days.length > 0 : !!f.date);

    const save = () => {
        const v = { title: f.title.trim(), time: f.time, endTime: f.endTime || undefined, category: f.category || undefined };
        update((d) => {
            if (f.item) {
                const start = toMin(f.time);
                const end = f.endTime ? toMin(f.endTime) : start + roundUp(f.item.min);
                place(d, f.item, f.date, start, end, uid());
            } else if (editRoutine) {
                Object.assign(d.routines.find((r) => r.id === f.routineId)!, v, { days: f.days });
                // 이미 깔린 오늘·내일 할 일도 맞춘다 (끝냈거나 뺀 것은 그대로)
                d.tasks = d.tasks.filter((t) => !upcoming(t) || f.days.includes(parseDay(t.date!).getDay()));
                d.tasks.filter(upcoming).forEach((t) => Object.assign(t, v));
            } else if (f.weekly) d.routines.push({ id: uid(), ...v, days: f.days, since: today() });
            else if (f.taskId) Object.assign(d.tasks.find((t) => t.id === f.taskId)!, v, { date: f.date });
            else d.tasks.push({ id: uid(), ...v, date: f.date, done: false, createdAt: new Date().toISOString() });
        });
        refreshDay();
        onClose();
    };
    const upcoming = (t: { routineId?: string; date: string | null; done: boolean; canceled?: string }) => t.routineId === f.routineId && !!t.date && t.date >= today() && !t.done && !t.canceled;
    const removeRoutine = () => {
        if (!confirm('매주 일정을 지울까요? 앞으로의 일정만 없어지고 끝낸 기록은 남아요.')) return;
        update((d) => {
            d.routines = d.routines.filter((r) => r.id !== f.routineId);
            d.tasks = d.tasks.filter((t) => !upcoming(t));
        });
        onClose();
    };

    return (
        <Sheet open onClose={onClose} title={f.item ? '시간 정하기' : isNew ? '일정 추가' : editRoutine ? '매주 일정' : '일정'}>
            {task && (
                <div className="flex items-center gap-3 mb-3">
                    <Check on={task.done} onClick={() => toggleTask(task.id)} label={`${task.title} 끝냄`} />
                    <span className="text-[15px]">{task.done ? '끝냈어요' : '아직 안 했어요'}</span>
                </div>
            )}
            <input className={inputCls} aria-label="일정 이름" placeholder="예: 학교, 시발점 대수" value={f.title} disabled={!!f.item} onChange={(e) => set({ title: e.target.value })} />
            {isNew && (
                <div className="flex gap-2 mt-3">
                    <Chip active={!f.weekly} onClick={() => set({ weekly: false })}>
                        한 번만
                    </Chip>
                    <Chip active={f.weekly} onClick={() => set({ weekly: true })}>
                        매주
                    </Chip>
                </div>
            )}
            {f.weekly ? (
                <div className="flex gap-1 mt-3">
                    {[1, 2, 3, 4, 5, 6, 0].map((i) => (
                        <button
                            key={i}
                            type="button"
                            aria-pressed={f.days.includes(i)}
                            onClick={() => set({ days: f.days.includes(i) ? f.days.filter((x) => x !== i) : [...f.days, i].sort() })}
                            className={`flex-1 py-2 rounded-xl text-[14px] font-semibold ${f.days.includes(i) ? 'bg-brand text-white' : 'bg-[#f2f4f6] dark:bg-[#26292e] text-[#8b95a1]'}`}
                        >
                            {WEEK[i]}
                        </button>
                    ))}
                </div>
            ) : (
                // 매주 일정에서 온 할 일은 날짜를 옮기면 원래 날에 다시 생기므로 날짜를 고정
                !f.routineId && (
                    <>
                        <label className={label} htmlFor="tt-date">
                            날짜
                        </label>
                        <input id="tt-date" type="date" className={inputCls} value={f.date} onChange={(e) => set({ date: e.target.value })} />
                    </>
                )
            )}
            <TimeFields time={f.time} endTime={f.endTime} onChange={(k, v) => set({ [k]: v })} />
            {f.endTime && f.endTime < f.time && <p className="text-[12px] text-[#8b95a1] mt-1">다음 날 {f.endTime}에 끝나요</p>}
            {!f.item && (
                <>
                    <label className={label} htmlFor="tt-cat">
                        분류 (색)
                    </label>
                    <select id="tt-cat" className={inputCls} value={f.category} onChange={(e) => set({ category: e.target.value })}>
                        <option value="">없음</option>
                        {data.settings.categories.map((c) => (
                            <option key={c}>{c}</option>
                        ))}
                    </select>
                </>
            )}
            <Btn className="w-full mt-5" disabled={!ok} onClick={save}>
                {f.routineId && !f.weekly ? '이날만 저장' : '저장'}
            </Btn>
            {task && (
                <div className="grid grid-cols-2 gap-2 mt-2">
                    <Btn
                        kind="ghost"
                        onClick={() => {
                            update((d) => {
                                const t = d.tasks.find((x) => x.id === task.id)!;
                                t.time = t.endTime = undefined;
                            });
                            onClose();
                        }}
                    >
                        시간 빼기
                    </Btn>
                    {task.routineId ? (
                        <Btn
                            kind="ghost"
                            onClick={() => {
                                cancelTask(task.id, '이날만 뺌');
                                onClose();
                            }}
                        >
                            이날만 빼기
                        </Btn>
                    ) : (
                        <Btn
                            kind="danger"
                            onClick={() => {
                                if (!confirm('완전히 지울까요? 기록에서도 사라집니다.')) return;
                                deleteTask(task.id);
                                onClose();
                            }}
                        >
                            삭제
                        </Btn>
                    )}
                </div>
            )}
            {task?.routineId && !f.weekly && data.routines.some((r) => r.id === task.routineId) && (
                <Btn
                    kind="soft"
                    className="w-full mt-2"
                    onClick={() => {
                        const r = data.routines.find((x) => x.id === task.routineId)!;
                        onSwitch({ ...init, taskId: undefined, title: r.title, time: r.time ?? init.time, endTime: r.endTime ?? '', category: r.category ?? '', weekly: true, days: r.days });
                    }}
                >
                    매주 일정 고치기
                </Btn>
            )}
            {editRoutine && (
                <Btn kind="danger" className="w-full mt-2" onClick={removeRoutine}>
                    매주 일정 지우기
                </Btn>
            )}
        </Sheet>
    );
}
