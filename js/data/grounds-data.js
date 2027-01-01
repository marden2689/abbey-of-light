/* ============================================================
 * WAVE 10 DATA — The Courtyard & The Apiary (Offline)
 * ============================================================ */

export const CANONICAL_HOURS = [
  { id: 'vigils', name: 'Matins / Vigils', latin: 'Vigiliae', start: 0, end: 4, isDay: false, note: 'Watch of the quiet night — stars and distant surf.' },
  { id: 'lauds', name: 'Lauds', latin: 'Laudes', start: 4, end: 6, isDay: false, note: 'First pale light rising over the eastern wall.' },
  { id: 'prime', name: 'Prime', latin: 'Prima', start: 6, end: 9, isDay: true, note: 'The morning hour — work and prayer begin in stillness.' },
  { id: 'terce', name: 'Terce', latin: 'Tertia', start: 9, end: 12, isDay: true, note: 'Third hour — sunlight climbs across the flagstones.' },
  { id: 'sext', name: 'Sext', latin: 'Sexta', start: 12, end: 15, isDay: true, note: 'Midday pause — the shadow shortens beneath the gnomon.' },
  { id: 'none', name: 'None', latin: 'Nona', start: 15, end: 17, isDay: true, note: 'Afternoon light leans warm across the stone garth.' },
  { id: 'vespers', name: 'Vespers', latin: 'Vesperae', start: 17, end: 20, isDay: true, note: 'Evening lamp-lighting and giving thanks for the day.' },
  { id: 'compline', name: 'Compline', latin: 'Completorium', start: 20, end: 24, isDay: false, note: 'Night prayer — rest descends over dovecote and skeps.' }
];

export function getCanonicalHour(date = new Date()) {
  const h = date.getHours();
  for (let i = 0; i < CANONICAL_HOURS.length; i++) {
    const ch = CANONICAL_HOURS[i];
    if (h >= ch.start && h < ch.end) return ch;
  }
  return CANONICAL_HOURS[0];
}

export const WELL_REFLECTIONS = [
  { text: 'Go, sit in your cell, and your cell will teach you everything.', source: 'Abba Moses · Desert Fathers' },
  { text: 'Peace is kept not by silencing the sea, but by holding a quiet rudder.', source: 'Insular Monastic Saying' },
  { text: 'If a man has no peace within himself, he will not find it in a wider courtyard.', source: 'After Thomas à Kempis' },
  { text: 'As water receives the sky without holding it, let each hour pass without grasping.', source: 'Abbey Well Reflection' },
  { text: 'Guard your tongue as you guard the spring; clear water takes patience to settle.', source: 'Sayings of the Elders' },
  { text: 'Begin again. Every morning the well is full, whether yesterday was dry or brimming.', source: 'Rule of St. Benedict · Spirit' },
  { text: 'Even a single cup drawn in kindness keeps a desert house alive.', source: 'Cf. Matthew 10:42' },
  { text: 'Walk slowly over worn stone; many faithful feet have softened its edges before you.', source: 'Iona Wayfarer Saying' },
  { text: 'The lamp asks nothing for itself; it simply yields its oil to warm the room.', source: 'Celtic Cloister Proverb' },
  { text: 'Listen with the ear of your heart before you hurry to answer the day.', source: 'Rule of St. Benedict · Prologue' },
  { text: 'Where there is humility, there is rest; where there is quiet, the well runs clear.', source: 'Abba Poemen · Desert Fathers' },
  { text: 'A small fidelity today is heavier than a grand promise postponed until autumn.', source: 'Abbey of Light Reflection' },
  { text: 'Do not despise the hour of small things; the spring fills the cistern drop by drop.', source: 'Cf. Zechariah 4:10' },
  { text: 'Bless what is ordinary: cold water, dry bread, swept flagstones, honest work.', source: 'Monastic Blessing' },
  { text: 'In stillness the silt settles, and you remember what was clear all along.', source: 'Sayings of the Elders' },
  { text: 'May the Lord of the wellspring grant you cool water for the road and rest at nightfall.', source: 'Irish Pilgrim Blessing' }
];

