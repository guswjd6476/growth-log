import { useState } from 'react';
import { toggleLesson } from '../lib/actions';
import { useData } from '../lib/store';
import { fmtMin, shortDay } from '../lib/date';
import { lectureUrl, lessonsOf, STAGES, TEACHERS, type Lecture, type Teacher } from '../data/lectures';
import { Check } from '../components/items';
import { LecturePlanCard } from '../components/LecturePlan';
import { Bar, Card, Chip, Empty, PageTitle, Sheet } from '../components/ui';

// 강좌 한 줄. 누르면 강의 목록이 열리고 들은 강의를 체크한다
function LectureRow({ t, l }: { t: Teacher; l: Lecture }) {
    const done = useData().lessons;
    const [open, setOpen] = useState(false);
    const lessons = lessonsOf(l);
    const n = lessons.filter((x) => done[x.key]).length;
    return (
        <li>
            <button type="button" className="w-full text-left" onClick={() => setOpen(true)}>
                <div className="flex justify-between gap-3">
                    <span className="text-[15px]">{l.name}</span>
                    {lessons.length > 0 && (
                        <span className="shrink-0 text-[13px] text-[#8b95a1]">
                            {n}/{lessons.length}강
                        </span>
                    )}
                </div>
                {l.note && <p className="text-[13px] text-[#8b95a1]">{l.note}</p>}
                {n > 0 && <Bar className="mt-1.5" value={n / lessons.length} />}
            </button>
            <Sheet open={open} onClose={() => setOpen(false)} title={l.name}>
                <p className="flex justify-between text-[14px] mb-2">
                    <span className="text-[#8b95a1]">{lessons.length ? `${n}/${lessons.length}강 완료` : t.name}</span>
                    <a href={lectureUrl(t, l)} target="_blank" rel="noreferrer" className="font-semibold text-brand">
                        {t.site}에서 보기
                    </a>
                </p>
                {lessons.length ? (
                    <ul>
                        {lessons.map((x) => (
                            <li key={x.key}>
                                {x.group && <h4 className="text-[13px] font-bold text-brand mt-4">{x.group}</h4>}
                                <div className="flex items-start gap-3 py-2">
                                    <Check on={!!done[x.key]} onClick={() => toggleLesson(x.key)} label={x.title} />
                                    <span className={`flex-1 text-[15px] ${done[x.key] ? 'line-through text-[#b0b8c1]' : ''}`}>{x.title}</span>
                                    <span className="shrink-0 text-[13px] text-[#8b95a1]">{done[x.key] ? shortDay(done[x.key]) : x.min && fmtMin(x.min)}</span>
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <Empty>아직 강의 목록이 공개되지 않았어요</Empty>
                )}
            </Sheet>
        </li>
    );
}

function Lectures() {
    const [i, setI] = useState(0);
    const t = TEACHERS[i];
    return (
        <Card
            title="강사별 강의 리스트"
            extra={
                <a href={t.home} target="_blank" rel="noreferrer" className="text-[13px] font-semibold text-brand">
                    {t.site}
                </a>
            }
        >
            <div className="flex flex-wrap gap-2 mb-4">
                {TEACHERS.map((x, k) => (
                    <Chip key={x.name} active={k === i} onClick={() => setI(k)}>
                        {x.subject} {x.name}
                    </Chip>
                ))}
            </div>
            <div className="space-y-5">
                {STAGES.map(([key, title]) => (
                    <section key={key}>
                        <h3 className="text-[14px] font-bold text-brand mb-2">{title}</h3>
                        <ul className="space-y-3">
                            {t[key].map((l) => (
                                <LectureRow key={l.name} t={t} l={l} />
                            ))}
                        </ul>
                    </section>
                ))}
            </div>
            <p className="text-[13px] text-[#8b95a1] mt-4">2026년 11월 30일 강사 페이지 기준이에요. 시기는 강의 수에 맞춘 계획이고 공식 일정이 아니에요.</p>
        </Card>
    );
}

export default function CurriculumPage() {
    return (
        <>
            <PageTitle sub={TEACHERS.map((t) => t.name).join('·')}>강의 커리큘럼</PageTitle>
            <div className="space-y-3">
                <LecturePlanCard />
                <Lectures />
            </div>
        </>
    );
}
