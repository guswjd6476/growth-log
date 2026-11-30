export type Route = 'today' | 'tasks' | 'focus' | 'books' | 'more' | 'habits' | 'goals' | 'journal' | 'stats' | 'settings' | 'mates' | 'words' | 'curriculum' | 'timetable';
export const go = (r: Route) => (location.hash = `#/${r}`);
