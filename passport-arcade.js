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

export function avatarPixels(id) {
  const [hair, skin, jacket] = palettes[id];
  const colours = { H: hair, S: skin, J: jacket, D: '#161821', T: '#24305d', C: '#f8ead7' };
  return sprite.flatMap(row => [...row].map(pixel => colours[pixel] ?? 'transparent'));
}

function avatar(id) {
  return '<span class="pixel-avatar" aria-hidden="true">' +
    avatarPixels(id).map(colour => '<i style="--pixel:' + colour + '"></i>').join('') +
    '</span>';
}

export function passportArcade(id, info, safe) {
  const person = people[id];
  const status = info.records.length ? (person.lead ? 'Check-in lead' : 'Returning volunteer') : 'Newcomer';
  return `<section class="passport-arcade" aria-labelledby="passport-name">
    <div class="arcade-portrait">${avatar(id)}</div>
    <div class="arcade-stats">
      <h2 id="passport-name" tabindex="-1">${safe(person.name)}</h2>
      <p>${status}</p>
    </div>
    <details class="passport-character-picker">
      <summary>Choose a demo volunteer</summary>
      <div class="character-roster">${Object.entries(people).map(([key, volunteer]) =>
        `<button type="button" class="character-option" data-action="profile-pick" data-value="${key}"
          aria-label="${safe(volunteer.name)}" aria-pressed="${key === id}">${avatar(key)}<span>${safe(volunteer.name.split(' ')[0])}</span></button>`).join('')}</div>
    </details>
  </section>`;
}
