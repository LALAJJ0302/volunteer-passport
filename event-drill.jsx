import React, { useEffect, useState } from 'react';

const conferenceSchedule = 'https://webdirections.org/ai-engineer/schedule/?schedule_view=list';
const conferenceTickets = 'https://register.webdirections.org/ai-engineer-sydney-2026';

function slot(id, label) {
  return { id, label };
}

function task(id, label, detail, destination, feedback) {
  return { id, label, detail, destination, feedback };
}

const conferenceRounds = [
  {
    id: 'timeline',
    title: 'Build the opening timeline',
    instruction: 'Put each event card into its published time slot.',
    slots: [slot('08', '8:00 am'), slot('0930', '9:30 am'), slot('0935', '9:35 am')],
    tasks: [
      task('keynote', 'First keynote', 'The AI Theory of Constraints · Shawn Wang', '0935', 'The first keynote starts five minutes after the welcome.'),
      task('badge', 'Doors & badges', 'Registration and badge collection', '08', 'The official programme opens registration at 8:00 am.'),
      task('welcome', 'Conference welcome', 'Opening remarks · John Allsopp', '0930', 'The conference welcome starts at 9:30 am.'),
    ],
  },
  {
    id: 'desk',
    title: 'Run the registration desk',
    instruction: 'Route each simulated guest to the right next step.',
    slots: [slot('registration', 'Registration desk'), slot('conference', 'Opening programme'), slot('workshop', 'Workshop day · 9 Dec')],
    tasks: [
      task('arriving', 'Unbadged attendee', '“I’ve just arrived. Where do I collect my badge?”', 'registration', 'The published programme identifies registration as the place to collect badges.'),
      task('session', 'Conference attendee', '“I have my badge. Where do I find the 9:30 welcome?”', 'conference', 'Use the opening programme to direct attendees to the welcome.'),
      task('workshop', 'Workshop-only attendee', '“Does my workshop pass say Monday or Wednesday?”', 'workshop', 'The separate workshop day is Wednesday 9 December.'),
    ],
  },
];

function practiceRounds(event, role) {
  const checkIn = role !== 'floor';
  return [{
    id: 'desk',
    title: checkIn ? 'Run the check-in desk' : 'Support the event floor',
    instruction: 'Route each simulated task to the right next step.',
    slots: [slot('venue', 'Role station'), slot('lead', 'Ask the lead'), slot('finish', 'End of shift')],
    tasks: [
      task('start', 'Start the shift', 'Meet your team at ' + event.time, 'venue', 'Start at the station on your role card.'),
      task('exception', checkIn ? 'Guest missing from the list' : 'Walkway blocked', 'A colleague asks you to handle the issue', 'lead', checkIn ? 'Ask the organiser or check-in lead to verify the booking.' : 'Notify the floor lead and keep the route clear if it is safe.'),
      task('handover', 'Close the station', 'Your team is ready to pack down', 'finish', 'Hand over any open issues before packing down.'),
    ],
  }];
}

function totalSeconds(started) {
  return Math.max(1, Math.round((performance.now() - started) / 1000));
}

export function EventDrill({ event, role = 'buddy', onPass }) {
  const real = Boolean(event.programme);
  const rounds = real && role !== 'floor' ? conferenceRounds : practiceRounds(event, role);
  const [run, setRun] = useState(null);
  const [roundIndex, setRoundIndex] = useState(0);
  const [placements, setPlacements] = useState({});
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [mistakes, setMistakes] = useState(0);
  const [clock, setClock] = useState(0);
  const round = rounds[roundIndex];

  useEffect(() => {
    if (run === null) return;
    const timer = setInterval(() => setClock(totalSeconds(run)), 500);
    return () => clearInterval(timer);
  }, [run]);

  function place(taskId, destination) {
    const item = round.tasks.find(entry => entry.id === taskId);
    if (!item || Object.hasOwn(placements, taskId)) return;
    if (item.destination !== destination) {
      setMistakes(mistakes + 1);
      setFeedback(item.feedback + ' Try again.');
      return;
    }
    setPlacements({ ...placements, [taskId]: destination });
    setSelected(null);
    setFeedback('Placed ' + item.label + '.');
  }

  function next() {
    if (roundIndex === rounds.length - 1) {
      onPass({ seconds: totalSeconds(run), mistakes });
      return;
    }
    setRoundIndex(roundIndex + 1);
    setPlacements({});
    setSelected(null);
    setFeedback('');
  }

  if (run === null) return <div className="drill">
    <h3>Volunteer Skills Relay</h3>
    <p>{real && role !== 'floor' ? 'Set up the opening timeline and route guests using the real conference programme.' : 'Practise the tasks on your role card.'} Finish accurately, then try to beat your time.</p>
    {real && <div className="actions">
      <a href={conferenceSchedule} target="_blank" rel="noopener noreferrer">Official programme ↗</a>
      <a href={conferenceTickets} target="_blank" rel="noopener noreferrer">Pass types ↗</a>
    </div>}
    <p className="muted">The duty scenarios are simulated. The timer is for practice and never blocks completion.</p>
    <button type="button" className="btn" onClick={() => setRun(performance.now())}>Start skills relay</button>
  </div>;

  return <div className="drill">
    <div className="toolbar"><h3>{round.title}</h3><span className="pill">{clock}s · {mistakes} {mistakes === 1 ? 'retry' : 'retries'}</span></div>
    <p>{round.instruction} Drag a card, or select it and tap a destination.</p>
    <div className="drill-cards" aria-label="Cards to place">
      {round.tasks.filter(item => !Object.hasOwn(placements, item.id)).map(item => <button
        key={item.id}
        type="button"
        className="drill-card"
        draggable
        aria-pressed={selected === item.id}
        onDragStart={event => {
          event.dataTransfer.setData('text/plain', item.id);
          setSelected(item.id);
        }}
        onClick={() => setSelected(selected === item.id ? null : item.id)}
      ><strong>{item.label}</strong><small>{item.detail}</small></button>)}
    </div>
    <div className="drill-slots" aria-label="Destinations">
      {round.slots.map(destination => {
        const placed = round.tasks.find(item => placements[item.id] === destination.id);
        return <button key={destination.id} type="button" className="drill-slot" data-filled={Boolean(placed)}
          onDragOver={event => event.preventDefault()}
          onDrop={event => { event.preventDefault(); place(event.dataTransfer.getData('text/plain'), destination.id); }}
          onClick={() => selected ? place(selected, destination.id) : setFeedback('Select a card first.')}>
          <strong>{destination.label}</strong><small>{placed ? '✓ ' + placed.label : 'Drop card here'}</small>
        </button>;
      })}
    </div>
    <p role="status">{feedback}</p>
    {Object.keys(placements).length === round.tasks.length &&
      <button type="button" className="btn" onClick={next}>{roundIndex < rounds.length - 1 ? 'Open the desk' : 'Finish skills relay'}</button>}
  </div>;
}
