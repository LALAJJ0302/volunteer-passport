import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { people, events, roles, statusLabels, scoreRules, tiers, awards } from './data.js';
import { EventDrill } from './event-drill.jsx';
import { EventPass, issueEventCode, PassportQr, PassScanner, personalCodePrefix } from './event-pass.jsx';
import { awardMedal, earnedMedals } from './award-medals.js';
import { avatar, avatarStyles, passportArcade } from './passport-arcade.js';
import { mountShiftMissions } from './shift-missions.jsx';

const storageKey = 'volunteer-passport-demo-v2';
const workspace = document.querySelector('#workspace');
const announcement = document.querySelector('#announcement');
const eventSelect = document.querySelector('#event-select');
const sidebarProfile = document.querySelector('#sidebar-profile');
const missionHost = document.createElement('div');
let renderMission;
const workspaceWidgets = [];
let pendingApplicant = null;
const newRoster = () => ({ applicants: ['alex', 'sam', 'ellie', 'jordan', 'aria'], assigned: {}, cancelled: [], briefings: {} });
const initialState = () => {
  const seeded = (person, role, onTime = true) =>
    ({ person, role, onTime, mentored: false, feedback: true, gameScore: 3, hours: 2 });
  const past = [
    { title: 'MLAI Community Meetup', records: [seeded('alex', 'lead'), seeded('ellie', 'floor'), seeded('aria', 'floor')] },
    { title: 'MLAI Demo Evening', records: [seeded('alex', 'lead'), seeded('jordan', 'floor')] },
  ];
  return { rosters: Object.fromEntries(Object.keys(events).map(id => [id, newRoster()])), past };
};
const pageInfo = {
  volunteer: { label: 'Volunteer', icon: '⌂' },
  mission: { label: 'Briefing game', title: 'Doors Open', icon: '◇' },
  awards: { label: 'Awards', title: 'Awards', icon: '☆' },
  passport: { label: 'Passport', title: 'Volunteer passport', icon: '▤' },
  organiser: { label: 'Organiser', title: 'Event operations', icon: '⊞' },
};
const start = new URLSearchParams(location.search);
let state = readState();
if (state.personalProfile) {
  const { id, name, avatar } = state.personalProfile;
  people[id] = { name, avatar, daysWaiting: 0 };
}
const requestedView = start.get('view') === 'game' ? 'mission' : start.get('view');
let view = Object.hasOwn(pageInfo, requestedView) ? requestedView : 'volunteer';
const demoId = !state.personalProfile && Object.hasOwn(people, start.get('volunteer')) ? start.get('volunteer') : null;
let personId = state.personalProfile?.id ?? demoId;
let editingProfile = false;
let eventId = 'community';

function readState() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (stored?.rosters && Array.isArray(stored.past)) {
      for (const id of Object.keys(events)) stored.rosters[id] ??= newRoster();
      return stored;
    }
    const fresh = initialState();
    const previous = JSON.parse(localStorage.getItem('volunteer-passport-demo-v1'));
    if (!previous || typeof previous.assigned !== 'object') return fresh;
    const imported = fresh.rosters.community;
    imported.assigned = previous.assigned ?? {};
    imported.cancelled = Object.keys(previous.history ?? {}).filter(id => previous.history[id].status === 'cancelled');
    imported.applicants = Object.keys(people);
    for (const shift of Object.values(imported.assigned)) {
      if (shift.status === 'completed') shift.reward = { hours: 2, onTime: false, attendanceKnown: false, mentored: false, feedback: false };
    }
    return fresh;
  } catch {
    return initialState();
  }
}

const event = () => events[eventId];
const roster = () => state.rosters[eventId];
const assignments = () => Object.entries(roster().assigned);
const shiftFor = id => assignments().find(([, shift]) => shift.person === id);
const releasableStatuses = ['offered', 'briefing', 'confirmed', 'late', 'lateReply'];
const pendingStatuses = ['offered', 'briefing', 'late', 'lateReply'];
const coverageStatuses = ['confirmed', 'arrived', 'completed'];
const noShowStatuses = ['confirmed', 'late'];

function recordList(id) {
  const past = state.past.flatMap(item => item.records.filter(record => record.person === id)
    .map(record => ({ ...record, eventName: item.title })));
  const current = Object.entries(state.rosters).flatMap(([key, item]) =>
    Object.entries(item.assigned).filter(([, shift]) => shift.person === id && shift.reward)
      .map(([role, shift]) => ({ ...shift.reward, role, gameScore: shift.gameScore, eventName: events[key].title })));
  const stamp = state.missionStamps?.[id];
  if (stamp && !current.some(record => record.eventName === stamp.eventName && record.role === stamp.role)) {
    current.push(stamp);
  }
  return [...past, ...current];
}

function credit(record) {
  return scoreRules.completion + (record.onTime ? scoreRules.punctuality : 0) +
    (record.mentored ? scoreRules.mentoring : 0) + (record.feedback ? scoreRules.feedback : 0);
}

function reliabilityTier(records) {
  const observed = records.filter(record => record.attendanceKnown !== false && typeof record.onTime === 'boolean');
  if (!observed.length) return 'New';
  const onTime = observed.filter(record => record.onTime).length;
  if (observed.length >= 3 && onTime * 3 >= observed.length * 2) return 'Consistent';
  return 'Building a record';
}

function profile(id) {
  const records = recordList(id);
  const noShows = Object.entries(state.rosters).flatMap(([key, item]) => {
    const absence = item.noShows?.[id];
    return absence ? [{ ...absence, eventName: events[key].title, onTime: false }] : [];
  });
  const score = records.reduce((total, record) => total + credit(record), 0);
  const tier = tierFor(score);
  const earned = awards.filter(award => award.tally(records) >= award.goal);
  return { records, noShows, score, tier, earned, reliability: reliabilityTier([...records, ...noShows]), hours: records.reduce((total, record) => total + record.hours, 0),
    skills: [...new Set(records.map(record => roles[record.role].skill))] };
}

