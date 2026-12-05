const emblems = {
  first: [
    '.........', '..#####..', '..#...#..', '..#.#.#..', '..#.#.#..',
    '..#...#..', '..#####..', '.....#...', '.........',
  ],
  reliable: [
    '.........', '.......#.', '......##.', '.....##..', '.#..##...',
    '.####....', '..##.....', '.........', '.........',
  ],
  buddy: [
    '.........', '.##...##.', '.##...##.', '.........', '####.####',
    '####.####', '.###.###.', '.........', '.........',
  ],
  hero: [
    '....#....', '....#....', '...###...', '#########', '.#######.',
    '..#####..', '..##.##..', '.##...##.', '.........',
  ],
};

export function awardMedal(id) {
  const pixels = [...emblems[id].join('')].map(pixel => pixel === '#' ? '<i></i>' : '<i class="blank"></i>').join('');
  return `<span class="award-medal" data-award="${id}" aria-hidden="true">
    <span class="medal-coin"><span class="medal-emblem">${pixels}</span></span>
  </span>`;
}

export function earnedMedals(awards) {
  if (!awards.length) return '';
  return `<ul class="earned-medals" aria-label="Earned medals">${awards.map(award =>
    `<li>${awardMedal(award.id)}<strong>${award.name}</strong></li>`).join('')}</ul>`;
}
