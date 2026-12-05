import { people } from './data.js';

const sprite = [
  '...HHHH....', '..HHHHHHH..', '..HHSHSHH..', '..HSSSSSH..',
  '...SDSDS...', '...SSSSS...', '....SSS....', '.SSJJJJJSS.',
  '.SSJJJJJSS.', '..CJJJJJC..', '...JJJJJ...', '...TTTTT...',
  '..TTT.TTT..', '..TT...TT..', '..DDD.DDD..',
];

const palettes = {
  maya: ['#2c1623', '#ba754f', '#f14b66'],
  alex: ['#172438', '#e5aa7a', '#00ffd7'],
  sam: ['#292233', '#ca885b', '#fefc22'],
  ellie: ['#8d4534', '#f3bd9b', '#80a4ff'],
  jordan: ['#3d241a', '#aa6c46', '#ff8e5e'],
  aria: ['#3c284b', '#dea37d', '#fa95db'],
  riley: ['#64372c', '#efb38a', '#a4f3ca'],
};

function avatar(id) {
  const [hair, skin, jacket] = palettes[id];
  const colours = { H: hair, S: skin, J: jacket, D: '#161821', T: '#24305d', C: '#f8ead7' };
  return '<span class="pixel-avatar" aria-hidden="true">' +
    sprite.flatMap(row => [...row].map(pixel => '<i style="--pixel:' + (colours[pixel] ?? 'transparent') + '"></i>')).join('') +
    '</span>';
}

export function passportArcade(id, info, safe) {
  return `<section class="passport-arcade" aria-labelledby="crew-title">
    <h2 id="crew-title">Choose your volunteer</h2>
    <div class="arcade-content">
      <div class="crew-roster" aria-label="Demo volunteers">
        ${Object.entries(people).map(([key, person]) => `<button type="button" class="crew-member" data-action="profile-pick" data-value="${key}" aria-pressed="${id === key}" aria-label="${safe(person.name)}">
          ${avatar(key)}<span>${safe(person.name.split(' ')[0])}</span></button>`).join('')}
      </div>
      <div class="arcade-portrait">${avatar(id)}</div>
      <div class="arcade-stats">
        <h3>${safe(people[id].name)}</h3>
        <p>${safe(info.records.length ? people[id].lead ? 'Check-in lead' : 'Returning volunteer' : 'Newcomer')}</p>
        <dl><div><dt>Passport points</dt><dd>${info.score}</dd></div>
        <div><dt>Verified shifts</dt><dd>${info.records.length}</dd></div></dl>
      </div>
    </div>
  </section>`;
}