function tierFor(score) {
  return tiers.findLast(item => score >= item.threshold)?.name ?? 'Getting started';
}

function eligible(id, role) {
  const newcomer = recordList(id).length === 0;
  if (role === 'lead') return people[id].lead;
  if (role === 'buddy') return newcomer;
  return true;
}

const dayMs = 86_400_000;

function waitingTime(id, now) {
  const appliedAt = roster().roleApplications?.[id]?.appliedAt;
  return Number.isFinite(appliedAt) ? Math.max(0, now - appliedAt) : people[id].daysWaiting * dayMs;
}

function sortByWaiting(ids) {
  const now = Date.now();
  return ids.slice().sort((a, b) => waitingTime(b, now) - waitingTime(a, now) || a.localeCompare(b));
}

function waitingLabel(id) {
  const days = Math.floor(waitingTime(id, Date.now()) / dayMs);
  return days ? days + (days === 1 ? ' day waiting' : ' days waiting') : 'Less than a day waiting';
}

function selectedRoles(id) {
  return roster().roleApplications?.[id]?.roles ?? Object.keys(roles).filter(role => eligible(id, role));
}

function invitationBlock(id, role) {
  if (roster().cancelled.includes(id)) return 'Released this event';
  if (shiftFor(id)) return 'Already has a shift';
  if (!eligible(id, role)) return role === 'lead' ? 'Lead experience required' : 'Newcomer place';
  return '';
}

function candidates(role, override = null) {
  return sortByWaiting(roster().applicants.filter(id => id !== override && !invitationBlock(id, role) &&
    selectedRoles(id).includes(role)));
}

function offer(role, preferred) {
  if (!Object.hasOwn(roles, role) || roster().assigned[role]) return null;
  const recommended = candidates(role)[0];
  const id = preferred || recommended;
  if (!id || !Object.hasOwn(people, id) || invitationBlock(id, role)) return null;
  const applied = roster().applicants.includes(id);
  const roleReason = { lead: 'Verified lead experience', buddy: 'Reserved newcomer place', floor: 'Open to eligible volunteers' }[role];
  const orderReason = id === recommended ? 'Longest waiting of eligible applicants' : !applied ?
    'Direct invitation from the organiser' : !selectedRoles(id).includes(role) ?
      'Organiser invited an eligible applicant outside their role choices' : 'Organiser selected an eligible applicant';
  if (!applied) roster().applicants.push(id);
  roster().assigned[role] = { person: id, status: 'offered', reason: roleReason + ' · ' + orderReason };
  return id;
}

function releaseShift(role, shift, outcome = 'Shift released.') {
  roster().cancelled.push(shift.person);
  delete roster().assigned[role];
  const replacement = offer(role);
  announce(outcome + (replacement ? ' ' + people[replacement].name + ' was offered the shift.' :
    ' No eligible candidate is waiting.'));
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Session state remains usable when local storage is unavailable.
  }
}

function announce(message = '') {
  persist();
  render();
  announcement.textContent = message;
}

function setView(next) {
  editingProfile = false;
  view = next;
  render();
  announcement.textContent = '';
}

