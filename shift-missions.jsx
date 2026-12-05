import React, { useReducer, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { events, people, roles, scoreRules, tiers } from './data.js';
import { avatarPixels } from './passport-arcade.js';
import { DoorsOpen } from './doors-open.jsx';
import { EventPass, issueEventCode, PassScanner } from './event-pass.jsx';
import './shift-missions.css';

const lead = people.alex.name;
const startingBuddy = people.sam.name;
const waitlist = [people.maya.name, people.riley.name];
const event = events.kindness;
const buddyRole = roles.buddy;
const briefingTime = event.time;
const lateTime = '9:10 am';

function initialMission(best = null) {
  return {
    phase: 'ready',
    best,
    buddy: startingBuddy,
    remaining: waitlist,
    arrivedLate: false,
    waiting: false,
    briefed: false,
    history: ['Check-in team confirmed. One place is reserved for a newcomer.'],
  };
}

function update(state, change, ...entries) {
  return { ...state, ...change, history: [...state.history, ...entries] };
}

function inviteNext(state, message) {
  const [buddy, ...remaining] = state.remaining;
  return update(state, {
    phase: buddy ? 'offered' : 'vacant',
    buddy,
    remaining,
    arrivedLate: false,
    waiting: false,
    briefed: false,
    result: null,
    passCode: null,
  }, message, buddy ? 'Offer sent to ' + buddy + ', the next eligible newcomer.' : 'No eligible volunteers remain. The shift is still open.');
}

function missionReducer(state, action) {
  switch (action.type) {
    case 'reset':
      return initialMission(state.best);
    case 'cancel':
      return state.phase === 'ready' ? inviteNext(state, state.buddy + ' cancelled the check-in shift.') : state;
    case 'accept':
      return state.phase === 'offered'
        ? update(state, { phase: 'briefing' }, state.buddy + ' accepted. Briefing check still pending.') : state;
    case 'complete-briefing': {
      if (state.phase !== 'briefing' && !(state.phase === 'late' && state.waiting && !state.briefed)) return state;
      const result = action.result;
      const best = result.mistakes === 0 ? Math.min(state.best ?? Infinity, result.seconds) : state.best;
      const passed = { briefed: true, result, best, passCode: action.passCode };
      if (state.phase === 'briefing') return update(state, { ...passed, phase: 'confirmed' },
        state.buddy + ' passed the Doors Open rehearsal. Check-in is fully covered.');
      return update(state, passed, state.buddy + ' passed the Doors Open rehearsal. Waiting for arrival.');
    }
    case 'decline':
      return state.phase === 'offered' ? inviteNext(state, state.buddy + ' declined the offer.') : state;
    case 'late':
      return state.phase === 'offered'
        ? update(state, { phase: 'late', arrivedLate: true },
          state.buddy + ' can arrive at ' + lateTime + '. The opening coverage gap remains.') : state;
    case 'wait':
      return state.phase === 'late' && !state.waiting
        ? update(state, { waiting: true }, 'The organiser chose to wait. Check-in still has one uncovered place.') : state;
    case 'replace':
      return state.phase === 'late' ? inviteNext(state, 'The organiser moved to the next eligible volunteer.') : state;
    case 'check-in':
      return readyToScan(state) && action.code === state.passCode
        ? update(state, { phase: 'arrived' }, state.buddy + ' checked in using the event pass.') : state;
    case 'verify':
      return state.phase === 'arrived'
        ? update(state, { phase: 'verified' }, 'The organiser verified the shift and awarded Passport points.') : state;
    default:
      return state;
  }
}

const phaseLabel = {
  ready: 'Confirmed',
  vacant: 'Vacant',
  offered: 'Offer sent',
  briefing: 'Awaiting briefing',
  confirmed: 'Confirmed',
  late: 'Late availability',
  arrived: 'Checked in',
  verified: 'Verified',
};

function Coverage({ state }) {
  const count = ['ready', 'confirmed', 'arrived', 'verified'].includes(state.phase) ? 2 : 1;
  return <div className="mission-coverage" data-covered={count === 2}>
    <span>Opening coverage</span>
    <strong>{count}<span> / 2</span></strong>
    <span>{count === 2 ? 'Fully covered' : 'One place uncovered'}</span>
    <div className="mission-coverage-bar" aria-hidden="true"><span /><span /></div>
  </div>;
}

function readyToScan(state) {
  return state.phase === 'confirmed' || (state.phase === 'late' && state.waiting && state.briefed);
}

function OrganiserPanel({ state, dispatch, onVerify }) {
  function scan(code) {
    if (code !== state.passCode || !readyToScan(state)) return 'This code does not match the active event pass.';
    dispatch('check-in', { code });
    return '';
  }
  return <section className="card mission-dashboard" aria-labelledby="mission-organiser-title">
    <div className="toolbar"><h2 id="mission-organiser-title">Organiser dashboard</h2><span className="pill">{event.title}</span></div>
    <Coverage state={state} />
    <div className="row"><div><strong>Check-in lead</strong><small>{lead}</small></div><span className="pill">Confirmed</span></div>
    <div className="row"><div><strong>{buddyRole.title}</strong><small>{state.buddy ?? 'Unassigned'} · Newcomer place</small></div>
      <span className={'pill' + (['offered', 'briefing', 'late', 'vacant'].includes(state.phase) ? ' pending' : '')}>{phaseLabel[state.phase]}</span></div>
    {state.phase === 'ready' && <button className="btn" onClick={() => dispatch('cancel')}>Simulate cancellation</button>}
    {state.phase === 'late' && <div className="mission-decision">
      <p>{state.buddy} can arrive at {lateTime}. Briefing starts at {briefingTime}.</p>
      <div className="actions">
        {state.remaining.length > 0 && <button className="btn" onClick={() => dispatch('replace')}>Offer to next candidate</button>}
        {!state.waiting && <button className={'btn' + (state.remaining.length ? ' secondary' : '')} onClick={() => dispatch('wait')}>Wait for volunteer</button>}
      </div>
    </div>}
    {readyToScan(state) && <PassScanner onScan={scan} />}
    {state.phase === 'arrived' && <button className="btn" onClick={() => {
      onVerify(state.buddy, !state.arrivedLate, state.result);
      dispatch('verify');
    }}>Verify completed shift</button>}
    <div className="mission-activity">
      <h3>Activity log</h3>
      <ol>{state.history.slice().reverse().map(entry => <li key={entry}>{entry}</li>)}</ol>
    </div>
  </section>;
}

function VolunteerPanel({ state, dispatch }) {
  const { phase, buddy, arrivedLate, waiting, briefed, passCode, result } = state;
  const needsBriefing = phase === 'briefing' || (phase === 'late' && waiting && !briefed);
  const points = scoreRules.completion + (arrivedLate ? 0 : scoreRules.punctuality);
  const tier = tiers.findLast(item => points >= item.threshold)?.name ?? 'Getting started';
  let content;
  if (phase === 'ready' || phase === 'vacant') {
    content = <><h3>{phase === 'ready' ? 'Waiting for a shift offer' : 'No pending offer'}</h3>
      <p>{phase === 'ready' ? 'If a space opens up, the next eligible volunteer will see an offer here.' : 'The organiser’s roster still shows the uncovered place.'}</p></>;
  } else if (phase === 'verified') {
    content = <>
      <section className="credit-card mission-credit" aria-label="Volunteer Credit card" data-tier={tier.toLowerCase()}>
        <div className="credit-top"><span className="credit-issuer">Volunteer Credit</span><span className="credit-tier">{tier}</span></div>
        <div className="credit-score"><small>Passport points</small><strong>{points}</strong></div>
        <div className="credit-bottom"><strong>{buddy}</strong><span className="credit-chip" aria-hidden="true" /></div>
      </section>
      <p><strong>✦ Hacks of Kindness stamp</strong> · {event.hours} verified hours</p>
      <button className="btn" data-action="profile-pick"
        data-value={Object.keys(people).find(id => people[id].name === buddy)}>View Volunteer Passport</button>
    </>;
  } else {
    content = <>
      <span className={'pill' + (['late', 'offered', 'briefing'].includes(phase) ? ' pending' : '')}>{phaseLabel[phase]}</span>
      <h3>{phase === 'offered' ? 'A check-in shift opened up' : buddyRole.title}</h3>
      <p><strong>{phase === 'late' ? lateTime : briefingTime}</strong> · {event.checkIn} · Meet {lead}</p>
      {phase === 'offered' && <div className="mission-phone-actions">
        <button className="btn" onClick={() => dispatch('accept')}>Accept &amp; rehearse</button>
        <button className="btn secondary" onClick={() => dispatch('late')}>I can arrive at {lateTime}</button>
        <button className="btn secondary" onClick={() => dispatch('decline')}>Decline offer</button>
      </div>}
      {['confirmed', 'arrived'].includes(phase) && <ul className="checks">{buddyRole.duties.map(task => <li key={task}>{task}</li>)}</ul>}
      {phase === 'late' && <p>{waiting ? 'The organiser is waiting for you.' : 'The organiser is reviewing your later arrival time.'}</p>}
      {needsBriefing && <DoorsOpen key={buddy}
        onPass={result => dispatch('complete-briefing', { result, passCode: issueEventCode() })} />}
      {briefed && result && <p><strong>Rehearsal complete</strong> · {result.seconds}s · {result.mistakes} retries</p>}
      {passCode && <EventPass name={buddy} role={buddyRole.title} event={event} code={passCode} checkedIn={phase === 'arrived'} />}
      {phase === 'arrived' && <p>The organiser can now verify your service.</p>}
    </>;
  }
  return <section className="mission-phone" aria-labelledby="mission-phone-title">
    <header><h2 id="mission-phone-title">Volunteer phone</h2><span>{phase === 'ready' ? waitlist[0] : buddy ?? 'Waitlist'}</span></header>
    <div className="mission-screen" aria-live="polite">{content}</div>
  </section>;
}

function ShiftMissions({ onVerify, volunteer, onSelectVolunteer }) {
  const [state, send] = useReducer(missionReducer, null, initialMission);
  const dispatch = (type, detail = {}) => send({ type, ...detail });
  const [practiceVolunteer, setPracticeVolunteer] = useState(null);
  const practice = practiceVolunteer !== null;
  const [practiceResult, setPracticeResult] = useState(null);
  return <div className="mission">
    <section className="mission-intro card" aria-labelledby="mission-intro-heading">
      <h2 id="mission-intro-heading">Play the volunteer briefing game</h2>
      <p>Get three stations ready for Hacks of Kindness. Route the queue, help a guest find step-free access and hand over catering to the backup.</p>
      {!practice && <fieldset className="practice-character-picker">
        <legend>Choose your volunteer</legend>
        <div className="character-roster">
          {Object.entries(people).map(([id, person]) => <button key={id} type="button" className="character-option"
            aria-label={person.name} aria-pressed={id === volunteer} onClick={() => onSelectVolunteer(id)}>
            <span className="pixel-avatar" aria-hidden="true">{avatarPixels(id).map((colour, index) =>
              <i key={index} style={{ '--pixel': colour }} />)}</span>
            <span>{person.name.split(' ')[0]}</span>
          </button>)}
        </div>
      </fieldset>}
      <div className="actions">
        <button type="button" className="btn" aria-expanded={practice} aria-controls="doors-open-practice" onClick={() => { setPracticeVolunteer(practice ? null : volunteer); setPracticeResult(null); }}>
          {practice ? 'Close practice' : 'Play game now'}
        </button>
        <button type="button" className="btn secondary" data-action="view" data-value="awards">See awards &amp; badges</button>
      </div>
      <div id="doors-open-practice" hidden={!practice}>
        {practice && <p><strong>Playing as {people[practiceVolunteer].name}</strong></p>}
        {practice && (practiceResult ? <div className="doors-practice-result" role="status">
          <p><strong>Practice complete</strong> · {practiceResult.seconds}s · {practiceResult.mistakes} retries</p>
          <button type="button" className="btn secondary" onClick={() => setPracticeResult(null)}>Try again</button>
        </div> : <DoorsOpen practice onPass={setPracticeResult} />)}
      </div>
      <p className="muted">For the full demo, simulate a cancellation below, accept the offer, finish the game and check in. The organiser verifies the shift to award points and an event stamp.</p>
    </section>
    <div className="mission-toolbar"><p>The Sydney build day opened at 9:00 am with a 9:30 am briefing. The roster, floor plan and passes are simulated.</p>
      <a href={event.source} target="_blank" rel="noopener noreferrer">Official programme ↗</a>
      {state.best !== null && <span className="pill">Best clean run · {state.best}s</span>}
      <button className="btn secondary" onClick={() => dispatch('reset')}>Restart mission</button></div>
    <div className="mission-layout" data-mobile-first={state.phase !== 'ready' && state.phase !== 'late'}>
      <OrganiserPanel state={state} dispatch={dispatch} onVerify={onVerify} />
      <VolunteerPanel state={state} dispatch={dispatch} />
    </div>
  </div>;
}

export function mountShiftMissions(container, onVerify, onSelectVolunteer) {
  const root = createRoot(container);
  return volunteer => root.render(<ShiftMissions onVerify={onVerify} volunteer={volunteer} onSelectVolunteer={onSelectVolunteer} />);
}
