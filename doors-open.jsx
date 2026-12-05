import React, { useEffect, useRef, useState } from 'react';

const stations = [
  { id: 'desk', name: 'Welcome desk', initial: 'Queue building', done: 'Queue moving' },
  { id: 'entry', name: 'Event floor', initial: 'Guest needs assistance', done: 'Guest guided' },
  { id: 'food', name: 'Catering station', initial: 'Cover needed', done: 'Backup assigned' },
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


const stationArt = {
  desk: ['...YYY...', '..YYYYY..', '...DDD...', '..TTTTT..', 'DDDDDDDDD', 'DYYYYYYYD', '.DDDDDDD.'],
  entry: ['...TT....', '...TTT...', '.TTTTTT..', '.TTTTTTT.', '.TTTTTT..', '...TTT...', '...TT....'],
  food: ['....Y....', '...YYY...', '..DDDDD..', '.DYYYYYD.', 'DYYYYYYYD', 'DDDDDDDDD', '.TTTTTTT.'],
};

function StationSprite({ id }) {
  return <span className="station-sprite" aria-hidden="true">
    {[...stationArt[id].join('')].map((pixel, i) => <i key={i} data-pixel={pixel} />)}
  </span>;
}

export function DoorsOpen({ onPass, practice = false }) {
  const [started, setStarted] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [index, setIndex] = useState(0);
  const [cleared, setCleared] = useState(false);
  const [selected, setSelected] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(null);
  const [mistakes, setMistakes] = useState(0);
  const [message, setMessage] = useState('');
  const heading = useRef(null);
  const continueButton = useRef(null);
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

  useEffect(() => {
    if (cleared) continueButton.current?.focus({ preventScroll: true });
  }, [cleared]);

  function endDrag() {
    setDragging(false);
    setHovered(null);
  }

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

  if (started === null) return <section className="doors-drill doors-start">
    <h3>Ready for doors open?</h3>
    <p>Clear three levels before the opening briefing. Aim for 60 seconds and finish at your own pace.</p>
    <button type="button" className="btn doors-action" onClick={() => setStarted(performance.now())}>▶ Start the rehearsal</button>
  </section>;

  return <section className="doors-drill" aria-label="Doors Open rehearsal" data-dragging={dragging}>
    <ol className="doors-progress" aria-label="Level progress">
      {levels.map((item, step) => {
        const status = step < index || (step === index && cleared) ? 'Cleared' : step === index ? 'Current' : 'Locked';
        return <li key={item.id} data-status={status} aria-current={step === index ? 'step' : undefined}>
          <strong>{step + 1}. {item.name}</strong><small>{status}</small>
        </li>;
      })}
    </ol>
    <div className="toolbar doors-hud">
      <h3 tabIndex={-1} ref={heading}>{complete ? 'Ready to open' : `Level ${index + 1} of ${levels.length} · ${level.name}`}</h3>
      <span className="pill">{elapsed}s · {index + Number(cleared)}/{levels.length} cleared</span>
    </div>
    {!cleared && <>
      <button key={level.id} type="button" className="doors-ticket" draggable aria-pressed={selected}
        onDragStart={event => {
          event.dataTransfer.setData('text/plain', level.id);
          event.dataTransfer.effectAllowed = 'move';
          setSelected(true);
          setDragging(true);
        }}
        onDragEnd={endDrag}
        onClick={() => { setSelected(value => !value); setMessage(''); }}>
        <span className="doors-grip" aria-hidden="true">⠿</span>
        <span className="doors-ticket-copy"><span className="doors-ticket-label">{selected ? 'Task picked up' : 'Drag this task'}</span>
          <strong>{level.title}</strong><small>{level.detail}</small>
        </span>
      </button>
      <p className="doors-route" role="status"><span aria-hidden="true">▼</span>
        {dragging ? 'Drop onto a station below' : selected ? 'Select a station below' : 'Drag to a station, or tap the task then a station'}
      </p>
    </>}
    <div className="doors-map" aria-label="Practice venue map" data-armed={selected && !cleared}>
      {stations.map(station => {
        const ready = levels.findIndex(item => item.id === station.id) < index || (cleared && station.id === level.id);
        return <button key={station.id} type="button" className="doors-station"
          data-ready={ready} data-hovered={hovered === station.id} disabled={cleared}
          onDragOver={event => {
            if (!dragging) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            setHovered(station.id);
          }}
          onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setHovered(current => current === station.id ? null : current);
          }}
          onDrop={event => {
            event.preventDefault();
            endDrag();
            place(event.dataTransfer.getData('text/plain'), station);
          }}
          onClick={() => selected ? place(level.id, station) : setMessage('Pick up the yellow task card first.')}>
          <StationSprite id={station.id} />
          <span className="doors-station-copy"><strong>{station.name}</strong>
            <small>{ready ? station.done : station.initial}</small></span>
          {!cleared && <span className="doors-drop-label" aria-hidden="true">{hovered === station.id ? 'Release to drop' : 'Drop here'}</span>}
        </button>;
      })}
    </div>
    <div className="doors-feedback" role="status" data-cleared={cleared}>
      {cleared && <strong>Level cleared. </strong>}{message}
    </div>
    {cleared && <button ref={continueButton} type="button" className="btn doors-action" onClick={next}>
      {complete ? (practice ? 'Finish practice' : 'Unlock my event pass') : 'Next level'}
    </button>}
  </section>;
}
