// 2026-11-30 메가스터디·이투스 강사 페이지 기준. 시기 배치는 공식 일정이 아니라 강의 수와 개강일에 맞춘 계획
// shortcut: 손으로 옮긴 목록이라 새 강좌가 열려도 자동으로 안 바뀜, 개강 공지가 나오면 n·min·id 와 lessons.json 채우기
import LESSONS from './lessons.json';

export interface Lecture {
    name: string;
    n?: number; // 강의 수. 없으면 아직 공개되지 않은 강좌
    min?: number; // 강의당 분
    id?: string; // 강좌 번호
    open?: string; // 개강일 (아직 안 열린 강좌)
    note?: string;
}
export interface Teacher {
    name: string;
    subject: string;
    site: '메가스터디' | '이투스';
    home: string;
    now: Lecture[]; // 12월까지
    mar: Lecture[]; // 3월까지
    after: Lecture[]; // 4월부터
}

export const STAGES = [
    ['now', '12월까지'],
    ['mar', '3월까지'],
    ['after', '4월부터'],
] as const;

const mega = (tec: string) => `https://www.megastudy.net/teacher_v2/main.asp?tec_cd=${tec}`;
const etoos = (id: number) => `https://www.etoos.com/teacher/main.asp?teacher_id=${id}`;

export const lectureUrl = (t: Teacher, l: Lecture) =>
    !l.id
        ? t.home
        : t.site === '이투스'
          ? `https://www.etoos.com/lecture/LectureDetailN.asp?LECTURE_ID=L${l.id}`
          : `https://www.megastudy.net/teacher_v2/chr/lecture_detailview.asp?CHR_CD=${l.id}&MAKE_FLG=&${t.home.split('?')[1]}`;

// 강좌 번호 → [제목, 분] 또는 묶음 이름 [제목]. 진도는 '강좌번호:순서'로 저장하므로 순서를 바꾸지 말고 뒤에만 덧붙일 것
export function lessonsOf(l: Lecture) {
    const out: { key: string; title: string; min?: number; group?: string }[] = [];
    if (!l.id) return out;
    let group: string | undefined;
    for (const [title, min] of (LESSONS as Record<string, (string | number)[][]>)[l.id] ?? []) {
        if (min === undefined) group = String(title);
        else {
            out.push({ key: `${l.id}:${out.length + 1}`, title: String(title), min: Number(min), group });
            group = undefined;
        }
    }
    // 아직 안 올라온 강의 자리
    while (out.length < (l.n ?? 0)) out.push({ key: `${l.id}:${out.length + 1}`, title: `${out.length + 1}번째 강의 (제목 공개 전)` });
    return out;
}

const LAST = '작년(2027) 강의 수';
const SOON = '개강일 미공개';

