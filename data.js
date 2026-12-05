'use strict';

const people = {
  maya: { name: 'Maya Patel', background: 'First-time volunteer', daysWaiting: 21 },
  alex: { name: 'Alex Chen', background: 'Check-in lead', daysWaiting: 19, lead: true },
  sam: { name: 'Sam Nguyen', background: 'First-time volunteer', daysWaiting: 13 },
  ellie: { name: 'Ellie Martin', background: 'Returning volunteer', daysWaiting: 8 },
  jordan: { name: 'Jordan Lee', background: 'Returning volunteer', daysWaiting: 32 },
  aria: { name: 'Aria Wilson', background: 'Returning volunteer', daysWaiting: 16 },
};

const events = {
  community: { title: 'Community AI Night', when: 'Thursday 10 December · 6:00–8:00 pm AEDT',
    time: '5:30 pm', checkIn: 'foyer desk', floor: 'main stage', hours: 2 },
  workshop: { title: 'AI Skills Workshop', when: 'Saturday 12 December · 10:00 am–1:00 pm AEDT',
    time: '9:30 am', checkIn: 'training room entrance', floor: 'workshop help desk', hours: 3 },
  engineer: {
    title: 'AI Engineer Sydney 2026', when: '7–8 December 2026 · Hilton Sydney',
    category: 'Conference', source: 'https://webdirections.org/ai-engineer/',
    time: '8:30 am', checkIn: 'demo registration desk', floor: 'demo information desk', hours: 2,
  },
  koalas: {
    title: 'Build AI × NeurIPS: Koalas After Dark', when: 'Thursday 10 December 2026 · 6:00–10:00 pm AEDT',
    category: 'Meetup', venue: 'WILD LIFE Sydney Zoo, Darling Harbour', source: 'https://luma.com/hxduf68y',
    time: '5:30 pm', checkIn: 'demo welcome desk', floor: 'demo rooftop help point', hours: 2,
  },
  beyond: {
    title: 'Beyond Earth · Digital Space Hackathon', when: 'Monday 14 December 2026 · 8:30 am–7:00 pm AEDT',
    category: 'Hackathon', venue: 'UTS Tech Lab, Botany', source: 'https://events.humanitix.com/beyond-earth-digital-space-hackathon',
    time: '8:00 am', checkIn: 'demo seminar room entrance', floor: 'demo team support desk', hours: 2,
  },
};

const roles = {
  lead: { group: 'Check-in', title: 'Check-in lead', skill: 'Team coordination', location: 'checkIn',
    duties: ['Brief your check-in buddy and review the guest list.', 'Help with guests who are missing from the list.', 'Let the organiser know when the entrance is ready.'] },
  buddy: { group: 'Check-in', title: 'Check-in buddy', skill: 'Guest check-in', location: 'checkIn',
    duties: ['Welcome guests and check names against the list.', 'Ask the check-in lead for help with missing names.', 'Direct checked-in guests to the event room.'] },
  floor: { group: 'Event floor', title: 'Event floor support', skill: 'Event operations', location: 'floor',
    duties: ['Keep walkways clear and report blocked access.', 'Direct attendees to the event area.', 'Help the floor lead with pack-down.'] },
};

const statusLabels = {
  offered: 'Awaiting game', confirmed: 'Confirmed', arrived: 'Checked in',
  late: 'Running late', completed: 'Verified', cancelled: 'Released',
};
const scoreRules = { completion: 20, punctuality: 10, mentoring: 10, feedback: 5 };
const tiers = [{ name: 'Bronze', threshold: 20 }, { name: 'Silver', threshold: 60 }, { name: 'Gold', threshold: 110 }];
const awards = [
  { id: 'first', name: 'First Shift', icon: '✦', description: 'Complete your first verified shift.', goal: 1, tally: records => records.length },
  { id: 'reliable', name: 'Reliable Volunteer', icon: '✓', description: 'Earn on-time verification on three shifts.', goal: 3, tally: records => records.filter(record => record.onTime).length },
  { id: 'buddy', name: 'Newcomer Mentor', icon: '↗', description: 'Help a newcomer on a verified shift.', goal: 1, tally: records => records.filter(record => record.mentored).length },
  { id: 'hero', name: 'Event Hero', icon: '★', description: 'Receive positive organiser feedback on two verified shifts.', goal: 2, tally: records => records.filter(record => record.feedback).length },
];

function questionSet(event, roleId) {
  const role = roles[roleId];
  return [
    { prompt: 'The event is about to start. Where do you meet your team?',
      options: ['Inside the main room when guests arrive', 'At the ' + event[role.location] + ' by ' + event.time, 'Outside the building after the event'],
      correct: 1, lesson: 'Your team meets at the ' + event[role.location] + ' by ' + event.time + ' for the pre-event briefing.' },
    roleId === 'floor'
      ? { prompt: 'An attendee spots a blocked walkway. What do you do?',
        options: ['Wait until pack-down', 'Ask attendees to find another entrance', 'Clear the route if safe and notify the floor lead'],
        correct: 2, lesson: 'Clear the route when safe, then notify the floor lead so the area stays accessible.' }
      : { prompt: 'A guest arrives and their name is missing from the list. What do you do?',
        options: [roleId === 'lead' ? 'Check with the organiser and help the guest' : 'Ask the check-in lead to help', 'Turn the guest away immediately', 'Add them without checking'],
        correct: 0, lesson: roleId === 'lead' ? 'Escalate the missing entry to the organiser and help the guest while it is checked.' : 'Ask your check-in lead to resolve the missing entry.' },
    { prompt: 'You realise you cannot make your confirmed shift. What do you do?',
      options: ['Wait until the event ends', 'Use Release my spot so the next eligible person can be offered it', 'Ask a friend to take the shift without telling anyone'],
      correct: 1, lesson: 'Releasing the spot early gives the organiser time to bring in a replacement.' },
  ];
}