export const DOVECOTE_VERSES = [
  { seasons: ['advent'], text: '“The night is far spent, the day is at hand: let us therefore cast off the works of darkness, and let us put on the armour of light.”', ref: 'Romans 13:12' },
  { seasons: ['christmas', 'epiphany'], text: '“And the light shineth in darkness; and the darkness comprehended it not.”', ref: 'John 1:5' },
  { seasons: ['lent'], text: '“Create in me a clean heart, O God; and renew a right spirit within me.”', ref: 'Psalm 51:10' },
  { seasons: ['easter'], text: '“This is the day which the LORD hath made; we will rejoice and be glad in it.”', ref: 'Psalm 118:24' },
  { seasons: ['pentecost'], text: '“Send forth thy Spirit, and they shall be created; and thou shalt renew the face of the earth.”', ref: 'Psalm 104:30' },
  { seasons: ['ordinary'], text: '“Oh that I had wings like a dove! for then would I fly away, and be at rest.”', ref: 'Psalm 55:6' },
  { seasons: ['ordinary'], text: '“Be ye therefore wise as serpents, and harmless as doves.”', ref: 'Matthew 10:16' },
  { seasons: ['ordinary'], text: '“The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures: he leadeth me beside the still waters.”', ref: 'Psalm 23:1–2' },
  { seasons: ['ordinary'], text: '“Behold the fowls of the air: for they sow not, neither do they reap... yet your heavenly Father feedeth them.”', ref: 'Matthew 6:26' },
  { seasons: ['ordinary'], text: '“He shall cover thee with his feathers, and under his wings shalt thou trust.”', ref: 'Psalm 91:4' },
  { seasons: ['ordinary'], text: '“Let all your things be done with charity.”', ref: '1 Corinthians 16:14' },
  { seasons: ['ordinary'], text: '“In quietness and in confidence shall be your strength.”', ref: 'Isaiah 30:15' },
  { seasons: ['ordinary'], text: '“How lovely are thy tabernacles, O LORD of hosts! Yea, the sparrow hath found an house.”', ref: 'Psalm 84:1, 3' },
  { seasons: ['ordinary'], text: '“Come unto me, all ye that labour and are heavy laden, and I will give you rest.”', ref: 'Matthew 11:28' }
];

export const WAGGLE_BLOOMS = [
  { id: 'heather', name: 'Heather', color: '#b474b8', center: '#f2d98a', x: 0.14, y: 0.34, slotIdx: 0, source: 'coast' },
  { id: 'hawthorn', name: 'Hawthorn', color: '#f7f0e6', center: '#e0a856', x: 0.30, y: 0.20, slotIdx: 1, source: 'coast' },
  { id: 'clover', name: 'White Clover', color: '#f2ede2', center: '#d9c68a', x: 0.50, y: 0.15, slotIdx: 2, source: 'coast' },
  { id: 'thyme', name: 'Wild Thyme', color: '#9c78c8', center: '#f7d682', x: 0.70, y: 0.20, slotIdx: 3, source: 'coast' },
  { id: 'thrift', name: 'Sea Thrift', color: '#e28ea6', center: '#fae4a8', x: 0.86, y: 0.34, slotIdx: 4, source: 'coast' }
];

/* 19-cell hexagonal axial coordinates (q, r with |q|<=2, |r|<=2, |q+r|<=2) */
export const HEX_CELLS = (() => {
  const cells = [];
  let idx = 0;
  for (let r = -2; r <= 2; r++) {
    const q1 = Math.max(-2, -r - 2);
    const q2 = Math.min(2, -r + 2);
    for (let q = q1; q <= q2; q++) {
      cells.push({ idx: idx++, q, r });
    }
  }
  return cells;
})();

