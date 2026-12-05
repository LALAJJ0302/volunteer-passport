import React, { useReducer, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { events, people, roles, scoreRules, tiers, briefingQuestions } from './data.js';
import './shift-missions.css';

const lead = people.alex.name;
const startingBuddy = people.sam.name;
const waitlist = [people.maya.name, 'Riley Brooks'];
const event = events.community;
const buddyRole = roles.buddy;
const briefingTime = event.time;
const lateTime = '5:50 pm';
const questions = briefingQuestions(event, 'buddy');

function initialMission() {
  return {
    phase: 'ready',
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
  }, message, buddy ? 'Offer sent to ' + buddy + ', the next eligible newcomer.' : 'No eligible volunteers remain. The shift is still open.');
}

function missionReducer(state, action) {
  switch (action) {
    case 'reset':
      return initialMission();
    case 'cancel':
      return state.phase === 'ready' ? inviteNext(state, state.buddy + ' cancelled the check-in shift.') : state;
    case 'accept':
      return state.phase === 'offered'
        ? update(state, { phase: 'briefing' }, state.buddy + ' accepted. Briefing check still pending.') : state;
    case 'complete-briefing':
      if (state.phase === 'briefing') return update(state, { phase: 'confirmed', briefed: true },
        state.buddy + ' passed the briefing check. Check-in is fully covered.');
      return state.phase === 'late' && state.waiting && !state.briefed
        ? update(state, { briefed: true }, state.buddy + ' passed the briefing check. Waiting for arrival.') : state;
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
      return state.phase === 'confirmed' || (state.phase === 'late' && state.waiting && state.briefed)
        ? update(state, { phase: 'arrived' }, state.buddy + ' checked in.') : state;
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

function OrganiserPanel({ state, dispatch }) {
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
    {state.phase === 'arrived' && <button className="btn" onClick={() => dispatch('verify')}>Verify completed shift</button>}
    <div className="mission-activity">
      <h3>Activity log</h3>
      <ol>{state.history.slice().reverse().map(entry => <li key={entry}>{entry}</li>)}</ol>
    </div>
  </section>;
}

function KnowledgeCheck({ onPass }) {
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState(null);
  const [feedback, setFeedback] = useState('');
  const question = questions[step];
  function check(event) {
    event.preventDefault();
    if (answer !== question.answer) {
      setFeedback(question.feedback + ' Try again.');
      return;
    }
    if (step === questions.length - 1) {
      onPass();
      return;
    }
    setStep(step + 1);
    setAnswer(null);
    setFeedback('Correct. ' + question.feedback);
  }
  return <form className="mission-knowledge" onSubmit={check}>
    <div className="toolbar"><h3>Briefing knowledge check</h3><span className="pill pending">Question {step + 1} of {questions.length}</span></div>
    <fieldset>
      <legend>{question.prompt}</legend>
      {question.options.map((option, index) => <label className="option" key={option}>
        <input type="radio" name="mission-answer" checked={answer === index} onChange={() => setAnswer(index)} required /> {option}
      </label>)}
    </fieldset>
    {feedback && <p role="status">{feedback}</p>}
    <button className="btn" type="submit">{step === questions.length - 1 ? 'Finish briefing check' : 'Check answer'}</button>
  </form>;
}

function VolunteerPanel({ state, dispatch }) {
  const { phase, buddy, arrivedLate, waiting, briefed } = state;
  const needsBriefing = phase === 'briefing' || (phase === 'late' && waiting && !briefed);
  const points = scoreRules.completion + (arrivedLate ? 0 : scoreRules.punctuality);
  const tier = tiers.findLast(item => points >= item.threshold)?.name ?? 'Getting started';
  let content;
  if (phase === 'ready' || phase === 'vacant') {
    content = <><h3>{phase === 'ready' ? 'Waiting for an offer' : 'No pending offer'}</h3>
      <p>{phase === 'ready' ? 'If a space opens up, the next eligible volunteer will see an offer here.' : 'The organiser’s roster still shows the uncovered place.'}</p></>;
  } else if (phase === 'verified') {
    content = <>
      <section className="credit-card mission-credit" aria-label="Volunteer Credit card" data-tier={tier.toLowerCase()}>
        <div className="credit-top"><span className="credit-issuer">Volunteer Credit</span><span className="credit-tier">{tier}</span></div>
        <div className="credit-score"><small>Passport points</small><strong>{points}</strong></div>
        <div className="credit-bottom"><strong>{buddy}</strong><span className="credit-chip" aria-hidden="true" /></div>
      </section>
      <p><strong>✦ First Shift</strong> · {event.hours} verified hours</p>
    </>;
  } else {
    content = <>
      <span className={'pill' + (['late', 'offered', 'briefing'].includes(phase) ? ' pending' : '')}>{phaseLabel[phase]}</span>
      <h3>{phase === 'offered' ? 'A check-in shift opened up' : buddyRole.title}</h3>
      <p><strong>{phase === 'late' ? lateTime : briefingTime}</strong> · {event.checkIn} · Meet {lead}</p>
      {phase === 'offered' && <div className="mission-phone-actions">
        <button className="btn" onClick={() => dispatch('accept')}>Accept &amp; start briefing check</button>
        <button className="btn secondary" onClick={() => dispatch('late')}>I can arrive at {lateTime}</button>
        <button className="btn secondary" onClick={() => dispatch('decline')}>Decline offer</button>
      </div>}
      {['confirmed', 'arrived'].includes(phase) && <ul className="checks">{buddyRole.duties.map(task => <li key={task}>{task}</li>)}</ul>}
      {phase === 'late' && <p>{waiting ? 'The organiser is waiting for you.' : 'The organiser is reviewing your later arrival time.'}</p>}
      {needsBriefing && <KnowledgeCheck key={buddy} onPass={() => dispatch('complete-briefing')} />}
      {briefed && <span className="pill">Briefing passed</span>}
      {(phase === 'confirmed' || (phase === 'late' && waiting && briefed)) && <button className="btn" onClick={() => dispatch('check-in')}>Check in at the event</button>}
      {phase === 'arrived' && <p>The organiser can now verify your service.</p>}
    </>;
  }
  return <section className="mission-phone" aria-labelledby="mission-phone-title">
    <header><h2 id="mission-phone-title">Volunteer phone</h2><span>{phase === 'ready' ? waitlist[0] : buddy ?? 'Waitlist'}</span></header>
    <div className="mission-screen" aria-live="polite">{content}</div>
  </section>;
}

function ShiftMissions() {
  const [state, dispatch] = useReducer(missionReducer, undefined, initialMission);
  return <div className="mission">
    <div className="mission-toolbar"><p>Rehearse a cancellation and see how a volunteer’s reply changes the organiser’s roster.</p>
      <button className="btn secondary" onClick={() => dispatch('reset')}>Restart mission</button></div>
    <div className="mission-layout">
      <OrganiserPanel state={state} dispatch={dispatch} />
      <VolunteerPanel state={state} dispatch={dispatch} />
    </div>
  </div>;
}

export function mountShiftMissions(container) {
  createRoot(container).render(<ShiftMissions />);
}