export const TEACHERS: Teacher[] = [
    {
        name: '김민정',
        subject: '국어',
        site: '이투스',
        home: etoos(200209),
        now: [
            { name: '2028 개념.ZIP', n: 20, min: 40, id: '71640', note: '문학 13강 + 독서 7강' },
            { name: '28 수능, 평가원의 첫 걸음 (예시문항 해설)', n: 4, min: 30, id: '71378', note: '완강' },
        ],
        mar: [
            { name: '개정 국어의 본질', note: SOON },
            { name: '씹어먹는 수능특강', note: SOON },
        ],
        after: [
            { name: '수능 독해의 설계 [독서편]', note: SOON },
            { name: '수능 독해의 설계 [문학편]', note: SOON },
            { name: '씹어먹는 수능완성', note: SOON },
            { name: '클리프 (고난도 독서)', note: SOON },
            { name: '파이란 (파이널)', note: SOON },
            { name: '김민정 모의고사', note: SOON },
            { name: '원포인트 특강 (문학 연계)', note: '수능 한 달 전' },
        ],
    },
    {
        name: '현우진',
        subject: '수학',
        site: '메가스터디',
        home: mega('woojinmath'),
        now: [{ name: '시발점 대수', n: 68, min: 56, id: '54079', note: '완강' }],
        mar: [
            { name: '시발점 미적분Ⅰ', n: 84, min: 54, id: '54647', note: '완강' },
            { name: '시발점 확률과 통계', n: 50, min: 55, id: '55215', note: '완강' },
            { name: 'Drill ZERO 1 대수', n: 12, min: 53, id: '57593', note: '완강, 수분감 선수 강좌' },
            { name: 'Drill ZERO 2 대수', n: 8, min: 60, id: '58809', note: '완강, 수분감 선수 강좌' },
            { name: '2028 수분감 대수', n: 49, min: 61, id: '59518', note: '교재 12/17 입고 예정' },
        ],
        after: [
            { name: 'Drill ZERO 1 미적분Ⅰ', n: 11, min: 61, id: '57594', note: '완강' },
            { name: 'Drill ZERO 1 확률과 통계', n: 10, min: 58, id: '57595', note: '완강' },
            { name: 'Drill ZERO 2 미적분Ⅰ', n: 10, min: 58, id: '58810', note: '완강' },
            { name: 'Drill ZERO 2 확률과 통계', n: 8, min: 49, id: '58811', note: '완강' },
            { name: '2028 수분감 미적분Ⅰ', n: 68, min: 48, id: '59519', note: '교재 12/17 입고 예정' },
            { name: '2028 수분감 확률과 통계', n: 31, min: 60, id: '59520', note: '교재 12/17 입고 예정' },
            { name: '뉴런 대수·미적분Ⅰ·확통', note: SOON },
            { name: '드릴 1·2·3', note: SOON },
            { name: '킬링캠프 6평 대비·시즌1·시즌2', note: SOON },
        ],
    },
    {
        name: '김지영',
        subject: '영어',
        site: '메가스터디',
        home: mega('sayyeah97'),
        now: [
            { name: '2028 V 올인원', n: 22, min: 60, id: '60981', note: '10강까지 올라옴' },
            { name: 'V 단어', n: 22, min: 43, id: '58349', note: LAST },
            { name: '2028 V 올인원 베이직', n: 13, min: 57, id: '60829', note: '선택, 기초가 약할 때. 완강' },
        ],
        mar: [
            { name: 'V 구문', n: 15, min: 63, id: '58445', note: LAST },
            { name: 'V 어법', n: 10, min: 55, id: '58749', note: LAST },
            { name: 'V 유형독해', n: 25, min: 57, id: '58768', note: LAST },
        ],
        after: [
            { name: 'V 올인원 플러스', n: 11, min: 59, id: '59543', note: LAST },
            { name: 'V 순서삽입', n: 18, min: 60, id: '58913', note: LAST },
            { name: 'V 빈칸', n: 18, min: 57, id: '59238', note: LAST },
            { name: '유사문제 파헤치기 (수능·3평·6평·8평)', note: '시험 뒤에' },
            { name: '지난 세월 책임지는 V 단어 1·2탄', note: SOON },
            { name: '원샷 V 어법 특강', n: 2, min: 59, id: '60107', note: LAST },
            { name: '파이널 V 스피드', note: SOON },
            { name: 'V 모의고사 시즌1·2·3', note: SOON },
        ],
    },
    {
        name: '이지영',
        subject: '통합사회',
        site: '이투스',
        home: etoos(200391),
        now: [
            { name: '올인원 통합사회1', n: 16, min: 60, id: '69747', note: '선택, 출제자의 눈 개강 전 예습. 완강' },
            { name: '올인원 통합사회2', n: 21, min: 60, id: '69748', note: '선택, 완강' },
        ],
        mar: [
            { name: '2028 출제자의 눈, 개념완성', n: 36, min: 50, id: '71661', open: '2026-12-28', note: '12/28 개강' },
            { name: '2028 출제자의 눈 워크북', n: 10, min: 30, id: '71662', open: '2027-01-01', note: '2027/1/1 개강' },
            { name: '2028 진도개 (진도별 기출)', n: 18, min: 50, id: '71663', open: '2027-01-01', note: '2027/1/1 개강' },
        ],
        after: [
            { name: '심기일전', note: SOON },
            { name: '4STEP 문제풀이', note: SOON },
            { name: '프리파이널', note: SOON },
            { name: '샤프 모의고사 (실전편·테마편)', note: SOON },
        ],
    },
    {
        name: '이규철',
        subject: '통합과학',
        site: '이투스',
        home: etoos(200555),
        now: [
            {
                name: '2028 리터-러쉬',
                n: 50,
                min: 40,
                id: '71546',
                note: '12월엔 통합과학1(0~6주차)까지, 주 2회 업로드',
            },
            { name: '2028 개념 기본 300제', n: 20, min: 30, id: '71584', note: '12월엔 156번까지, 주 2회 업로드' },
        ],
        mar: [
            { name: '리터-러쉬·300제 통합과학2', note: '7~10주차, 157~300번. 진도는 12월 칸에서 이어서 체크' },
            { name: '2028 통개철', n: 40, min: 30, id: '71754', open: '2026-12-14', note: '12/14 개강, 리터-러쉬 다음 개념 2회독' },
        ],
        after: [
            { name: '통문철 (문제풀이)', note: SOON },
            { name: '문풀 심화 400제', note: SOON },
            { name: '주특기 (주제별 N제)', note: '6평 뒤' },
            { name: '기분처리 (기출 분석)', note: '6·8평 뒤' },
            { name: '처리업 파이널 모의고사 시즌1~3', note: SOON },
        ],
    },
];