export const HONEYCOMB_PATTERNS = [
  {
    id: 'star',
    name: "Sixfold Star / St. Gobnait's Cross",
    note: 'Center plus the six cardinal points.',
    cells: HEX_CELLS.filter(c => {
      const dist = Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(c.q + c.r));
      return dist === 0 || (dist === 2 && (c.q === 0 || c.r === 0 || c.q + c.r === 0));
    }).map(c => c.idx)
  },
  {
    id: 'rosette',
    name: 'Abbey Rosette',
    note: 'Center cell and the six inner petals.',
    cells: HEX_CELLS.filter(c => Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(c.q + c.r)) <= 1).map(c => c.idx)
  },
  {
    id: 'ring',
    name: 'Cloister Wreath',
    note: 'The twelve outer cells around an open heart.',
    cells: HEX_CELLS.filter(c => Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(c.q + c.r)) === 2).map(c => c.idx)
  },
  {
    id: 'prior',
    name: "The Prior's Seal",
    note: 'Cap all 19 cells in gleaming beeswax.',
    cells: HEX_CELLS.map(c => c.idx)
  }
];

export const APIARY_LORE = [
  {
    id: 'gobnait',
    title: 'St. Gobnait',
    subtitle: 'Patroness of Irish Beekeepers · Ballyvourney',
    feast: 'February 11',
    text: 'In the wooded hills of Ballyvourney, Co. Cork, sixth-century Abbess Gobnait guided her convent with craft and hospitality. Legend recalls that when raiders approached the abbey, she loosed a swarm of bees from her skeps to turn them back without shedding blood. Ever since, her image bears a beehive, and beekeepers ask her blessing for calm colonies and gentle harvests.'
  },
  {
    id: 'modomnoc',
    title: 'St. Modomnoc',
    subtitle: 'Bearer of Honeybees to Ireland · 6th c.',
    feast: 'February 13',
    text: 'While studying under St. David at Mynyw in Wales, the Irish monk Modomnoc tended the monastery’s hives with quiet devotion. When he sailed home for Ireland, the bees loved his care so dearly that they swarmed onto the prow of his coracle three times over. Moved, St. David blessed the voyage, and tradition remembers Modomnoc as the monk who first brought honeybees across the Irish Sea.'
  },
  {
    id: 'bechbretha',
    title: 'Bechbretha',
    subtitle: 'Ancient Irish Brehon Bee-Judgements · 7th c.',
    feast: 'Monastic Law Tract',
    text: 'Early Irish legal scholars recorded an entire tract called Bechbretha (“Bee-Judgements”) governing hives, swarms, and grazing flowers. Neighbors shared the honey of wandering swarms in fair proportion over three years, and every beekeeper knew the worth of a healthy skep: not merely sweetness on the table, but light for the altar and salve for the infirmary.'
  },
  {
    id: 'paschal',
    title: 'Beeswax & the Paschal Flame',
    subtitle: 'The Exsultet · Vigil of Easter',
    feast: 'Easter Vigil',
    text: 'Every Easter Vigil, the ancient hymn of the Exsultet gives thanks for “the work of the bees”—praising the pure flame fed by golden wax gathered from coastal heather, clover, and wild thyme. In monastic abbeys, beeswax tapers burn with steady scent and minimal smoke, linking the quiet labor of the apiary directly to the votive candles glowing inside the Chapel.'
  }
];

