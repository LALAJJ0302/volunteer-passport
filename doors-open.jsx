import React, { useEffect, useRef, useState } from 'react';

const stations = [
  { id: 'desk', name: 'Welcome desk', icon: '▤', initial: 'Queue building', done: 'Queue moving' },
  { id: 'entry', name: 'Event floor', icon: '↗', initial: 'Guest needs assistance', done: 'Guest guided' },
  { id: 'food', name: 'Catering station', icon: '◎', initial: 'Cover needed', done: 'Backup assigned' },
];

const levels = [
  { id: 'desk', name: 'Manage the queue', title: 'Attendees are queuing at the doors',
    detail: 'Get the guest list and ask Alex to open a second line.',
    hint: 'Alex manages the guest list at the welcome desk.',
    outcome: 'The extra check-in line gets arrivals moving.' },
  { id: 'entry', name: 'Guide a guest', title: 'A guest asks for a step-free route',
    detail: 'Ask the team that guides guests to help them find the marked route.',
    hint: 'The event floor team helps guests with venue routes.',
    outcome: 'The floor team meets the guest and shows them the step-free route.' },
  { id: 'food', name: 'Cover catering', title: 'Catering volunteer is running late',
    detail: 'Hand the setup over to the backup assigned to this duty.',
    hint: 'The catering backup is assigned to the catering station.',
    outcome: 'The catering backup takes over before the opening briefing.' },
];

export function DoorsOpen({ onPass, practice = false }) {
  const [started, setStarted] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [index, setIndex] = useState(0);
  const [cleared, setCleared] = useState(false);
  const [selected, setSelected] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [message, setMessage] = useState('');
  const heading = useRef(null);
  const level = levels[index];
  const complete = cleared && index === levels.length - 1;

  useEffect(() => {
    if (started === null || complete) return;
    const timer = setInterval(() => setElapsed(Math.floor((performance.now() - started) / 1000)), 250);
    return () => clearInterval(timer);
  }, [started, complete]);

  useEffect(() => {
    if (started !== null) heading.current?.focus();
  }, [started, index]);

  function place(taskId, station) {
    if (cleared || taskId !== level.id) return;
    if (level.id !== station.id) {
      setMistakes(value => value + 1);
      setMessage(level.hint);
      return;
    }
    setElapsed(Math.max(1, Math.floor((performance.now() - started) / 1000)));
    setCleared(true);
    setSelected(false);
    setMessage(level.outcome);
  }

  function next() {
    if (complete) {
      onPass({ seconds: elapsed, mistakes });
      return;
    }
    setIndex(value => value + 1);
    setCleared(false);
    setMessage('');
  }

  if (started === null) return <section className="doors-drill">
    <h3>Ready for doors open?</h3>
    <p>Clear three levels before the opening briefing. Aim for 60 seconds and finish at your own pace.</p>
    <button type="button" className="btn" onClick={() => setStarted(performance.now())}>Start the rehearsal</button>
  </section>;

  return <section className="doors-drill" aria-label="Doors Open rehearsal">
    <ol className="doors-progress" aria-label="Level progress">
      {levels.map((item, step) => {
        const status = step < index || (step === index && cleared) ? 'Cleared' : step === index ? 'Current' : 'Locked';
        return <li key={item.id} data-status={status} aria-current={step === index ? 'step' : undefined}>
          <strong>{step + 1}. {item.name}</strong><small>{status}</small>
        </li>;
      })}
    </ol>
    <div className="toolbar">
      <h3 tabIndex={-1} ref={heading}>{complete ? 'Ready to open' : `Level ${index + 1} of ${levels.length} · ${level.name}`}</h3>
      <span className="pill">{elapsed}s · {index + Number(cleared)}/{levels.length} cleared</span>
    </div>
    {!cleared && <>
      <p>Drag the task to a station, or select it and then tap a station.</p>
      <button key={level.id} type="button" className="drill-card" draggable aria-pressed={selected}
        onDragStart={event => { event.dataTransfer.setData('text/plain', level.id); setSelected(true); }}
        onClick={() => setSelected(value => !value)}>
        <strong>{level.title}</strong><small>{level.detail}</small>
      </button>
    </>}
    <div className="doors-map" aria-label="Practice venue map">
      {stations.map(station => {
        const ready = levels.findIndex(item => item.id === station.id) < index || (cleared && station.id === level.id);
        return <button key={station.id} type="button" className="doors-station"
          data-ready={ready} disabled={cleared}
          onDragOver={event => event.preventDefault()}
          onDrop={event => { event.preventDefault(); place(event.dataTransfer.getData('text/plain'), station); }}
          onClick={() => selected ? place(level.id, station) : setMessage('Select the task card first.')}>
          <span className="station-icon" aria-hidden="true">{station.icon}</span>
          <strong>{station.name}</strong><small>{ready ? station.done : station.initial}</small>
        </button>;
      })}
    </div>
    <div className="doors-feedback" role="status" data-cleared={cleared}>
      {cleared && <strong>Level cleared. </strong>}{message}
    </div>
    {cleared && <button type="button" className="btn" onClick={next}>
      {complete ? (practice ? 'Finish practice' : 'Unlock my event pass') : 'Next level'}
    </button>}
  </section>;
}
