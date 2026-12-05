'use strict';

const storageKey = 'volunteer-passport-demo-v1';
const people = {
  alex: { name: 'Alex Chen', background: 'Experienced check-in lead', daysWaiting: 19 },
  maya: { name: 'Maya Patel', background: 'First-time volunteer', daysWaiting: 21 },
  sam: { name: 'Sam Nguyen', background: 'First-time volunteer', daysWaiting: 13 },
  ellie: { name: 'Ellie Martin', background: 'Returning volunteer', daysWaiting: 8 },
  jordan: { name: 'Jordan Lee', background: 'Returning volunteer', daysWaiting: 32 },
  aria: { name: 'Aria Wilson', background: 'Returning volunteer', daysWaiting: 16 },
};
const roles = {
  lead: { group: 'Check-in', title: 'Check-in lead', reason: 'Verified check-in lead experience', pool: ['alex'] },
  buddy: { group: 'Check-in', title: 'Check-in buddy', reason: 'Reserved for a first-time volunteer', pool: ['maya', 'sam'] },
  floor: { group: 'Event floor', title: 'Event floor support', reason: 'Longest wait for a shift among eligible applicants', pool: ['ellie', 'jordan', 'aria'] },
};
const states = {
  offered: 'Awaiting briefing', confirmed: 'Confirmed', arrived: 'Checked in',
  completed: 'Completed', late: 'Running late', cancelled: 'Released',
};
const demoInitial = () => ({ assigned: {}, history: {} });
const quiz = {
  checkIn: [
    { question: 'Where do you meet your lead?', options: ['At the foyer desk by 5:30 pm', 'Inside the main room at 6:00 pm'], correct: 0 },
    { question: 'What if a name is missing from the list?', options: ['Turn the guest away', 'Ask the check-in lead to help'], correct: 1 },
  ],
  floor: [
    { question: 'Where do you meet before the doors open?', options: ['By the stage at 5:30 pm', 'At the loading dock at 6:00 pm'], correct: 0 },
    { question: 'What should you do when a walkway gets blocked?', options: ['Leave it for pack-down', 'Clear the route and tell the floor lead'], correct: 1 },
  ],
};

const workspace = document.querySelector('#workspace');
const announcement = document.querySelector('#announcement');
let roster = readRoster();
let view = 'volunteer';
let volunteer = 'maya';

function readRoster() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) ?? demoInitial();
  } catch {
    return demoInitial();
  }
}

function save(message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(roster));
  } catch {
    // The demo remains usable in browsers that block local storage.
  }
  render();
  announcement.textContent = message;
}

function candidates(roleId) {
  return roles[roleId].pool
    .filter(id => !roster.history[id] && !Object.values(roster.assigned).some(shift => shift.person === id))
    .sort((a, b) => people[b].daysWaiting - people[a].daysWaiting || a.localeCompare(b));
}

function offer(roleId) {
  const person = candidates(roleId)[0];
  if (!person || roster.assigned[roleId]) return null;
  roster.assigned[roleId] = { person, status: 'offered' };
  return person;
}

function personShift(id) {
  return Object.entries(roster.assigned).find(([, shift]) => shift.person === id);
}

function statusPill(label, pending = false) {
  return '<span class="pill' + (pending ? ' pending' : '') + '">' + label + '</span>';
}

function button(action, label, value = '', secondary = false) {
  return '<button class="btn' + (secondary ? ' secondary' : '') + '" data-action="' + action +
    '" data-value="' + value + '">' + label + '</button>';
}

function render() {
  document.querySelectorAll('[data-action="view"]').forEach(item => {
    item.setAttribute('aria-pressed', String(item.dataset.value === view));
  });
  workspace.innerHTML = view === 'organiser' ? organiserMarkup() : volunteerMarkup();
}

