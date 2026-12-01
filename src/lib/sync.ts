import { useSyncExternalStore } from 'react';
import { createClient, type Session } from '@supabase/supabase-js';
import { moveStart, newerPlan, withDays } from './lecturePlan';
import { emptyData, getData, normalize, replaceAll, subscribe, update } from './store';
import { mateSummary, mergeData } from './logic';
import { today } from './date';
import type { Data } from './types';

// 로그인하면 기록 전체를 Supabase 한 줄(user_data)에 올리고 내려받는다.
// 키가 없으면 sb = null → 지금처럼 이 기기 안에서만 쓴다.
// 환경 변수가 없으면 이 앱의 Supabase 를 쓴다. 공개용 키라 코드에 둬도 된다 (데이터는 RLS 로 본인 것만 보임)
const env = import.meta.env;
const url = (env.VITE_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://zgqmzucqboluhyhcdevr.supabase.co') as string;
const key = (env.VITE_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_FrmthbiSFai3642G0fGg6A_lTeQxSo5') as string;
export const sb = url && key ? createClient(url, key) : null;

// base: 마지막으로 맞춘 서버 버전(updated_at), dirty: 아직 못 올린 변경이 있음
const META = 'growth-log:sync';
let meta: { base: string | null; dirty: boolean } = (() => {
    try {
        return JSON.parse(localStorage.getItem(META) ?? '') ?? { base: null, dirty: false };
    } catch {
        return { base: null, dirty: false };
    }
})();
const saveMeta = () => {
    try {
        localStorage.setItem(META, JSON.stringify(meta));
    } catch {
        // 저장 공간 문제는 store 가 이미 알려 준다
    }
};

let session: Session | null = null;
// loading: 저장된 로그인 확인 전, off: 로그인 안 됨
let status: { state: 'loading' | 'off' | 'idle' | 'syncing' | 'error'; at?: string } = { state: sb ? 'loading' : 'off' };
const listeners = new Set<() => void>();
const setStatus = (s: typeof status) => {
    status = s;
    listeners.forEach((l) => l());
};
export const useSync = () =>
    useSyncExternalStore(
        (l) => (listeners.add(l), () => listeners.delete(l)),
        () => status,
    );
// 기기에 저장된 로그인. supabase 가 진짜로 로그아웃시키면(로그아웃·토큰 무효) 지워지고,
// 인터넷이 안 돼서 연장만 못 했을 때는 남아 있다 → 그때는 로그인 화면 대신 기록을 그대로 보여 준다
const storedUser = (): { id?: string; email?: string } | null => {
    try {
        return JSON.parse(localStorage.getItem(`sb-${new URL(url).hostname.split('.')[0]}-auth-token`) ?? 'null')?.user ?? null;
    } catch {
        return null;
    }
};
export const syncEmail = () => session?.user.email ?? storedUser()?.email ?? null;
export const syncUserId = () => session?.user.id ?? storedUser()?.id ?? null;

let applying = false;
function apply(d: Data) {
    applying = true;
    replaceAll(d);
    applying = false;
}

// 한 번에 하나만 돌고, 도는 중에 또 부르면 끝나고 한 번 더
let running: Promise<void> | null = null;
let again = false;
function sync(): Promise<void> {
    if (!sb || !session) return Promise.resolve();
    if (running) {
        again = true;
        return running;
    }
    running = (async () => {
        setStatus({ ...status, state: 'syncing' });
        try {
            do {
                again = false;
                await pullThenPush();
            } while (again);
            // 예전 계획 고치기(11/30 시작 → 12/1, 날짜 고정). 서버 기록을 받은 뒤라야 낡은 설정이 덮어쓰지 않는다
            const plan = getData().settings.lecturePlan;
            const fixed = plan && moveStart(plan);
            if (fixed && (fixed !== plan || !fixed.days)) update((d) => void (d.settings.lecturePlan = fixed.days ? fixed : withDays(fixed, d.lessons, today())));
            await followPlan().catch(() => {}); // 못 받으면 지금 계획 그대로, 다음 동기화 때 다시
            await publishSummary().catch(() => {}); // 메이트 요약은 실패해도 다음 동기화 때 다시
            setStatus({ state: 'idle', at: new Date().toISOString() });
        } catch {
            setStatus({ ...status, state: 'error' });
        } finally {
            running = null;
        }
    })();
    return running;
}

async function pullThenPush() {
    const { data: row, error } = await sb!.from('user_data').select('data, updated_at').maybeSingle();
    if (error) throw error;
    if (row && row.updated_at !== meta.base) {
        const remote = normalize(row.data as Partial<Data>);
        // 처음 맞출 때(base 없음)는 설정을 서버 쪽으로
        apply(meta.dirty ? { ...mergeData(getData(), remote), ...(meta.base ? {} : { settings: remote.settings }) } : remote);
        meta.base = row.updated_at;
        saveMeta();
    }
    if (!meta.dirty && row) return;
    const wasDirty = meta.dirty;
    meta.dirty = false; // 올리는 사이 생긴 변경은 다시 dirty 가 된다
    const { data: t, error: e2 } = await sb!.rpc('save_data', { p_data: getData(), p_base: meta.base });
    if (e2) {
        meta.dirty = wasDirty || meta.dirty;
        saveMeta();
        throw e2;
    }
    if (t) meta.base = t as string;
    else {
        // 그 사이 다른 기기가 올렸다 → 다시 받아서 합치고 올린다
        meta.dirty = true;
        again = true;
    }
    saveMeta();
}

// 따라가는 메이트가 계획을 바꿨으면 내 계획도 같게. 메이트가 공유를 껐거나 끊겼으면 마지막 계획을 그대로 둔다
async function followPlan() {
    const id = getData().settings.planFrom?.id;
    if (!id) return;
    const { data: row, error } = await sb!.from('mate_profiles').select('summary').eq('user_id', id).maybeSingle();
    if (error) throw error;
    const s = getData().settings;
    if (s.planFrom?.id !== id) return; // 받는 사이 따로 하기로 했거나 로그아웃함
    const plan = newerPlan(s.lecturePlan, row?.summary?.plan);
    if (plan) update((d) => void (d.settings.lecturePlan = withDays(plan, d.lessons, today())));
}

// 메이트에게 보일 오늘 요약 (mate_profiles). 바뀐 게 없으면 안 올린다
let lastSummary = '';
async function publishSummary() {
    const summary = mateSummary(getData(), today());
    const json = JSON.stringify(summary);
    if (json === lastSummary) return;
    const { error } = await sb!.from('mate_profiles').upsert({ user_id: session!.user.id, summary, updated_at: new Date().toISOString() });
    if (error) throw error;
    lastSummary = json;
}

let timer: ReturnType<typeof setTimeout> | undefined;
export function startSync() {
    if (!sb) return;
    subscribe(() => {
        if (applying) return;
        meta.dirty = true;
        saveMeta();
        clearTimeout(timer);
        timer = setTimeout(sync, 1500);
    });
    sb.auth.onAuthStateChange((event, s) => {
        const was = session;
        session = s;
        if (!s) return setStatus({ state: storedUser() ? 'error' : 'off' }); // 연장 실패면 supabase 가 30초마다 다시 시도한다
        if (event === 'SIGNED_IN' && !was) {
            if (!meta.base) meta.dirty = true; // 이 기기의 기록도 합쳐서 올린다
            setTimeout(sync); // 이 콜백 안에서 바로 supabase 를 부르면 멈출 수 있어서 한 박자 뒤에
        } else if (!was) setTimeout(sync); // 앱 시작, 또는 연장 실패 뒤 다시 연결됨
        else if (status.state === 'off') setStatus({ state: 'idle' });
    });
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sync());
    addEventListener('online', () => sync());
    navigator.storage?.persist?.(); // 브라우저가 저장 공간을 정리할 때 로그인·기록을 지우지 않게 요청
}

export const syncNow = sync;

export async function sendCode(email: string) {
    const { error } = await sb!.auth.signInWithOtp({ email });
    if (error) throw error;
}
export async function verifyCode(email: string, token: string) {
    const { error } = await sb!.auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw error;
}
// 서버에 다 올린 뒤에만 로그아웃하고 이 기기 기록을 비운다 (다음 계정과 섞이지 않게). 못 올렸으면 false
export async function signOut() {
    if (meta.dirty) await sync();
    if (meta.dirty) return false;
    await sb!.auth.signOut();
    meta = { base: null, dirty: false };
    lastSummary = '';
    saveMeta();
    apply(emptyData());
    return true;
}
