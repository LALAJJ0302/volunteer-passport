import React, { useEffect, useState } from 'react';

const stations = [
  { id: 'desk', name: 'Welcome desk', icon: '▤', initial: 'Queue building', done: 'Queue moving' },
  { id: 'entry', name: 'Event floor', icon: '↗', initial: 'Guest needs assistance', done: 'Guest guided' },
  { id: 'food', name: 'Catering station', icon: '◎', initial: 'Cover needed', done: 'Backup assigned' },
];

const tasks = [
  { id: 'food', title: 'Catering volunteer is running late', detail: 'Hand over to the catering backup.', hint: 'The catering backup is assigned to the catering station.' },
  { id: 'desk', title: 'Attendees are queuing at the doors', detail: 'Get the guest list and ask Alex to open a second line.', hint: 'Alex manages the guest list at the welcome desk.' },
  { id: 'entry', title: 'A guest asks for a step-free route', detail: 'Ask floor support to guide them via the marked route.', hint: 'Floor support meets guests at the event floor station.' },
];

export function DoorsOpen({ onPass, practice = false }) {
  const [started, setStarted] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [selected, setSelected] = useState(null);
  const [placed, setPlaced] = useState([]);
  const [mistakes, setMistakes] = useState(0);
  const [message, setMessage] = useState('');
  const complete = placed.length === tasks.length;

  useEffect(() => {
    if (started === null || complete) return;
    const timer = setInterval(() => setElapsed(Math.floor((performance.now() - started) / 1000)), 250);
    return () => clearInterval(timer);
  }, [started, complete]);

  function place(taskId, station) {
    const task = tasks.find(item => item.id === taskId);
    if (!task || placed.includes(taskId)) return;
    if (task.id !== station.id) {
      setMistakes(value => value + 1);
      setMessage(task.hint);
      return;
    }
    setElapsed(Math.max(1, Math.round((performance.now() - started) / 1000)));
    setPlaced(current => current.includes(taskId) ? current : [...current, taskId]);
    setSelected(null);
    setMessage(station.done + '.');
  }

  if (started === null) return <section className="doors-drill">
    <h3>Ready for doors open?</h3>
    <p>Bring three stations online before the opening briefing. Aim for 60 seconds. You can finish at your own pace.</p>
    <button type="button" className="btn" onClick={() => setStarted(performance.now())}>Start the rehearsal</button>
  </section>;

  return <section className="doors-drill" aria-label="Doors Open rehearsal">
    <div className="toolbar">
      <h3>{complete ? 'Ready to open' : 'Get the floor ready'}</h3>
      <span className="pill">{elapsed}s · {placed.length}/{tasks.length} ready</span>
    </div>
    {!complete && <p>Drag a task to a station, or select it and then tap a station.</p>}
    <div className="doors-map" aria-label="Practice venue map">
      {stations.map(station => <button key={station.id} type="button" className="doors-station"
        data-ready={placed.includes(station.id)} disabled={complete}
        onDragOver={event => event.preventDefault()}
        onDrop={event => { event.preventDefault(); place(event.dataTransfer.getData('text/plain'), station); }}
        onClick={() => selected ? place(selected, station) : setMessage('Select a task card first.')}>
        <span className="station-icon" aria-hidden="true">{station.icon}</span>
        <strong>{station.name}</strong>
        <small>{placed.includes(station.id) ? station.done : station.initial}</small>
      </button>)}
    </div>
    {!complete && <div className="doors-tasks" aria-label="Tasks awaiting handover">
      {tasks.filter(task => !placed.includes(task.id)).map(task => <button key={task.id} type="button"
        className="drill-card" draggable aria-pressed={selected === task.id}
        onDragStart={event => { event.dataTransfer.setData('text/plain', task.id); setSelected(task.id); }}
        onClick={() => setSelected(current => current === task.id ? null : task.id)}>
        <strong>{task.title}</strong><small>{task.detail}</small>
      </button>)}
    </div>}
    {message && <p className="doors-feedback" role="status">{message}</p>}
    {complete && <button type="button" className="btn" onClick={() => onPass({ seconds: elapsed, mistakes })}>
      {practice ? 'Finish practice' : 'Unlock my event pass'}
    </button>}
  </section>;
}