function organiserMarkup() {
  const shiftRows = Object.entries(roles).map(([id, role]) => {
    const shift = roster.assigned[id];
    const next = candidates(id)[0];
    const detail = shift ? people[shift.person].name + ' · ' + role.reason : 'Vacant';
    let action = '';
    if (!shift && next) action = button('offer', 'Offer to ' + people[next].name, id, true);
    if (shift?.status === 'arrived') action = button('complete', 'Verify and award badge', id);
    return '<div class="row"><div><h3>' + role.title + '</h3><small>' + detail +
      '</small></div><div class="actions">' + statusPill(shift ? states[shift.status] : 'Open', !shift || ['offered', 'late'].includes(shift.status)) +
      action + '</div></div>';
  }).join('');
  const coverage = Object.entries(roles).filter(([id, role]) => role.group === 'Check-in' &&
    ['confirmed', 'arrived', 'completed'].includes(roster.assigned[id]?.status)).length;
  const offersButton = Object.keys(roster.assigned).length === 0 && Object.keys(roster.history).length === 0
    ? button('initial-offers', 'Send demo offers') : '';
  const applicantRows = Object.entries(people).map(([id, person]) => {
    const entry = personShift(id);
    const status = states[entry?.[1].status ?? roster.history[id]?.status] ?? 'Candidate';
    return '<div class="row"><div><strong>' + person.name + '</strong><small>' + person.background +
      ' · ' + person.daysWaiting + ' days waiting</small></div>' + statusPill(status, status === 'Candidate') + '</div>';
  }).join('');
  return '<div class="columns"><section class="card"><div class="toolbar"><h2>Shift coverage</h2>' +
    statusPill('Check-in ' + coverage + '/2 confirmed', coverage < 2) + '</div>' +
    '<p class="muted">A shift counts as covered after the volunteer finishes their briefing.</p>' +
    offersButton + shiftRows + '</section><div class="stack"><section class="card"><h2>Selection rules</h2>' +
    '<ol class="list"><li>Fill the check-in lead role with an experienced volunteer.</li>' +
    '<li>Reserve the check-in buddy role for a newcomer.</li><li>Within each eligible pool, prioritise the volunteer who has waited longest.</li></ol></section>' +
    '<section class="card"><h2>Applicants</h2>' + applicantRows + '</section></div></div>';
}

function volunteerMarkup() {
  const person = people[volunteer];
  const entry = personShift(volunteer);
  const record = roster.history[volunteer];
  const options = Object.entries(people).map(([id, item]) =>
    '<option value="' + id + '"' + (id === volunteer ? ' selected' : '') + '>' + item.name + '</option>').join('');
  let assignment = '<h2>Your shift</h2><p>Your application is in the event pool. Check back after the organiser sends offers.</p>';
  if (record?.status === 'cancelled') {
    assignment = '<h2>Shift released</h2><p>Thanks for letting the organiser know. Your spot is available for the next eligible applicant.</p>';
  }
  if (entry) assignment = shiftMarkup(...entry);
  const badge = record?.status === 'completed'
    ? '<div class="badge"><strong>✓ Shift completed</strong><p>Community AI Night · ' + roles[record.role].title + '<br>2 verified volunteer hours</p></div>'
    : '<p class="muted">Verified shifts and badges will appear here after the event.</p>';
  return '<div class="columns"><section class="card">' + assignment +
    '</section><section class="card"><div class="toolbar"><h2>Your passport</h2>' +
    '<div><label for="identity">Demo volunteer</label> <select id="identity">' + options +
    '</select></div></div><h3>' + person.name + '</h3><p class="muted">' + person.background + '</p>' +
    badge + '</section></div>';
}