export const BEE_FACTS_DECK = [
  { id: 'f01', cat: 'Patron Saint', title: 'St. Gobnait of Ballyvourney', teaser: 'Who defended an abbey using only a swarm of bees?', text: 'Sixth-century Abbess St. Gobnait kept skeps among the wooded valleys of Co. Cork. Irish tradition tells that when raiders arrived, she loosed her bees to scatter them peacefully—earning her place as patroness of beekeepers and ironworkers.' },
  { id: 'f02', cat: 'Monastic History', title: 'St. Modomnoc’s Coracle', teaser: 'How did monastic tradition say honeybees crossed the Irish Sea?', text: 'After tending St. David’s hives in Wales, the Irish monk Modomnoc boarded his skin-covered coracle for home. Three times the bees swarmed to follow him, until St. David blessed them to accompany him across the sea to Ireland.' },
  { id: 'f03', cat: 'Brehon Law', title: 'Bechbretha — Bee-Judgements', teaser: 'Why did early Ireland devote a whole legal tract to bees?', text: 'Compiled in the 7th century, Bechbretha settled every question of swarms, nectar rights on neighboring meadows, and compensation for stings—reflecting how vital honey and beeswax were to monasteries, feasting halls, and churches.' },
  { id: 'f04', cat: 'Liturgy', title: 'The Paschal Exsultet', teaser: 'Which ancient Easter hymn directly praises the honeybee?', text: 'During the Easter Vigil, the Exsultet celebrates the tall Paschal candle as “the work of the bees”—honoring the pure wax drawn from wild blossoms that feeds Christ’s steady flame through the night.' },
  { id: 'f05', cat: 'Geometry', title: 'Hexagonal Efficiency', teaser: 'Why do bees build six-sided cells instead of squares or circles?', text: 'Of all shapes that tile a flat plane without gaps, a regular hexagon encloses the largest area using the least perimeter—saving immense energy in secreted beeswax while forming an extraordinarily rigid lattice.' },
  { id: 'f06', cat: 'Communication', title: 'The Waggle Dance', teaser: 'How does a scout bee share a meadow’s exact direction?', text: 'Inside the dark hive, a returning scout dances a figure-eight on the vertical comb. The angle of the central vibrating “waggle run” relative to straight up matches the bloom’s angle relative to the sun outside.' },
  { id: 'f07', cat: 'Communication', title: 'Distance in Duration', teaser: 'How do sister bees measure how far to fly?', text: 'The longer the scout shakes her abdomen during the waggle run, the farther the patch of coastal heather or clover lies—roughly one second of buzzing for every kilometer over open moor and cliff.' },
  { id: 'f08', cat: 'Thermal Biology', title: 'Winter Thermal Clustering', teaser: 'How does a colony survive frost without hibernating?', text: 'Honeybees huddle in a living sphere around their queen. By uncoupling their flight muscles and shivering invisibly, workers generate steady warmth, holding the cluster core near 35 °C (95 °F) even in winter gales.' },
  { id: 'f09', cat: 'Wax Craft', title: 'Eight Wax Mirrors', teaser: 'Where inside the bee’s body does beeswax originate?', text: 'Young house bees aged roughly 12 to 18 days secrete tiny translucent wax scales from eight specialized glands beneath their abdomen, chewing them warm and pliable before sculpting razor-thin cell walls.' },
  { id: 'f10', cat: 'Wax Economy', title: 'Honey to Make Wax', teaser: 'How much honey does a hive consume to build one pound of wax?', text: 'Producing beeswax takes tremendous caloric labor: bees consume roughly six to eight pounds of honey just to secrete a single pound of pure golden comb wax—making every dipped altar taper precious.' },
  { id: 'f11', cat: 'Botany', title: 'Heather’s Thixotropic Honey', teaser: 'Why does ling heather honey cling like jelly inside the comb?', text: 'Coastal heather (Calluna vulgaris) yields a rich amber honey that behaves as a gel until stirred or agitated, turning fluid under pressure before thickening again—prized by monastic apiarists since the Middle Ages.' },
  { id: 'f12', cat: 'Botany', title: 'White Clover Staples', teaser: 'Why is white clover called the quiet backbone of island apiaries?', text: 'Clover fixes nitrogen in thin coastal turf and blooms steadily from late spring through autumn, supplying reliable pale nectar and crisp floral wax ideal for smokeless chapel candles.' },
  { id: 'f13', cat: 'Botany', title: 'Hawthorn’s May Bloom', teaser: 'What signal do coastal hawthorn hedgerows give the hives?', text: 'When white hawthorn (“Mayflower”) breaks across stone field walls, spring colonies rapidly expand brood and store surplus nectar, giving shelter against salt winds.' },
  { id: 'f14', cat: 'Botany', title: 'Wild Thyme & Sea Thrift', teaser: 'How do cliffside herbs shape honey aroma?', text: 'Creeping wild thyme and pink sea thrift hug warm limestone ledges above the Atlantic surf, gifting coastal harvests with bright herbal notes and gentle antiseptic compounds.' },
  { id: 'f15', cat: 'Architecture', title: 'Stone Bee Boles', teaser: 'Why were monastic garden walls built with arched recesses?', text: 'Bee boles—like the four arched limestone niches in the Abbey Apiary—sheltered woven straw skeps from Atlantic rain and driving north winds while trapping afternoon solar warmth.' },
  { id: 'f16', cat: 'Architecture', title: 'Woven Straw Skeps', teaser: 'How were medieval domed hives crafted before wooden frames?', text: 'Monks coiled dried rye straw or willow bound tightly with split bramble strips, creating breathable insulated domes with a small arched flight doorway facing south-east for morning sun.' },
  { id: 'f17', cat: 'Sensory Calm', title: 'Why Cool Smoke Calms Bees', teaser: 'What does a gentle puff from the clay smoker actually do?', text: 'Cool wood or herb smoke temporarily masks alarm pheromones (like isoamyl acetate) and prompts bees to sip a little honey in quiet preparation—never harming them when applied with calm, steady breaths.' },
  { id: 'f18', cat: 'Chapel Light', title: 'Pure Beeswax Flame', teaser: 'Why did monasteries prize beeswax over tallow for altar candles?', text: 'Tallow smoked heavily and smelled of animal fat; pure beeswax burns at a higher melting point with a warm golden radiance, clean air, and a faint sweet fragrance of heated honey.' },
  { id: 'f19', cat: 'Hive Medicine', title: 'Propolis — “Bee Glue”', teaser: 'How do bees seal hairline drafts and guard against rot?', text: 'Foragers gather sticky resins from willow, poplar, and alder buds, mixing them with wax to coat hive interiors with propolis—a fragrant antimicrobial varnish that keeps the brood nest extraordinarily sterile.' },
  { id: 'f20', cat: 'Biology', title: 'Flower Constancy', teaser: 'Why does one bee visit a single flower species per trip?', text: 'A honeybee stays faithful to one bloom type—say, only clover or only thyme—on each foraging flight. That focus ensures accurate pollen transfer and maximizes harvest speed.' },
  { id: 'f21', cat: 'Craft', title: 'Ripening Nectar by Wing', teaser: 'How do bees turn watery nectar into thick, ageless honey?', text: 'House bees fan thousands of wingbeats across open cells every hour, drawing dry warm air over the comb until water content drops below ~18%, when they seal each hexagon beneath fresh white wax cappings.' },
  { id: 'f22', cat: 'Craft', title: 'Cooling Between Taper Dips', teaser: 'Why must hand-dipped altar tapers pause in cool air?', text: 'Plunging a wick straight back into molten wax melts away the previous coat. Lifting slowly and letting each thin amber layer set in cool air builds smooth, concentric rings that burn evenly.' },
  { id: 'f23', cat: 'Life Cycle', title: 'Many Tasks in One Lifetime', teaser: 'Do worker bees change jobs as they grow older?', text: 'Yes—young workers begin as cell cleaners and nurses, advance to wax builders and guards at the arched entrance, and only take to the coastal skies as foragers in the final chapter of their lives.' },
  { id: 'f24', cat: 'Monastic Spirit', title: 'Ora et Labora in the Skep', teaser: 'Why did ancient Fathers liken the cell to a beehive?', text: 'Monastic writers admired the bee’s quiet diligence, shared goods, and pure fruit: gathering sweetness from humble coastal flowers without harming a single petal, turning ordinary labor into light for prayer.' }
];

