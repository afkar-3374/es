import { check } from './town.mjs';

// Only an operator can configure staff. Never promote from a profile field or an unissued ID.
export function moderators(setting, people) {
  return new Set(
    (setting || '')
      .split(',')
      .map((s) => s.trim())
      .filter((id) => /^es\d{6,}$/.test(id) && people[id]?.id === id),
  );
}

export function suspended(state, id, now = Date.now()) {
  return state.suspensions?.[id]?.until > now;
}

export function safetyView(state, id, staff) {
  if (!state.people[id]) return {};
  const reports = state.reports;
  const myReports = reports
    .filter((r) => r.by === id)
    .slice(-20)
    .reverse()
    .map((r) => ({
      id: r.id,
      at: r.at,
      to: r.to,
      closed: !!r.review,
    }));
  if (!staff.has(id)) return { myReports };
  return {
    myReports,
    moderation: {
      economy: {
        coins: Object.values(state.people).reduce((sum,p)=>sum+p.coins,0),
        residents: Object.keys(state.people).length,
        homes: Object.keys(state.homes).length,
        listings: state.listings.length,
        jobs: state.jobs.filter(j=>!j.worker).length,
      },
      pending: reports.filter((r) => !r.review).slice(0, 50),
      count: reports.filter((r) => !r.review).length,
      active: Object.entries(state.suspensions || {})
        .filter(([target]) => suspended(state, target))
        .map(([target, r]) => ({ target, ...r })),
      history: (state.reviewLog || []).slice(-25).reverse(),
    },
  };
}

export function review(state, actor, action, staff, now = Date.now()) {
  check(staff.has(actor), 'Operator access required');
  const report = state.reports.find((r) => r.id === action.caseId);
  check(report, 'Unknown report');
  const { decision } = action;
  const note = typeof action.note === 'string' ? action.note.trim() : '';
  check(note.length >= 3 && note.length <= 250, 'Add a review note of 3–250 characters');
  const target = report.to;
  check(actor !== target && actor !== report.by, 'Another operator must review this report');
  const entry = { caseId: report.id, actor, target, decision, note, at: now };
  if (decision === 'lift') {
    check(suspended(state, target, now) && state.suspensions[target].caseId === report.id, 'Restriction no longer active');
    delete state.suspensions[target];
  } else {
    check(!report.review, 'Already reviewed');
    check(['dismiss', 'suspend'].includes(decision), 'Invalid decision');
    if (decision === 'suspend') {
      check(!staff.has(target) && !suspended(state, target, now), 'Cannot suspend this account');
      state.suspensions ??= {};
      state.suspensions[target] = { ...entry, until: now + 86400000 };
      for (const key of ['calls', 'rides']) state[key] = state[key].filter((r) => r.from !== target && r.to !== target);
    }
    report.review = { decision, at: now };
  }
  (state.reviewLog ??= []).push(entry);
  return decision === 'suspend' ? target : null;
}
