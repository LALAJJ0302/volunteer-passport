'use strict';

const storageKey = 'volunteer-passport-demo-v2';
const workspace = document.querySelector('#workspace');
const announcement = document.querySelector('#announcement');
const eventSelect = document.querySelector('#event-select');
const identity = document.querySelector('#identity');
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
  game: { label: 'Game', title: 'Briefing game', icon: '◇' },
  awards: { label: 'Awards', title: 'Awards', icon: '☆' },
  passport: { label: 'Passport', title: 'Volunteer passport', icon: '▤' },
  organiser: { label: 'Organiser', title: 'Event operations', icon: '⊞' },
};
const start = new URLSearchParams(location.search);
let state = readState();
let view = Object.hasOwn(pageInfo, start.get('view')) ? start.get('view') : 'volunteer';
let personId = Object.hasOwn(people, start.get('volunteer')) ? start.get('volunteer') : 'maya';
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
      if (shift.status === 'completed') shift.reward = { hours: 2, onTime: false, mentored: false, feedback: false };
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
const activeStatuses = ['confirmed', 'late', 'arrived', 'completed'];
const coverageStatuses = ['confirmed', 'arrived', 'completed'];

function recordList(id) {
  const past = state.past.flatMap(item => item.records.filter(record => record.person === id)
    .map(record => ({ ...record, eventName: item.title })));
  const current = Object.entries(state.rosters).flatMap(([key, item]) =>
    Object.entries(item.assigned).filter(([, shift]) => shift.person === id && shift.reward)
      .map(([role, shift]) => ({ ...shift.reward, role, gameScore: shift.gameScore, eventName: events[key].title })));
  return [...past, ...current];
}

function credit(record) {
  return scoreRules.completion + (record.onTime ? scoreRules.punctuality : 0) +
    (record.mentored ? scoreRules.mentoring : 0) + (record.feedback ? scoreRules.feedback : 0);
}