function safe(value) {
  return String(value).replace(/[&<>"']/g, character =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function pill(label, pending = false) {
  return `<span class="pill${pending ? ' pending' : ''}">${safe(label)}</span>`;
}

function button(action, label, value = '', secondary = false) {
  return `<button class="btn${secondary ? ' secondary' : ''}" data-action="${action}" data-value="${value}">${safe(label)}</button>`;
}

function options(entries, current) {
  return entries.map(([key, label]) => `<option value="${key}"${key === current ? ' selected' : ''}>${safe(label)}</option>`).join('');
}

function profileSetup() {
  const saved = state.personalProfile;
  return `<section class="card profile-setup"><h2>${saved ? 'Edit your Passport' : 'Create your Volunteer Passport'}</h2>
    <p>Choose a display name and an avatar. This demo saves your identity and practice history in this browser.</p>
    <form data-personal-profile>
      <label for="passport-display-name">Your name</label>
      <input id="passport-display-name" name="name" maxlength="50" placeholder="Enter your name" value="${safe(saved?.name ?? '')}" required>
      <fieldset><legend>Choose your avatar</legend><div class="character-roster">
        ${Object.entries(avatarStyles).map(([id, style]) => `<label class="character-option">
          <input type="radio" name="avatar" value="${id}" ${id === (saved?.avatar ?? 'alex') ? 'checked' : ''}>
          ${avatar(id)}<span>${style}</span>
        </label>`).join('')}
      </div></fieldset>
      <button class="btn" type="submit">${saved ? 'Save Passport' : 'Create Passport'}</button>
    </form>
  </section>`;
}

function render() {
  for (const widget of workspaceWidgets.splice(0)) widget.unmount();
  pendingApplicant = null;
  document.querySelector('.sidebar-bottom').hidden = view === 'mission';
  sidebarProfile.innerHTML = personId
    ? `<strong>${safe(people[personId].name)}</strong>${button('edit-profile', state.personalProfile ? 'Edit Passport' : 'Create my Passport', '', true)}`
    : '';
  document.querySelectorAll('[data-action="view"]').forEach(item => {
    item.setAttribute('aria-pressed', String(item.dataset.value === view));
  });
  const page = pageInfo[view];
  document.querySelector('#breadcrumb').textContent = page.label;
  document.querySelector('#page-icon').textContent = page.icon;
  document.querySelector('#event-title').textContent = page.title ?? event().title;
  const subtitle = document.querySelector('#event-time');
  if (view === 'mission') {
    subtitle.textContent = events.kindness.title + ' · ' + events.kindness.venue;
  } else if (view === 'passport' || view === 'awards') {
    subtitle.textContent = view === 'passport' ? 'Your verified volunteering record across events.' : 'Badges, tiers and the contributions that earn them.';
  } else {
    const date = (view === 'volunteer' ? '' : event().title + ' · ') + event().when;
    subtitle.textContent = date + (event().venue ? ' · ' + event().venue : '');
    if (event().source) {
      const source = document.createElement('a');
      source.href = event().source;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      source.textContent = 'Official event listing ↗';
      subtitle.append(document.createTextNode(' · '), source);
    }
  }
  eventSelect.innerHTML = options(Object.entries(events).map(([id, item]) => [id, item.title]), eventId);
  if (editingProfile || (!personId && view !== 'organiser')) {
    workspace.innerHTML = profileSetup() + (view === 'volunteer' && !editingProfile ? eventDiscovery() : '');
    return;
  }
  if (view === 'mission') {
    if (missionHost.parentElement !== workspace) workspace.replaceChildren(missionHost);
    if (!renderMission) {
      renderMission = mountShiftMissions(missionHost, (name, onTime, rehearsal) => {
        const id = Object.keys(people).find(key => people[key].name === name);
        if (!id) return;
        state.missionStamps ??= {};
        state.missionStamps[id] ??= {
          role: 'buddy', hours: events.kindness.hours, onTime, eventName: events.kindness.title, stamp: true, rehearsal,
        };
        announce(name + ' earned a Hacks of Kindness stamp.');
      }, (id, result) => {
        if (!Object.hasOwn(people, id)) return;
        state.practiceRuns ??= {};
        (state.practiceRuns[id] ??= []).push(result);
        persist();
      });
    }
    renderMission(personId);
    return;
  }
  const pages = { volunteer: volunteerPage, awards: awardsPage, passport: passportPage, organiser: organiserPage };
  workspace.innerHTML = pages[view]();
  mountWorkspaceWidget();
}

function passReady(shift) {
  return ['confirmed', 'late'].includes(shift.status) ||
    (shift.status === 'lateReply' && shift.organiserWaiting && shift.briefed);
}

function scanWorkspacePass(code) {
  pendingApplicant = null;
  const preview = workspace.querySelector('#passport-scan-preview');
  if (preview) preview.replaceChildren();
  const personalCode = new RegExp('^(?:' + personalCodePrefix + '|ROO-)(.*)$').exec(code);
  if (personalCode) {
    const id = personalCode[1].toLowerCase();
    if (!preview || !Object.hasOwn(people, id)) return 'No volunteer profile matches that Passport code.';
    if (roster().applicants.includes(id)) return people[id].name + ' is already on this event’s applicant list.';
    pendingApplicant = id;
    const info = profile(id);
    preview.innerHTML = `<h3>${safe(people[id].name)}</h3>
      <p>${info.records.length ? 'Returning volunteer' : 'Newcomer'} · Reliability: ${safe(info.reliability)}</p>
      <p>Confirm which roles the volunteer wants for ${safe(event().title)}.</p>
      ${roleApplicationForm(id, { scanned: true })}`;
    return 'Passport found. Review the profile below.';
  }
  const entry = assignments().find(([, shift]) => shift.passCode && shift.passCode === code);
  if (!entry) return 'This code does not match an event pass for the selected event.';
  const [, shift] = entry;
  if (!passReady(shift)) return 'This pass has already been checked in or is not ready.';
  shift.status = 'arrived';
  queueMicrotask(() => announce(people[shift.person].name + ' checked in using the event pass.'));
  return '';
}

function mountWorkspaceWidget() {
  for (const container of workspace.querySelectorAll('[data-widget]')) mountWorkspaceWidgetAt(container);
}

function mountWorkspaceWidgetAt(container) {
  const entry = shiftFor(personId);
  const widget = container.dataset.widget;
  let element;
  if (widget === 'drill' && entry) {
    const [role, shift] = entry;
    element = createElement(EventDrill, {
      event: event(),
      role,
      onPass(result) {
        if (shift.status !== 'briefing' && !(shift.status === 'lateReply' && shift.organiserWaiting && !shift.briefed)) return;
        shift.briefed = true;
        shift.relay = result;
        shift.passCode = issueEventCode();
        if (shift.status === 'briefing') shift.status = 'confirmed';
        queueMicrotask(() => announce('Skills relay completed. Your event pass is now in Passport.'));
      },
    });
  } else if (widget === 'pass' && entry) {
    const [role, shift] = entry;
    element = createElement(EventPass, { name: people[personId].name, role: roles[role].title, event: event(),
      code: shift.passCode, checkedIn: ['arrived', 'completed'].includes(shift.status) });
  } else if (widget === 'personal-qr') {
    element = createElement(PassportQr, { name: people[personId].name, code: personalCodePrefix + personId.toUpperCase() });
  } else if (widget === 'scan') {
    element = createElement(PassScanner, { onScan: scanWorkspacePass, intake: true });
  }
  if (element) {
    const root = createRoot(container);
    root.render(element);
    workspaceWidgets.push(root);
  }
}

function roleCard(roleId, shift) {
  const role = roles[roleId];
  return `<div class="toolbar"><h2>${role.title}</h2>${pill(statusLabels[shift.status], pendingStatuses.includes(shift.status))}</div>
    <p><strong>${event().source ? 'Demo briefing at' : 'Meet at'} ${event().time}</strong> · ${event()[role.location]}</p>
    <p class="muted">Why you were offered this shift · ${safe(shift.reason || 'See the public selection rules.')}</p>
    <ul class="checks">${role.duties.map(duty => `<li>${duty}</li>`).join('')}</ul>`;
}

function roleApplicationForm(id, { editing = false, scanned = false } = {}) {
  const selected = editing ? selectedRoles(id) : [];
  const descriptions = { lead: 'Requires recorded lead experience', buddy: 'Reserved for a first-time volunteer', floor: 'Open to all volunteers' };
  const submitLabel = scanned ? 'Confirm and add applicant' : editing ? 'Save role choices' :
    event().source ? 'Apply in demo' : 'Apply to volunteer';
  return `<form data-role-application="${safe(id)}"${scanned ? ' data-scanned-applicant' : ''}>
    <fieldset class="role-choices"><legend>Choose your roles</legend>
    <p>Choose every role you’re willing to take.</p>
    ${Object.entries(roles).map(([key, role]) => {
      const qualifies = eligible(id, key);
      return `<label class="option role-choice"><input type="checkbox" name="role" value="${key}"
        ${qualifies ? (selected.includes(key) ? 'checked' : '') : 'disabled'}>
        <span><strong>${safe(role.title)}</strong><small>${descriptions[key]}${qualifies ? '' : ' · Not eligible'}</small></span></label>`;
    }).join('')}</fieldset>
    <p data-role-error role="alert" hidden></p>
    <button class="btn" type="submit">${submitLabel}</button>
  </form>`;
}

function volunteerPage() {
  const entry = shiftFor(personId);
  let content = `<h2>Volunteer callout</h2><p>Help welcome guests, support the event floor or lead the check-in team.</p>
    <p>${Object.values(roles).length} shifts · Including a place reserved for a first-time volunteer</p>
    ${roleApplicationForm(personId)}`;
  if (roster().applicants.includes(personId)) {
    content = `<h2>Your application</h2>${pill('In the applicant pool', true)}
      <p>You can receive an offer for a role you’ve chosen. You can update your choices while you wait.</p>
      ${roleApplicationForm(personId, { editing: true })}`;
  }
  if (roster().cancelled.includes(personId)) content = '<h2>Shift released</h2><p>The place is available for the next eligible volunteer. Your existing points and badges stay with you.</p>';
  if (roster().noShows?.[personId]) {
    content = '<h2>No-show recorded</h2><p>The organiser marked your confirmed shift as missed. It counts towards your reliability tier.</p>';
  }
  if (entry) {
    const [role, shift] = entry;
    content = roleCard(role, shift);
    if (shift.status === 'offered') content += `<div class="actions">${button('accept', 'Accept & open skills relay', role)}
      ${button('late-reply', 'I can only arrive after briefing', role, true)}${button('release', 'Decline offer', role, true)}</div>`;
    if (shift.status === 'briefing') content += `${drillWidget()}
      <div class="actions">${button('release', 'Release my spot', role, true)}</div>`;
    if (shift.status === 'lateReply') content += `<p>Opening coverage is still needed. ${shift.organiserWaiting ? 'The organiser is waiting for you.' : 'The organiser is reviewing your availability.'}</p>
      ${shift.organiserWaiting && !shift.briefed ? drillWidget() : ''}
      <div class="actions">${passReady(shift) ? button('view', 'Open event pass', 'passport') : ''}
      ${button('release', 'Release my spot', role, true)}</div>`;
    if (['confirmed', 'late'].includes(shift.status)) content += `<div class="actions">${button('view', 'Open event pass', 'passport')}
      ${shift.status === 'confirmed' ? button('late', 'I’m running late', role, true) : ''}${button('release', 'Release my spot', role, true)}</div>`;
    if (shift.status === 'arrived') content += '<p>You’re checked in. The organiser can verify your service after the event.</p>';
    if (shift.status === 'completed') content += button('view', 'See earned rewards', 'awards');
  }
  const demoNote = event().source ? '<p class="demo-note">This is a practice roster. Demo applications do not reach the event organiser.</p>' : '';
  return `<div class="columns"><section class="card">${demoNote}${content}</section>
    <section class="card"><h2>How places are offered</h2><ol class="list">
    <li>An experienced volunteer leads check-in.</li><li>One check-in place is reserved for a newcomer.</li>
    <li>Suggested offers follow waiting time among eligible applicants who chose the role.</li>
    <li>Reliability starts at New. First-time volunteers can apply for the reserved spot and open shifts.</li></ol></section></div>
    <div class="actions">${button('view', 'Try Doors Open', 'mission', true)}</div>${eventDiscovery()}`;
}

function eventDiscovery() {
  const cards = Object.entries(events).filter(([, listing]) => listing.source).map(([id, listing]) =>
    `<article class="event-card" data-event="${safe(id)}">
      <a class="event-preview" href="${safe(listing.source)}" target="_blank" rel="noopener noreferrer">
        ${listing.cover ? `<div class="event-art"><span aria-hidden="true">${safe(listing.title)}</span>
          <img src="${safe(listing.cover)}" alt="" loading="lazy" decoding="async"></div>` : ''}
        <div class="event-title-row"><h3>${safe(listing.title)}</h3><span aria-hidden="true">↗</span></div>
      </a>
      <div class="event-card-details"><span class="event-category">${safe(listing.category)}</span>
        <p>${safe(listing.when)}</p>${listing.venue ? `<p>${safe(listing.venue)}</p>` : ''}
        <div class="event-links">${id === eventId ? '<span class="muted">Current demo</span>' : button('scenario', 'Try demo roster', id, true)}</div>
      </div>
    </article>`);
  return `<section class="event-discovery" aria-labelledby="event-discovery-title"><h2 id="event-discovery-title">Sydney event listings</h2>
    <p class="muted">Open the organiser’s listing, or try a sample volunteer roster.</p>
    <div class="event-grid">${cards.join('')}</div></section>`;
}

function awardsPage() {
  const result = profile(personId);
  return `<div class="columns"><section class="card"><div class="toolbar"><h2>Badge collection · ${safe(people[personId].name)}</h2>${pill(result.tier)}</div>
    <p><strong class="stat">${result.score}</strong> Passport points across all events</p>
    <div class="awards-grid">${awards.map(award => {
      const count = Math.min(award.tally(result.records), award.goal);
      return `<article class="badge" data-earned="${count >= award.goal}"><div class="medal-display">${awardMedal(award.id)}</div><strong>${award.name}</strong><p>${award.description}</p>
        ${pill(count >= award.goal ? 'Earned' : 'Locked · ' + count + '/' + award.goal, count < award.goal)}</article>`;
    }).join('')}</div></section><section class="card"><h2>How to earn points</h2>
    <ul class="list"><li>+${scoreRules.completion} for a verified completed shift</li><li>+${scoreRules.punctuality} for arriving on time</li>
    <li>+${scoreRules.mentoring} for helping a newcomer</li><li>+${scoreRules.feedback} for positive organiser feedback</li></ul>
    <p>${tiers.map(item => pill(item.name + ' · ' + item.threshold)).join(' ')}</p>
    <p class="muted">Points are awarded once after organiser verification. Cancellations and missed shifts do not deduct points. These demo points are separate from MLAI’s existing points programme.</p></section></div>`;
}

function passportPage() {
  const attempts = state.practiceRuns?.[personId] ?? [];
  const latest = attempts.at(-1);
  const info = profile(personId);
  const nextTier = tiers.find(tier => tier.threshold > info.score);
  const progress = nextTier ? `<div class="tier-progress"><p>${nextTier.threshold - info.score} points to ${nextTier.name}</p>
    <progress max="${nextTier.threshold}" value="${info.score}" aria-label="Progress to ${nextTier.name}"></progress></div>`
    : '<p class="muted">Highest tier earned</p>';
  return `${passportArcade(personId, info, safe)}<div class="passport-layout"><div class="stack">
    ${creditCard(people[personId].name, info.score, info.tier)}
    ${progress}
    ${passportEventPass()}
    <div data-widget="personal-qr"></div>
    <div class="metrics"><div><strong>${info.records.length}</strong><small>Verified shifts</small></div>
    <div><strong>${info.hours}</strong><small>Volunteer hours</small></div></div>
    <section class="card"><h2>Share your passport</h2>
    <p class="muted">Create a snapshot of your completed roles, points and badges.</p>
    ${button('share', 'Create shareable Passport link', '', true)}<div id="share-output"></div></section>
    </div><div class="stack">
    <section class="card"><h2>Reliability tier</h2>
    <p>${pill(info.reliability)}</p>
    <details><summary>How tiers work</summary>
      <ul class="list">
        <li><strong>New</strong> · Your first verified attendance is still ahead.</li>
        <li><strong>Building a record</strong> · You have started recording attendance.</li>
        <li><strong>Consistent</strong> · At least three recorded attendance outcomes, with on-time arrivals for at least two out of every three.</li>
      </ul>
      <p class="muted">Confirmed no-shows count towards reliability. Releases before attendance is recorded and unaccepted offers are excluded.</p>
    </details>
    ${info.noShows.length ? `<h3>Recorded no-shows</h3><ul class="list">${info.noShows.map(absence =>
      `<li>${safe(absence.eventName)} · ${safe(roles[absence.role].title)}</li>`).join('')}</ul>` : ''}
    </section>
    <section class="card"><h2>Briefing game</h2>
    ${latest ? `<p><strong>${attempts.length} practice ${attempts.length === 1 ? 'run' : 'runs'} completed</strong> · Latest: ${latest.seconds}s · ${latest.mistakes} retries</p>` : ''}
    ${state.missionStamps?.[personId]?.rehearsal
      ? `<p><strong>Doors Open complete</strong> · ${state.missionStamps[personId].rehearsal.seconds}s · ${state.missionStamps[personId].rehearsal.mistakes} retries</p>`
      : latest ? '' : '<p>Practise the Hacks of Kindness opening before your shift.</p>'}
    <div class="actions">${button('view', 'Open briefing game', 'mission')}${button('view', 'See awards & badges', 'awards', true)}</div>
    </section>
    <section class="card"><h2>Event history</h2>${historyMarkup(info.records)}</section>
    <section class="card passport-meta"><div><h2>Skills and badges</h2>
    <p>${info.skills.length ? info.skills.map(skill => pill(skill)).join(' ') : 'Skills appear after your first verified shift.'}</p>
    ${earnedMedals(info.earned) || '<p>Your earned awards will appear here.</p>'}</div>
    ${legacyBriefingHistory(personId, info)}</section></div></div>`;
}

function passportEventPass() {
  const entry = shiftFor(personId);
  if (!entry) return '';
  const [role, shift] = entry;
  if (['arrived', 'completed'].includes(shift.status) || (shift.passCode && passReady(shift))) {
    return '<div data-widget="pass"></div>';
  }
  if (passReady(shift)) return button('issue-pass', 'Issue event pass', role);
  return '';
}

function creditCard(name, score, tier) {
  return `<section class="credit-card" data-tier="${safe(tier.toLowerCase())}" aria-label="Volunteer Credit card">
    <div class="credit-top"><span class="credit-issuer"><span class="credit-issuer-icon" aria-hidden="true">✦</span>Volunteer Credit</span>
    <span class="credit-tier">${safe(tier)}</span></div>
    <div class="credit-score"><small>Passport points</small><strong>${safe(score)}</strong></div>
    <div class="credit-bottom"><span><small>Volunteer</small><strong>${safe(name)}</strong></span><span class="credit-chip" aria-hidden="true"></span></div></section>`;
}

function historyMarkup(records) {
  return records.length ? records.slice().reverse().map(record =>
    `<div class="row"><div><strong>${safe(record.eventName)}</strong><small>${roles[record.role].title} · ${record.hours} hours</small></div>
    ${record.stamp ? '<span class="event-stamp">✦ Event stamp</span>' : ''}${pill('+' + credit(record) + ' points')}</div>`).join('') : '<p class="muted">No verified shifts yet.</p>';
}

function legacyBriefingHistory(id, info) {
  const entries = new Map(info.records.filter(record => Number.isInteger(record.gameScore))
    .map(record => [record.eventName, record.gameScore]));
  for (const [key, item] of Object.entries(state.rosters)) {
    const shift = Object.values(item.assigned).find(assignment => assignment.person === id);
    const score = item.briefings?.[id] ?? shift?.gameScore;
    if (Number.isInteger(score)) entries.set(events[key].title, score);
  }
  return entries.size ? `<div><h3>Past briefings</h3><ul class="list">${Array.from(entries, ([name, score]) => `<li>${safe(name)} · ${score}/3 first try</li>`).join('')}</ul></div>` : '';
}

function organiserVolunteerOptions(role, pool) {
  const recommended = candidates(role);
  const order = [...new Set([...recommended, ...pool])];
  return '<option value="" selected disabled>Choose a volunteer</option>' + order.map(id => {
    const blocked = invitationBlock(id, role);
    const applied = roster().applicants.includes(id);
    const status = blocked || (recommended[0] === id ? 'Recommended' : !applied ? 'Direct invite' :
      selectedRoles(id).includes(role) ? waitingLabel(id) : 'Role not chosen');
    return `<option value="${safe(id)}"${blocked ? ' disabled' : ''}>${safe(people[id].name + ' · ' + status)}</option>`;
  }).join('');
}

function organiserPage() {
  const count = assignments().filter(([role, shift]) => roles[role].group === 'Check-in' && coverageStatuses.includes(shift.status)).length;
  const applicants = sortByWaiting(roster().applicants);
  const pool = [...applicants, ...Object.keys(people).filter(id => !applicants.includes(id))];
  const shiftRows = Object.entries(roles).map(([id, role]) => {
    const shift = roster().assigned[id];
    const remaining = candidates(id);
    const detail = shift ? `${people[shift.person].name} · ${safe(shift.reason || 'Shift offered')}` : 'Unfilled';
    let actions = '';
    if (!shift) {
      const canInvite = pool.some(person => !invitationBlock(person, id));
      actions = `<form class="actions inline-form" data-offer="${id}">
        <select name="applicant" aria-label="Volunteer for ${role.title}" required>${organiserVolunteerOptions(id, pool)}</select>
        <button class="btn secondary" type="submit"${canInvite ? '' : ' disabled'}>Offer shift</button></form>
        ${canInvite ? '' : '<p class="muted">No volunteer is currently eligible and available for this shift.</p>'}`;
    }
    if (shift?.status === 'lateReply') {
      actions = `<div class="actions">
        ${shift.organiserWaiting ? pill('Waiting for arrival', true) : button('wait-for-late', 'Wait for volunteer', id, true)}
        ${remaining.length ? button('replace-late', 'Offer to next candidate', id) : ''}
      </div>`;
    }
    if (shift?.status === 'arrived') actions = verificationForm(id, shift);
    if (noShowStatuses.includes(shift?.status)) actions = `<div class="actions">${button('mark-no-show', 'Mark as no-show', id, true)}</div>`;
    if (shift?.status === 'briefing') actions = `<div class="actions">${button('release-incomplete-briefing', 'Release incomplete briefing', id, true)}</div>`;
    return `<div class="row"><div><h3>${role.title}</h3><small>${detail}</small></div>
      ${pill(shift ? statusLabels[shift.status] : 'Open', !shift || pendingStatuses.includes(shift.status))}${actions}</div>`;
  }).join('');
  const applicantRows = pool.map(id => {
    const info = profile(id);
    const entry = shiftFor(id);
    const applied = roster().applicants.includes(id);
    const status = entry ? statusLabels[entry[1].status] : roster().noShows?.[id] ? 'No-show' : roster().cancelled.includes(id) ? 'Released' : applied ? 'Waiting' : 'Not applied';
    const qualified = Object.entries(roles).filter(([role]) => eligible(id, role)).map(([, role]) => role.title);
    const preferences = roster().roleApplications?.[id]?.roles;
    const choices = preferences ? preferences.map(role => roles[role].title).join(', ') :
      applied ? 'Open to all eligible roles (demo default)' : 'No role choices yet';
    return `<div class="row"><div><strong>${safe(people[id].name)}</strong><small>${info.records.length ? 'Returning' : 'Newcomer'}${applied ? ' · ' + waitingLabel(id) : ''}</small>
      <small><strong>Eligible for</strong> · ${safe(qualified.join(', '))}</small>
      <small><strong>Role choices</strong> · ${safe(choices)}</small>
      <small>Reliability · ${safe(info.reliability)}</small>
      ${info.noShows.length ? `<small>Recorded no-shows · ${info.noShows.length}</small>` : ''}
      <small><strong>Verified event history</strong></small>
      ${info.records.length ? `<ul class="list organiser-history">${info.records.slice().reverse().map(record =>
        `<li>${safe(record.eventName)} · ${safe(roles[record.role].title)}</li>`).join('')}</ul>` : '<small>No verified shifts yet.</small>'}
      ${info.skills.length ? `<small>${safe(info.skills.join(' · '))}</small>` : ''}</div>${pill(status, status === 'Waiting')}</div>`;
  }).join('');
  return `<div class="columns"><section class="card"><div class="toolbar"><h2>Live shift coverage</h2>${pill('Check-in ' + count + '/2 confirmed', count < 2)}</div>
    <p class="muted">Coverage counts confirmed, checked-in and verified shifts. Late arrivals are flagged for follow-up.</p>
    ${Object.keys(roles).some(role => !roster().assigned[role] && candidates(role).length) ? button('initial-offers', 'Send suggested offers') : ''}
    ${shiftRows}</section><div class="stack">
    <section class="card"><h2>All volunteers</h2>
    <p class="muted">Review each volunteer’s event history and role choices. Use a shift dropdown to invite an eligible volunteer. They can accept or decline.</p>
    ${applicantRows}</section>
    <section class="card"><div data-widget="scan"></div><div id="passport-scan-preview" class="passport-scan-preview"></div></section></div></div>`;
}

function verificationForm(role, shift) {
  return `<form class="verify" data-verify="${role}"><fieldset><legend>Verify volunteer service</legend>
    <p>Completing this verifies ${event().hours} hours and awards completion points. Select any additional contributions.</p>
    <label class="option"><input type="checkbox" name="onTime"${shift.wasLate ? '' : ' checked'}> Arrived on time</label>
    <label class="option"><input type="checkbox" name="mentored"> Helped a newcomer</label>
    <label class="option"><input type="checkbox" name="feedback"> Received positive organiser feedback</label>
    <button class="btn" type="submit">Verify shift and award points</button></fieldset></form>`;
}

function drillWidget() {
  return '<div data-widget="drill"></div>';
}

function sharePassport() {
  const info = profile(personId);
  const summary = { person: personId, name: people[personId].name, events: info.records.map(record => record.eventName),
    roles: [...new Set(info.records.map(record => record.role))], score: info.score, hours: info.hours,
    awards: info.earned.map(award => award.id) };
  const url = new URL(location.href);
  url.hash = new URLSearchParams({ passport: JSON.stringify(summary) }).toString();
  const output = document.querySelector('#share-output');
  output.innerHTML = `<label for="share-url">Share this link</label><input id="share-url" class="share-url" readonly>
    <p><a id="open-share" target="_blank" rel="noopener">Open shared Passport</a></p>`;
  const input = output.querySelector('input');
  input.value = url.href;
  output.querySelector('a').href = url.href;
  input.focus();
  input.select();
}

function showShared() {
  const data = new URLSearchParams(location.hash.slice(1)).get('passport');
  if (!data) return false;
  let summary;
  try { summary = JSON.parse(data); } catch { return false; }
  if (!summary || !Array.isArray(summary.events) ||
      !Array.isArray(summary.roles) || !Array.isArray(summary.awards)) return false;
  const name = Object.hasOwn(people, summary.person) ? people[summary.person].name :
    typeof summary.name === 'string' ? summary.name.trim().slice(0, 50) : '';
  if (!name) return false;
  const roleNames = summary.roles.filter(id => Object.hasOwn(roles, id)).map(id => roles[id].title);
  const earned = awards.filter(award => summary.awards.includes(award.id));
  document.body.classList.add('shared');
  document.querySelector('.sidebar').hidden = true;
  document.querySelector('#breadcrumb').textContent = 'Shared passport';
  document.querySelector('#page-icon').textContent = '▤';
  document.querySelector('#event-title').textContent = name;
  document.querySelector('#event-time').textContent = 'Shared Volunteer Passport';
  const score = Number.isSafeInteger(summary.score) && summary.score >= 0 ? summary.score : 0;
  workspace.innerHTML = `${creditCard(name, score, tierFor(score))}
    <section class="card"><h2>Volunteer achievements</h2>
    <p><strong>${Number(summary.hours) || 0}</strong> volunteer hours</p>
    <p>${roleNames.map(name => pill(name)).join(' ')}</p>${earnedMedals(earned)}
    <ul class="list">${summary.events.slice(0, 25).map(name => `<li>${safe(name)}</li>`).join('')}</ul>
    <p class="muted">Volunteer-shared prototype snapshot. Its contents are not independently verifiable.</p>
    <a href="${safe(location.pathname)}">Open the demo</a></section>`;
  return true;
}

workspace.addEventListener('error', event => {
  if (event.target.matches('.event-art img')) event.target.hidden = true;
}, true);

document.addEventListener('click', click => {
  const control = click.target.closest('button[data-action]');
  if (!control) return;
  const { action, value } = control.dataset;
  const shift = roster().assigned[value];
  switch (action) {
    case 'view': setView(value); break;
    case 'edit-profile':
      editingProfile = true;
      render();
      workspace.querySelector('#passport-display-name')?.focus();
      break;
    case 'profile-pick':
      if (!Object.hasOwn(people, value)) return;
      if (!state.personalProfile) personId = value;
      setView('passport');
      workspace.querySelector('#passport-name')?.focus();
      break;
    case 'scenario':
      if (!Object.hasOwn(events, value)) return;
      eventId = value;
      setView('volunteer');
      document.querySelector('#event-title').scrollIntoView({ block: 'nearest' });
      document.querySelector('#event-title').focus({ preventScroll: true });
      break;
    case 'reset':
      if (!window.confirm('Reset this browser’s demo records?')) return;
      if (state.personalProfile) delete people[state.personalProfile.id];
      state = initialState(); personId = null; editingProfile = false;
      eventId = 'community'; view = 'volunteer'; announce('Demo reset.'); break;
    case 'initial-offers': {
      const offered = Object.keys(roles).map(role => offer(role)).filter(Boolean).length;
      announce(offered + (offered === 1 ? ' shift offer sent.' : ' shift offers sent.')); break;
    }
    case 'accept':
      if (shift?.person !== personId || shift.status !== 'offered') return;
      shift.status = 'briefing';
      announce('Shift accepted. Complete the skills relay to unlock your pass.'); break;
    case 'late-reply':
      if (shift?.person !== personId || shift.status !== 'offered') return;
      shift.status = 'lateReply'; shift.wasLate = true;
      announce('The organiser can see that you’ll arrive after briefing.'); break;
    case 'wait-for-late':
      if (view !== 'organiser' || shift?.status !== 'lateReply' || shift.organiserWaiting) return;
      shift.organiserWaiting = true;
      announce('The organiser will wait. Opening coverage remains unfilled until check-in.'); break;
    case 'replace-late':
      if (view !== 'organiser' || shift?.status !== 'lateReply' || !candidates(value).length) return;
      releaseShift(value, shift); break;
    case 'mark-no-show':
      if (view !== 'organiser' || !noShowStatuses.includes(shift?.status)) return;
      if (!window.confirm('Confirm that ' + people[shift.person].name + ' missed this confirmed shift after their expected arrival time. Record a no-show and reopen the shift?')) return;
      roster().noShows ??= {};
      roster().noShows[shift.person] = { role: value, recordedAt: new Date().toISOString() };
      releaseShift(value, shift, 'No-show recorded. Shift reopened.');
      break;
    case 'release-incomplete-briefing':
      if (view !== 'organiser' || shift?.status !== 'briefing') return;
      if (!window.confirm('Release this shift because the briefing is still incomplete?')) return;
      releaseShift(value, shift, 'Incomplete briefing. Shift reopened.');
      break;
    case 'release':
      if (shift?.person !== personId || !releasableStatuses.includes(shift.status)) return;
      releaseShift(value, shift); break;
    case 'late':
      if (shift?.person !== personId || shift.status !== 'confirmed') return;
      shift.status = 'late'; shift.wasLate = true; announce('The organiser can see that you’re running late.'); break;
    case 'issue-pass':
      if (shift?.person !== personId || !passReady(shift) || shift.passCode) return;
      shift.passCode = issueEventCode();
      announce('Event pass is ready.'); break;
    case 'share': sharePassport(); break;
  }
});

document.addEventListener('change', change => {
  if (change.target === eventSelect && Object.hasOwn(events, eventSelect.value)) eventId = eventSelect.value;
  else return;
  render();
  announcement.textContent = '';
});

workspace.addEventListener('submit', submit => {
  const form = submit.target;
  if (form.hasAttribute('data-personal-profile')) {
    submit.preventDefault();
    const fields = new FormData(form);
    const name = fields.get('name').trim();
    const avatar = fields.get('avatar');
    if (!name || name.length > 50 || !Object.hasOwn(avatarStyles, avatar)) {
      announcement.textContent = 'Enter your name and choose an avatar.';
      return;
    }
    const id = state.personalProfile?.id ?? 'v' + crypto.randomUUID().replaceAll('-', '').slice(0, 12);
    state.personalProfile = { id, name, avatar };
    people[id] = { name, avatar, daysWaiting: 0 };
    personId = id;
    editingProfile = false;
    announce('Your Volunteer Passport was saved.');
    return;
  }
  if (form.hasAttribute('data-role-application')) {
    submit.preventDefault();
    const id = form.dataset.roleApplication;
    const scanned = form.hasAttribute('data-scanned-applicant');
    if (scanned ? view !== 'organiser' || id !== pendingApplicant : view !== 'volunteer' || id !== personId) return;
    if (roster().cancelled.includes(id) || shiftFor(id)) return;
    const requested = [...new Set(new FormData(form).getAll('role'))];
    if (!requested.length || requested.some(role => !Object.hasOwn(roles, role) || !eligible(id, role))) {
      const error = form.querySelector('[data-role-error]');
      error.textContent = 'Choose at least one role you’re eligible for.';
      error.hidden = false;
      return;
    }
    const alreadyApplied = roster().applicants.includes(id);
    roster().roleApplications ??= {};
    const appliedAt = roster().roleApplications[id]?.appliedAt ??
      Date.now() - (alreadyApplied ? people[id].daysWaiting * dayMs : 0);
    roster().roleApplications[id] = { roles: requested, appliedAt };
    if (!alreadyApplied) roster().applicants.push(id);
    announce(scanned ? people[id].name + ' was added to the applicant list.' :
      alreadyApplied ? 'Role choices updated. Your waiting time was kept.' : 'Application submitted.');
    return;
  }
  const { offer: offerRole, verify } = form.dataset;
  if (!offerRole && !verify) return;
  submit.preventDefault();
  const fields = new FormData(form);
  if (offerRole) {
    const preferred = fields.get('applicant');
    if (view !== 'organiser' || !preferred) return;
    const id = offer(offerRole, preferred);
    if (id) announce(people[id].name + ' was offered the shift.');
    return;
  }
  if (verify) {
    const shift = roster().assigned[verify];
    if (shift?.status !== 'arrived' || shift.reward) return;
    shift.status = 'completed';
    shift.reward = { hours: event().hours, onTime: fields.has('onTime'), mentored: fields.has('mentored'), feedback: fields.has('feedback') };
    announce(people[shift.person].name + ' earned ' + credit(shift.reward) + ' points.');
    return;
  }
});

if (!showShared()) render();