function shiftMarkup(roleId, shift) {
  const role = roles[roleId];
  const floor = roleId === 'floor';
  const duties = floor
    ? ['Keep walkways clear.', 'Direct attendees to the event area.', 'Help the floor lead with pack-down.']
    : ['Welcome guests and check names against the list.', 'Ask the lead for help with missing names.', 'Direct checked-in guests to the main room.'];
  const briefing = floor ? quiz.floor : quiz.checkIn;
  const questions = briefing.map((item, index) =>
    '<fieldset><legend>' + item.question + '</legend>' + item.options.map((option, choice) =>
      '<label class="option"><input type="radio" name="q' + index + '" required value="' + choice + '"> ' +
      option + '</label>').join('') + '</fieldset>').join('');
  const roleCard = '<div class="toolbar"><h2>' + role.title + '</h2>' +
    statusPill(states[shift.status], ['offered', 'late'].includes(shift.status)) +
    '</div><p><strong>Meet at 5:30 pm</strong> · ' + (floor ? 'By the stage' : 'Foyer desk') +
    '</p><ul class="checks">' + duties.map(duty => '<li>' + duty + '</li>').join('') + '</ul>';
  if (shift.status === 'offered') {
    return roleCard + '<h3>One-minute briefing</h3><p class="muted">Complete both questions to confirm your shift. You can retry any answer.</p>' +
      '<form id="briefing">' + questions + '<button class="btn" type="submit">Confirm my shift</button>' +
      '<p id="briefing-feedback" role="alert"></p></form>' + button('release', 'Release my spot', roleId, true);
  }
  if (['confirmed', 'late'].includes(shift.status)) {
    return roleCard + '<div class="actions">' + button('arrive', 'Check in at the event', roleId) +
      (shift.status === 'confirmed' ? button('late', 'I’m running late', roleId, true) : '') +
      button('release', 'Release my spot', roleId, true) + '</div>';
  }
  return roleCard + '<p>' + (shift.status === 'arrived'
    ? 'Your organiser can now verify your shift after the event.' : 'Your service is verified and appears in your passport.') + '</p>';
}

document.addEventListener('click', event => {
  const control = event.target.closest('button[data-action]');
  if (!control) return;
  const { action, value } = control.dataset;
  const shift = roster.assigned[value];
  switch (action) {
    case 'view':
      view = value;
      announcement.textContent = '';
      render();
      break;
    case 'reset':
      roster = demoInitial();
      volunteer = 'maya';
      view = 'volunteer';
      save('Demo reset.');
      break;
    case 'initial-offers':
      Object.keys(roles).forEach(offer);
      save('Shift offers sent to eligible demo volunteers.');
      break;
    case 'offer': {
      const person = offer(value);
      if (person) save('Shift offered to ' + people[person].name + '.');
      break;
    }
    case 'release': {
      if (shift?.person !== volunteer || !['offered', 'confirmed', 'late'].includes(shift.status)) return;
      roster.history[volunteer] = { role: value, status: 'cancelled' };
      delete roster.assigned[value];
      const replacement = offer(value);
      save(replacement ? 'Shift released. The next eligible volunteer, ' + people[replacement].name + ', was offered the spot.' : 'Shift released. No eligible applicant is waiting.');
      break;
    }
    case 'late':
      if (shift?.person !== volunteer || shift.status !== 'confirmed') return;
      shift.status = 'late';
      save('The organiser can now see that you are running late.');
      break;
    case 'arrive':
      if (shift?.person !== volunteer || !['confirmed', 'late'].includes(shift.status)) return;
      shift.status = 'arrived';
      save('You are checked in.');
      break;
    case 'complete':
      if (shift?.status !== 'arrived') return;
      shift.status = 'completed';
      roster.history[shift.person] = { role: value, status: 'completed' };
      save('Shift verified. The badge and two volunteer hours were added to ' + people[shift.person].name + '’s passport.');
      break;
  }
});

workspace.addEventListener('change', event => {
  if (event.target.id !== 'identity' || !Object.hasOwn(people, event.target.value)) return;
  volunteer = event.target.value;
  announcement.textContent = '';
  render();
  document.querySelector('#identity').focus();
});

workspace.addEventListener('submit', event => {
  event.preventDefault();
  if (event.target.id !== 'briefing') return;
  const entry = personShift(volunteer);
  if (!entry || entry[1].status !== 'offered') return;
  const [roleId, shift] = entry;
  const answers = new FormData(event.target);
  const briefing = roleId === 'floor' ? quiz.floor : quiz.checkIn;
  const incorrect = briefing.findIndex((item, index) => answers.get('q' + index) !== String(item.correct));
  if (incorrect >= 0) {
    document.querySelector('#briefing-feedback').textContent = 'Check the role card and try question ' + (incorrect + 1) + ' again.';
    return;
  }
  shift.status = 'confirmed';
  save('Your shift is confirmed.');
});

render();