function profile(id) {
  const records = recordList(id);
  const score = records.reduce((total, record) => total + credit(record), 0);
  const tier = tierFor(score);
  const earned = awards.filter(award => award.tally(records) >= award.goal);
  return { records, score, tier, earned, hours: records.reduce((total, record) => total + record.hours, 0),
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

function candidates(role, override = null) {
  return roster().applicants.filter(id => id !== override && !roster().cancelled.includes(id) &&
    !shiftFor(id) && eligible(id, role))
    .map(id => ({ id, score: profile(id).score }))
    .sort((a, b) => b.score - a.score || people[b.id].daysWaiting - people[a.id].daysWaiting || a.id.localeCompare(b.id))
    .map(item => item.id);
}

function offer(role, preferred) {
  if (roster().assigned[role]) return null;
  const available = candidates(role);
  const id = preferred || available[0];
  if (!available.includes(id)) return null;
  const reason = role === 'lead' ? 'Verified lead experience' : role === 'buddy' ? 'Reserved newcomer place' :
    preferred ? 'Organiser selected an eligible applicant' : 'Highest credit score, then longest waiting';
  roster().assigned[role] = { person: id, status: 'offered', reason, game: { step: 0, firstTry: 0, missed: false } };
  return id;
}

function announce(message = '') {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Session state remains usable when local storage is unavailable.
  }
  render();
  announcement.textContent = message;
}

function setView(next) {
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

function render() {
  document.querySelectorAll('[data-action="view"]').forEach(item => {
    item.setAttribute('aria-pressed', String(item.dataset.value === view));
  });
  const page = pageInfo[view];
  document.querySelector('#breadcrumb').textContent = page.label;
  document.querySelector('#page-icon').textContent = page.icon;
  document.querySelector('#event-title').textContent = page.title ?? event().title;
  const subtitle = document.querySelector('#event-time');
  if (view === 'passport' || view === 'awards') {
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
  identity.innerHTML = options(Object.entries(people).map(([id, item]) => [id, item.name]), personId);
  const pages = { volunteer: volunteerPage, game: gamePage, awards: awardsPage, passport: passportPage, organiser: organiserPage };
  workspace.innerHTML = pages[view]();
}

function roleCard(roleId, shift) {
  const role = roles[roleId];
  return `<div class="toolbar"><h2>${role.title}</h2>${pill(statusLabels[shift.status], ['offered', 'late'].includes(shift.status))}</div>
    <p><strong>${event().source ? 'Demo briefing at' : 'Meet at'} ${event().time}</strong> · ${event()[role.location]}</p>
    <p class="muted">Why you were offered this shift · ${safe(shift.reason || 'See the public selection rules.')}</p>
    <ul class="checks">${role.duties.map(duty => `<li>${duty}</li>`).join('')}</ul>`;
}

function volunteerPage() {
  const entry = shiftFor(personId);
  let content = `<h2>Volunteer callout</h2><p>Help welcome guests, support the event floor or lead the check-in team.</p>
    <p>${Object.values(roles).length} shifts · Including a place reserved for a first-time volunteer</p>
    ${button('apply', event().source ? 'Apply in demo' : 'Apply to volunteer')}`;
  if (roster().applicants.includes(personId)) {
    content = `<h2>Your application</h2>${pill('In the applicant pool', true)}
      <p>Your organiser will send you a shift offer if a matching place is available. Your event status appears here.</p>`;
  }
  if (roster().cancelled.includes(personId)) content = '<h2>Shift released</h2><p>The place is available for the next eligible volunteer. Your existing points and badges stay with you.</p>';
  if (entry) {
    const [role, shift] = entry;
    content = roleCard(role, shift);
    if (shift.status === 'offered') content += `<p>Complete three short scenarios to confirm your place.</p>
      <div class="actions">${button('view', 'Play the pre-event game', 'game')}${button('release', 'Release my spot', role, true)}</div>`;
    if (['confirmed', 'late'].includes(shift.status)) content += `<div class="actions">${button('arrive', 'Check in at the event', role)}
      ${shift.status === 'confirmed' ? button('late', 'I’m running late', role, true) : ''}${button('release', 'Release my spot', role, true)}</div>`;
    if (shift.status === 'arrived') content += '<p>You’re checked in. The organiser can verify your service after the event.</p>';
    if (shift.status === 'completed') content += button('view', 'See earned rewards', 'awards');
  }
  const demoNote = event().source ? '<p class="demo-note">This is a practice roster. Demo applications do not reach the event organiser.</p>' : '';
  return `<div class="columns"><section class="card">${demoNote}${content}</section>
    <section class="card"><h2>How places are offered</h2><ol class="list">
    <li>An experienced volunteer leads check-in.</li><li>One check-in place is reserved for a newcomer.</li>
    <li>Applicants for the open shift are ranked by Passport points, then by time spent waiting.</li></ol></section></div>
    ${eventDiscovery()}`;
}

function eventDiscovery() {
  const cards = Object.entries(events).filter(([, listing]) => listing.source).map(([id, listing]) =>
    `<article class="card event-card"><span class="event-category">${listing.category}</span>
      <h3>${safe(listing.title)}</h3><p>${safe(listing.when)}</p>
      ${listing.venue ? `<p>${safe(listing.venue)}</p>` : ''}
      <div class="event-links"><a href="${safe(listing.source)}" target="_blank" rel="noopener noreferrer">Official listing ↗</a>
      ${id === eventId ? '<span class="muted">Current demo</span>' : button('scenario', 'Try demo roster', id, true)}</div></article>`);
  return `<section class="event-discovery" aria-labelledby="event-discovery-title"><h2 id="event-discovery-title">Sydney event listings</h2>
    <p class="muted">Public organiser listings found with Exa. Each demo roster uses sample shifts.</p>
    <div class="event-grid">${cards.join('')}</div></section>`;
}

function gamePage() {
  const entry = shiftFor(personId);
  if (!entry) return `<section class="card"><h2>Pre-event game</h2><p>A short scenario game unlocks when you receive a shift offer for this event.</p>
    ${button('view', 'See your application', 'volunteer', true)}</section>`;
  const [role, shift] = entry;
  const scenes = questionSet(event(), role);
  if (activeStatuses.includes(shift.status)) return `<div class="columns"><section class="card">
    <h2>Game complete</h2>${pill('Shift confirmed')}<p>${Number.isInteger(shift.gameScore) ? 'First-try score · ' + shift.gameScore + '/' + scenes.length : 'Briefing completed'}.</p>
    <p>You’re ready for your ${roles[role].title.toLowerCase()} shift.</p>${button('view', 'Back to my shift', 'volunteer')}</section>
    <section class="card">${roleCard(role, shift)}</section></div>`;
  const progress = shift.game || { step: 0, firstTry: 0, missed: false };
  const scene = scenes[progress.step];
  return `<div class="columns"><section class="card"><div class="toolbar"><h2>Pre-event game</h2>${pill('Scenario ' + (progress.step + 1) + ' of ' + scenes.length)}</div>
    <progress max="${scenes.length}" value="${progress.step}" aria-label="Scenarios completed"></progress>
    <form id="game-form"><fieldset><legend>${safe(scene.prompt)}</legend>
    ${scene.options.map((text, index) => `<label class="option"><input type="radio" name="answer" value="${index}" required> ${safe(text)}</label>`).join('')}</fieldset>
    <button class="btn" type="submit">${progress.step === scenes.length - 1 ? 'Finish game and confirm' : 'Check answer'}</button></form>
    <p class="muted">Wrong answers explain what to do and can be retried. Your first-try score is saved in your Passport.</p></section>
    <section class="card">${roleCard(role, shift)}</section></div>`;
}

function awardsPage() {
  const result = profile(personId);
  return `<div class="columns"><section class="card"><div class="toolbar"><h2>Badge collection</h2>${pill(result.tier)}</div>
    <p><strong class="stat">${result.score}</strong> Passport points across all events</p>
    <div class="awards-grid">${awards.map(award => {
      const count = Math.min(award.tally(result.records), award.goal);
      return `<article class="badge"><strong>${award.icon} ${award.name}</strong><p>${award.description}</p>
        ${pill(count >= award.goal ? 'Earned' : count + '/' + award.goal, count < award.goal)}</article>`;
    }).join('')}</div></section><section class="card"><h2>How to earn points</h2>
    <ul class="list"><li>+${scoreRules.completion} for a verified completed shift</li><li>+${scoreRules.punctuality} for arriving on time</li>
    <li>+${scoreRules.mentoring} for helping a newcomer</li><li>+${scoreRules.feedback} for positive organiser feedback</li></ul>
    <p>${tiers.map(item => pill(item.name + ' · ' + item.threshold)).join(' ')}</p>
    <p class="muted">Points are awarded once after organiser verification. Cancellations and missed shifts do not deduct points. These demo points are separate from MLAI’s existing Roo points.</p></section></div>`;
}

function passportPage() {
  const info = profile(personId);
  const nextTier = tiers.find(tier => tier.threshold > info.score);
  const progress = nextTier ? `<div class="tier-progress"><p>${nextTier.threshold - info.score} points to ${nextTier.name}</p>
    <progress max="${nextTier.threshold}" value="${info.score}" aria-label="Progress to ${nextTier.name}"></progress></div>`
    : '<p class="muted">Highest tier earned</p>';
  return `<div class="passport-layout"><div class="stack">
    ${creditCard(people[personId].name, info.score, info.tier)}
    ${progress}
    <div class="metrics"><div><strong>${info.records.length}</strong><small>Verified shifts</small></div>
    <div><strong>${info.hours}</strong><small>Volunteer hours</small></div></div>
    <section class="card"><h2>Share your passport</h2>
    <p class="muted">Create a snapshot of your completed roles, points and badges.</p>
    ${button('share', 'Create shareable Passport link', '', true)}<div id="share-output"></div></section>
    </div><div class="stack">
    <section class="card"><h2>Event history</h2>${historyMarkup(info.records)}</section>
    <section class="card passport-meta"><div><h2>Skills and badges</h2>
    <p>${info.skills.length ? info.skills.map(skill => pill(skill)).join(' ') : 'Skills appear after your first verified shift.'}</p>
    <p>${info.earned.length ? info.earned.map(award => pill(award.icon + ' ' + award.name)).join(' ') : 'Your earned awards will appear here.'}</p></div>
    <div><h3>Briefing game history</h3>${gameHistory(personId, info)}</div></section></div></div>`;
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
    ${pill('+' + credit(record) + ' points')}</div>`).join('') : '<p class="muted">No verified shifts yet.</p>';
}

function gameHistory(id, info) {
  const entries = new Map(info.records.filter(record => Number.isInteger(record.gameScore))
    .map(record => [record.eventName, record.gameScore]));
  for (const [key, item] of Object.entries(state.rosters)) {
    const shift = Object.values(item.assigned).find(assignment => assignment.person === id);
    const score = item.briefings?.[id] ?? shift?.gameScore;
    if (Number.isInteger(score)) entries.set(events[key].title, score);
  }
  return entries.size ? `<ul class="list">${Array.from(entries, ([name, score]) => `<li>${safe(name)} · ${score}/3 first try</li>`).join('')}</ul>` : '<p class="muted">Complete a pre-event game to record your first score.</p>';
}

function organiserPage() {
  const count = assignments().filter(([role, shift]) => roles[role].group === 'Check-in' && coverageStatuses.includes(shift.status)).length;
  const shiftRows = Object.entries(roles).map(([id, role]) => {
    const shift = roster().assigned[id];
    const remaining = candidates(id);
    const detail = shift ? `${people[shift.person].name} · ${safe(shift.reason || 'Shift offered')}` : 'Unfilled';
    let actions = '';
    if (!shift && remaining.length) {
      const choices = remaining.map(id => [id, people[id].name + ' · ' + profile(id).score + ' points']);
      actions = `<form class="actions inline-form" data-offer="${id}"><select name="applicant" aria-label="Eligible applicant for ${role.title}">${options(choices)}</select>
        <button class="btn secondary" type="submit">Offer shift</button></form>`;
    }
    if (shift?.status === 'arrived') actions = verificationForm(id, shift);
    return `<div class="row"><div><h3>${role.title}</h3><small>${detail}</small></div>
      ${pill(shift ? statusLabels[shift.status] : 'Open', !shift || ['offered', 'late'].includes(shift.status))}${actions}</div>`;
  }).join('');
  const pool = roster().applicants.slice().sort((a, b) => profile(b).score - profile(a).score || people[b].daysWaiting - people[a].daysWaiting);
  const applicantRows = pool.map(id => {
    const info = profile(id);
    const entry = shiftFor(id);
    const status = entry ? statusLabels[entry[1].status] : roster().cancelled.includes(id) ? 'Released' : 'Waiting';
    return `<div class="row"><div><strong>${people[id].name}</strong><small>${info.records.length ? 'Returning' : 'Newcomer'} · ${info.score} points · ${people[id].daysWaiting} days waiting</small>
      <small>${info.skills.join(' · ') || 'No verified skills yet'}</small></div>${pill(status, status === 'Waiting')}</div>`;
  }).join('');
  return `<div class="columns"><section class="card"><div class="toolbar"><h2>Live shift coverage</h2>${pill('Check-in ' + count + '/2 confirmed', count < 2)}</div>
    <p class="muted">Coverage counts confirmed, checked-in and verified shifts. Late arrivals are flagged for follow-up.</p>
    ${Object.keys(roles).some(role => !roster().assigned[role] && candidates(role).length) ? button('initial-offers', 'Send suggested offers') : ''}
    ${shiftRows}</section><div class="stack"><section class="card"><h2>Ranked applicants</h2>
    <p class="muted">Ranked by verified Passport points. Lead experience and the newcomer reservation determine who is eligible for those roles.</p>
    ${applicantRows}</section></div></div>`;
}

function verificationForm(role, shift) {
  return `<form class="verify" data-verify="${role}"><fieldset><legend>Verify volunteer service</legend>
    <p>Completing this verifies ${event().hours} hours and awards completion points. Select any additional contributions.</p>
    <label class="option"><input type="checkbox" name="onTime"${shift.wasLate ? '' : ' checked'}> Arrived on time</label>
    <label class="option"><input type="checkbox" name="mentored"> Helped a newcomer</label>
    <label class="option"><input type="checkbox" name="feedback"> Received positive organiser feedback</label>
    <button class="btn" type="submit">Verify shift and award points</button></fieldset></form>`;
}

function sharePassport() {
  const info = profile(personId);
  const summary = { person: personId, events: info.records.map(record => record.eventName),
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
  if (!summary || !Object.hasOwn(people, summary.person) || !Array.isArray(summary.events) ||
      !Array.isArray(summary.roles) || !Array.isArray(summary.awards)) return false;
  const roleNames = summary.roles.filter(id => Object.hasOwn(roles, id)).map(id => roles[id].title);
  const earned = awards.filter(award => summary.awards.includes(award.id));
  document.body.classList.add('shared');
  document.querySelector('.sidebar').hidden = true;
  document.querySelector('#breadcrumb').textContent = 'Shared passport';
  document.querySelector('#page-icon').textContent = '▤';
  document.querySelector('#event-title').textContent = people[summary.person].name;
  document.querySelector('#event-time').textContent = 'Shared Volunteer Passport';
  const score = Number.isSafeInteger(summary.score) && summary.score >= 0 ? summary.score : 0;
  workspace.innerHTML = `${creditCard(people[summary.person].name, score, tierFor(score))}
    <section class="card"><h2>Volunteer achievements</h2>
    <p><strong>${Number(summary.hours) || 0}</strong> volunteer hours</p>
    <p>${roleNames.map(name => pill(name)).join(' ')}</p><p>${earned.map(award => pill(award.name)).join(' ')}</p>
    <ul class="list">${summary.events.slice(0, 25).map(name => `<li>${safe(name)}</li>`).join('')}</ul>
    <p class="muted">Volunteer-shared prototype snapshot. Its contents are not independently verifiable.</p>
    <a href="${safe(location.pathname)}">Open the demo</a></section>`;
  return true;
}

document.addEventListener('click', click => {
  const control = click.target.closest('button[data-action]');
  if (!control) return;
  const { action, value } = control.dataset;
  const shift = roster().assigned[value];
  switch (action) {
    case 'view': setView(value); break;
    case 'scenario':
      if (!Object.hasOwn(events, value)) return;
      eventId = value;
      setView('volunteer');
      document.querySelector('#event-title').scrollIntoView({ block: 'nearest' });
      document.querySelector('#event-title').focus({ preventScroll: true });
      break;
    case 'reset':
      if (!window.confirm('Reset this browser’s demo records?')) return;
      state = initialState(); personId = 'maya'; eventId = 'community'; view = 'volunteer'; announce('Demo reset.'); break;
    case 'apply':
      if (roster().applicants.includes(personId)) return;
      roster().applicants.push(personId); announce('Application submitted.'); break;
    case 'initial-offers': {
      const offered = Object.keys(roles).map(role => offer(role)).filter(Boolean).length;
      announce(offered + (offered === 1 ? ' shift offer sent.' : ' shift offers sent.')); break;
    }
    case 'release': {
      if (shift?.person !== personId || !['offered', 'confirmed', 'late'].includes(shift.status)) return;
      roster().cancelled.push(personId);
      delete roster().assigned[value];
      const replacement = offer(value);
      announce(replacement ? people[replacement].name + ' was offered the released shift.' : 'Shift released. No eligible candidate is waiting.');
      break;
    }
    case 'late':
      if (shift?.person !== personId || shift.status !== 'confirmed') return;
      shift.status = 'late'; shift.wasLate = true; announce('The organiser can see that you’re running late.'); break;
    case 'arrive':
      if (shift?.person !== personId || !['confirmed', 'late'].includes(shift.status)) return;
      shift.status = 'arrived'; announce('You’re checked in.'); break;
    case 'share': sharePassport(); break;
  }
});

document.addEventListener('change', change => {
  if (change.target === identity && Object.hasOwn(people, identity.value)) personId = identity.value;
  else if (change.target === eventSelect && Object.hasOwn(events, eventSelect.value)) eventId = eventSelect.value;
  else return;
  render();
  announcement.textContent = '';
});

workspace.addEventListener('submit', submit => {
  submit.preventDefault();
  const form = submit.target;
  const fields = new FormData(form);
  const { offer: offerRole, verify } = form.dataset;
  if (offerRole) {
    const id = offer(offerRole, fields.get('applicant'));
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
  if (form.id !== 'game-form') return;
  const entry = shiftFor(personId);
  if (!entry || entry[1].status !== 'offered') return;
  const [role, shift] = entry;
  const progress = shift.game ??= { step: 0, firstTry: 0, missed: false };
  const scenes = questionSet(event(), role);
  const scene = scenes[progress.step];
  if (fields.get('answer') !== String(scene.correct)) {
    progress.missed = true;
    announce(scene.lesson + ' Try again.');
    return;
  }
  if (!progress.missed) progress.firstTry += 1;
  progress.step += 1;
  progress.missed = false;
  if (progress.step === scenes.length) {
    shift.status = 'confirmed';
    shift.gameScore = progress.firstTry;
    (roster().briefings ??= {})[personId] = shift.gameScore;
    announce('Game complete. Your shift is confirmed.');
  } else {
    announce('Correct. ' + scene.lesson);
  }
});

if (!showShared()) render();
