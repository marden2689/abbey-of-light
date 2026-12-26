/* The Library — Monastic Folios, Craft & Hours References, and Traditional Catholic Prayers */

export const LIBRARY_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'monasteries', label: 'Monasteries' },
  { id: 'craft', label: 'Craft & Hours' },
  { id: 'prayers', label: 'Prayers' }
];

export const PRAYER_SUBCATS = [
  { id: 'all', label: 'All Prayers' },
  { id: 'foundational', label: 'Foundational' },
  { id: 'marian', label: 'Marian' },
  { id: 'daily', label: 'Morning & Evening' },
  { id: 'litanies', label: 'Litanies & Acts' },
  { id: 'intercession', label: 'Intercession' }
];

export const LIBRARY_ITEMS = [
  // =========================================================================
  // MONASTERIES
  // =========================================================================
  {
    id: 'folio-iona',
    category: 'monasteries',
    title: 'Iona Abbey',
    subtitle: 'Hebrides · Founded c. 563 CE by St. Columba (Colm Cille)',
    icon: '☩',
    tags: ['monastery', 'iona', 'columba', 'peregrinatio', 'hebrides', 'sea'],
    nextDoor: [
      { tab: 'cloister', label: 'Open Cloister' },
      { tab: 'scriptorium', label: 'Open Scriptorium' },
      { tab: 'belfry', label: 'Open Belfry' }
    ],
    excerpt: 'On a windswept island off the coast of Mull, St. Columba embraced peregrinatio—white martyrdom for Christ—building a community of psalmody, stone crosses, and manuscript illumination shaped by the Atlantic tide.',
    sections: [
      {
        heading: 'Peregrinatio & the Crossing',
        body: 'In 563 CE, St. Columba (Colm Cille) sailed northward from Ireland with twelve companions in a hide-covered currach. Reaching the small island of Iona in the Inner Hebrides, he could no longer see the Irish shore—a deliberate sign of peregrinatio, leaving homeland and kin to live as a pilgrim for God.'
      },
      {
        heading: 'Rhythm of Sea & Psalm',
        body: 'The early timber and wattle enclosure followed the ancient monastic rule of prayer, manual labor, and study. Eight times a day the handbell summoned the brothers from peat-cutting, copying vellum, or fishing the sound to chant the Psalms as wind and surf struck the granite coast.'
      },
      {
        heading: 'Stone High Crosses & Illumination',
        body: 'Iona became the luminous heart of Insular Christianity. Its monks carved ringed stone high crosses—such as St. Martin’s and St. John’s—whose interlaced spirals united Gaelic artistry with the cross of Christ. Scholars closely link Iona’s scriptorium to the origins of the Book of Kells.'
      }
    ]
  },
  {
    id: 'folio-lindisfarne',
    category: 'monasteries',
    title: 'Lindisfarne (Holy Island)',
    subtitle: 'Northumbria · Founded 635 CE by St. Aidan · Home of St. Cuthbert',
    icon: '☧',
    tags: ['monastery', 'lindisfarne', 'aidan', 'cuthbert', 'northumbria', 'tidal', 'gospels'],
    nextDoor: [
      { tab: 'scriptorium', label: 'Open Scriptorium' },
      { tab: 'windows', label: 'Open Windows' },
      { tab: 'computus', label: 'Open Computus' }
    ],
    excerpt: 'Connected to the Northumbrian coast only twice a day by a tidal causeway, Lindisfarne blended Iona’s gentle pastoral mission with breathtaking Insular illumination in the Lindisfarne Gospels.',
    sections: [
      {
        heading: 'St. Aidan & the Northumbrian Mission',
        body: 'King Oswald of Northumbria invited monks from Iona to evangelize his northern kingdom. St. Aidan chose the tidal island of Lindisfarne in 635 CE, establishing a monastery characterized by humility, hospitality, and walking on foot to speak with villagers.'
      },
      {
        heading: 'St. Cuthbert & Tidal Stillness',
        body: 'Cuthbert served as prior and later bishop of Lindisfarne, known for his deep gentleness toward coastal birds and wildlife—especially the eider ducks still called “Cuddy’s ducks.” Seeking solitude, he retreated to the nearby Inner Farne islet, praying through the night beside the sea.'
      },
      {
        heading: 'The Tidal Causeway & the Gospels',
        body: 'Twice every twenty-four hours the North Sea withdraws to reveal a wet sandbar connecting Holy Island to the mainland, then returns to isolate it in silence. In that rhythm, the monk Eadfrith spent years crafting the Lindisfarne Gospels—carpet pages of lapis, woad, orpiment, and malachite honoring God’s Word.'
      }
    ]
  },

  // =========================================================================
  // CRAFT & HOURS
  // =========================================================================
  {
    id: 'folio-canonical-hours',
    category: 'craft',
    title: 'The Canonical Hours',
    subtitle: 'Liturgy of the Hours · Sanctifying Day & Night',
    icon: '🔔',
    tags: ['hours', 'matins', 'lauds', 'prime', 'terce', 'sext', 'none', 'vespers', 'compline', 'belfry'],
    nextDoor: [
      { tab: 'belfry', label: 'Open Belfry' },
      { tab: 'chapel', label: 'Open Chapel' }
    ],
    excerpt: 'Rooted in Psalm 119 (“Seven times a day I praise you”), the monastic day divides time into eight quiet offices marked by the ringing of the abbey bell.',
    sections: [
      {
        heading: 'Night & Dawn',
        body: 'Matins (Vigils) — The quiet watch before dawn, keeping vigil in darkness for the returning light.\nLauds — Morning praise at sunrise, greeting the new day with thanksgiving and the Benedictus.\nPrime — The first hour of work (traditionally 6 a.m.), dedicating the day’s labor to God.'
      },
      {
        heading: 'The Little Hours',
        body: 'Terce — Mid-morning (9 a.m.), remembering the descent of the Spirit at Pentecost.\nSext — High noon (12 p.m.), a brief pause amid the heat and labor of midday.\nNone — Mid-afternoon (3 p.m.), recalling the quiet offering of the Cross.'
      },
      {
        heading: 'Evening & Nightfall',
        body: 'Vespers — Evening prayer as the sun lowers and tapers are kindled, singing the Magnificat.\nCompline — The final office before sleep, commending the night in peace with the Nunc Dimittis.'
      }
    ]
  },
  {
    id: 'folio-pigments',
    category: 'craft',
    title: 'Pigments & Heraldry',
    subtitle: 'Mineral & Botanical Colors of the Medieval Scriptorium',
    icon: '✒',
    tags: ['pigments', 'orpiment', 'woad', 'malachite', 'vermilion', 'tyrian', 'ochre', 'scriptorium', 'windows'],
    nextDoor: [
      { tab: 'scriptorium', label: 'Open Scriptorium' },
      { tab: 'windows', label: 'Open Windows' }
    ],
    excerpt: 'Every illuminated leaf in the abbey scriptorium carried colors ground from stone, root, and shell—each chosen for durability, luminosity, and sacred symbolism.',
    sections: [
      {
        heading: 'Metals, Blues & Greens',
        body: 'Orpiment Gold — A luminous yellow mineral used to imitate beaten gold leaf when illuminating cross-bars and sacred monograms.\nWoad Blue — Derived from fermented leaves of Isatis tinctoria, giving Insular manuscripts their cool northern twilight blues.\nMalachite Green — Ground copper carbonate mineral signifying renewal, Ordinary Time, and living creation.'
      },
      {
        heading: 'Reds, Purples & Earth',
        body: 'Vermilion Red — Brilliant scarlet pigment used for rubricated initials, feast days, and Pentecost flame.\nTyrian Purple — Rare royal dye historically reserved for Advent, Lent, and imperial Gospel folios.\nOchre — Warm iron-rich earth clay anchoring borders and knotwork with humble permanence.'
      },
      {
        heading: 'Shell Gold & Vellum',
        body: 'Before pigment touched calfskin vellum, scribes dusted the surface with pumice and chalk so ink and gold would cling cleanly without bleeding—turning every page into a small window of light.'
      }
    ]
  },
  {
    id: 'folio-computus',
    category: 'craft',
    title: 'The Computus',
    subtitle: 'Lunar Cycles, Easter Reckoning & Liturgical Time',
    icon: '☾',
    tags: ['computus', 'easter', 'lunar', 'solstice', 'equinox', 'golden number', 'epact', 'calendar'],
    nextDoor: [
      { tab: 'computus', label: 'Open Computus' },
      { tab: 'cloister', label: 'Open Cloister' }
    ],
    excerpt: 'Computus was the medieval monastic art of harmonizing solar years with lunar months to determine the movable feast of Easter and frame the liturgical seasons.',
    sections: [
      {
        heading: 'Solar & Lunar Harmony',
        body: 'A solar year spans roughly 365.24 days, while twelve synodic lunar months last only 354.37 days. Monastic astronomers tracked the 19-year Metonic cycle—expressed by the Golden Number and Epact—to align moonrise and equinox across generations.'
      },
      {
        heading: 'Easter & the Movable Year',
        body: 'Following the Council of Nicaea (325 CE), Easter falls on the first Sunday after the first full moon occurring on or after the vernal equinox. From that single anchor follow Ash Wednesday (-46 days), Ascension (+39 days), and Pentecost (+49 days).'
      },
      {
        heading: 'The Eightfold Turning',
        body: 'Alongside the Church’s seasons of Advent, Christmastide, Epiphany, Lent, Eastertide, and Ordinary Time, Celtic monasteries remained attentive to the solar solstices, equinoxes, and quarter-days—Imbolc, Beltane, Lughnasadh, and Samhain.'
      }
    ]
  },

  // =========================================================================
  // TRADITIONAL CATHOLIC PRAYERS — FOUNDATIONAL
  // =========================================================================
  {
    id: 'prayer-sign-cross',
    category: 'prayers',
    subcat: 'foundational',
    title: 'Sign of the Cross',
    subtitle: 'Signum Crucis',
    icon: '✠',
    tags: ['sign of the cross', 'signum crucis', 'foundational', 'trinity', 'latin'],
    textEn: 'In the name of the Father, and of the Son, and of the Holy Spirit.\nAmen.',
    textLa: 'In nomine Patris, et Filii, et Spiritus Sancti.\nAmen.',
    excerpt: 'In the name of the Father, and of the Son, and of the Holy Spirit. Amen.'
  },
  {
    id: 'prayer-our-father',
    category: 'prayers',
    subcat: 'foundational',
    title: 'Our Father',
    subtitle: 'Pater Noster · The Lord’s Prayer',
    icon: '✦',
    tags: ['our father', 'pater noster', 'lords prayer', 'foundational', 'latin'],
    textEn: 'Our Father, who art in heaven,\nhallowed be thy name;\nthy kingdom come,\nthy will be done on earth as it is in heaven.\nGive us this day our daily bread,\nand forgive us our trespasses,\nas we forgive those who trespass against us;\nand lead us not into temptation,\nbut deliver us from evil.\nAmen.',
    textLa: 'Pater noster, qui es in caelis,\nsanctificetur nomen tuum.\nAdveniat regnum tuum.\nFiat voluntas tua, sicut in caelo et in terra.\nPanem nostrum quotidianum da nobis hodie,\net dimitte nobis debita nostra\nsicut et nos dimittimus debitoribus nostris.\nEt ne nos inducas in tentationem,\nsed libera nos a malo.\nAmen.',
    excerpt: 'Our Father, who art in heaven, hallowed be thy name; thy kingdom come, thy will be done on earth as it is in heaven.'
  },
  {
    id: 'prayer-hail-mary',
    category: 'prayers',
    subcat: 'foundational',
    title: 'Hail Mary',
    subtitle: 'Ave Maria',
    icon: '✿',
    tags: ['hail mary', 'ave maria', 'marian', 'foundational', 'rosary', 'latin'],
    textEn: 'Hail Mary, full of grace,\nthe Lord is with thee.\nBlessed art thou among women,\nand blessed is the fruit of thy womb, Jesus.\nHoly Mary, Mother of God,\npray for us sinners,\nnow and at the hour of our death.\nAmen.',
    textLa: 'Ave Maria, gratia plena,\nDominus tecum.\nBenedicta tu in mulieribus,\net benedictus fructus ventris tui, Iesus.\nSancta Maria, Mater Dei,\nora pro nobis peccatoribus,\nnunc et in hora mortis nostrae.\nAmen.',
    excerpt: 'Hail Mary, full of grace, the Lord is with thee. Blessed art thou among women, and blessed is the fruit of thy womb, Jesus.'
  },
  {
    id: 'prayer-glory-be',
    category: 'prayers',
    subcat: 'foundational',
    title: 'Glory Be',
    subtitle: 'Gloria Patri · Minor Doxology',
    icon: '✧',
    tags: ['glory be', 'gloria patri', 'doxology', 'foundational', 'trinity', 'latin'],
    textEn: 'Glory be to the Father,\nand to the Son,\nand to the Holy Spirit,\nas it was in the beginning,\nis now, and ever shall be,\nworld without end.\nAmen.',
    textLa: 'Gloria Patri, et Filio,\net Spiritui Sancto.\nSicut erat in principio,\net nunc, et semper,\net in saecula saeculorum.\nAmen.',
    excerpt: 'Glory be to the Father, and to the Son, and to the Holy Spirit, as it was in the beginning, is now, and ever shall be, world without end.'
  },
  {
    id: 'prayer-apostles-creed',
    category: 'prayers',
    subcat: 'foundational',
    title: 'Apostles’ Creed',
    subtitle: 'Symbolum Apostolorum',
    icon: '☩',
    tags: ['apostles creed', 'credo', 'foundational', 'rosary', 'latin'],
    textEn: 'I believe in God, the Father Almighty,\nCreator of heaven and earth,\nand in Jesus Christ, His only Son, our Lord,\nwho was conceived by the Holy Spirit,\nborn of the Virgin Mary,\nsuffered under Pontius Pilate,\nwas crucified, died and was buried;\nHe descended into hell;\non the third day He rose again from the dead;\nHe ascended into heaven,\nand is seated at the right hand of God the Father Almighty;\nfrom there He will come to judge the living and the dead.\n\nI believe in the Holy Spirit,\nthe holy catholic Church,\nthe communion of saints,\nthe forgiveness of sins,\nthe resurrection of the body,\nand life everlasting.\nAmen.',
    textLa: 'Credo in Deum Patrem omnipotentem,\nCreatorem caeli et terrae.\nEt in Iesum Christum, Filium eius unicum, Dominum nostrum,\nqui conceptus est de Spiritu Sancto,\nnatus ex Maria Virgine,\npassus sub Pontio Pilato,\ncrucifixus, mortuus, et sepultus,\ndescendit ad inferos,\ntertia die resurrexit a mortuis,\nascendit ad caelos,\nsedet ad dexteram Dei Patris omnipotentis,\ninde venturus est iudicare vivos et mortuos.\nCredo in Spiritum Sanctum,\nsanctam Ecclesiam catholicam,\nsanctorum communionem,\nremissionem peccatorum,\ncarnis resurrectionem,\nvitam aeternam.\nAmen.',
    excerpt: 'I believe in God, the Father Almighty, Creator of heaven and earth, and in Jesus Christ, His only Son, our Lord.'
  },
  {
    id: 'prayer-nicene-creed',
    category: 'prayers',
    subcat: 'foundational',
    title: 'Nicene Creed',
    subtitle: 'Symbolum Nicaeno-Constantinopolitanum · Traditional Summary',
    icon: '◈',
    tags: ['nicene creed', 'foundational', 'creed', 'council of nicaea'],
    textEn: 'I believe in one God, the Father almighty,\nmaker of heaven and earth, of all things visible and invisible.\n\nI believe in one Lord Jesus Christ, the Only Begotten Son of God,\nborn of the Father before all ages.\nGod from God, Light from Light, true God from true God,\nbegotten, not made, consubstantial with the Father;\nthrough him all things were made.\nFor us and for our salvation he came down from heaven,\nand by the Holy Spirit was incarnate of the Virgin Mary, and became man.\nFor our sake he was crucified under Pontius Pilate,\nhe suffered death and was buried, and rose again on the third day.\nHe ascended into heaven and is seated at the right hand of the Father.\nHe will come again in glory to judge the living and the dead,\nand his kingdom will have no end.\n\nI believe in the Holy Spirit, the Lord, the giver of life,\nwho proceeds from the Father and the Son,\nwho with the Father and the Son is adored and glorified,\nwho has spoken through the prophets.\nI believe in one, holy, catholic and apostolic Church.\nI confess one Baptism for the forgiveness of sins\nand I look forward to the resurrection of the dead\nand the life of the world to come.\nAmen.',
    excerpt: 'God from God, Light from Light, true God from true God, begotten, not made, consubstantial with the Father.'
  },

  // =========================================================================
  // MARIAN
  // =========================================================================
  {
    id: 'prayer-salve-regina',
    category: 'prayers',
    subcat: 'marian',
    title: 'Salve Regina (Hail Holy Queen)',
    subtitle: 'Traditional Compline & Rosary Antiphon',
    icon: '♛',
    tags: ['salve regina', 'hail holy queen', 'marian', 'rosary', 'compline', 'latin'],
    textEn: 'Hail, holy Queen, Mother of mercy,\nour life, our sweetness, and our hope.\nTo thee do we cry, poor banished children of Eve;\nto thee do we send up our sighs,\nmourning and weeping in this valley of tears.\nTurn then, most gracious advocate,\nthine eyes of mercy toward us;\nand after this our exile,\nshow unto us the blessed fruit of thy womb, Jesus.\nO clement, O loving, O sweet Virgin Mary.\n\nV. Pray for us, O holy Mother of God.\nR. That we may be made worthy of the promises of Christ.\nAmen.',
    textLa: 'Salve, Regina, Mater misericordiae,\nvita, dulcedo, et spes nostra, salve.\nAd te clamamus exsules filii Hevae.\nAd te suspiramus, gementes et flentes\nin hac lacrimarum valle.\nEia, ergo, advocata nostra,\nillos tuos misericordes oculos ad nos converte.\nEt Iesum, benedictum fructum ventris tui,\nnobis post hoc exsilium ostende.\nO clemens, O pia, O dulcis Virgo Maria.',
    excerpt: 'Hail, holy Queen, Mother of mercy, our life, our sweetness, and our hope.'
  },
  {
    id: 'prayer-memorare',
    category: 'prayers',
    subcat: 'marian',
    title: 'The Memorare',
    subtitle: 'Attributed to St. Bernard of Clairvaux',
    icon: '❀',
    tags: ['memorare', 'marian', 'bernard', 'intercession'],
    textEn: 'Remember, O most gracious Virgin Mary,\nthat never was it known that anyone who fled to thy protection,\nimplored thy help, or sought thine intercession\nwas left unaided.\nInspired by this confidence, I fly unto thee,\nO Virgin of virgins, my mother;\nto thee do I come, before thee I stand,\nsinful and sorrowful.\nO Mother of the Word Incarnate,\ndespise not my petitions,\nbut in thy mercy hear and answer me.\nAmen.',
    excerpt: 'Remember, O most gracious Virgin Mary, that never was it known that anyone who fled to thy protection was left unaided.'
  },
  {
    id: 'prayer-angelus',
    category: 'prayers',
    subcat: 'marian',
    title: 'The Angelus',
    subtitle: 'Morning, Noon & Evening Bell Devotion',
    icon: '🔔',
    tags: ['angelus', 'marian', 'belfry', 'noon', 'incarnation'],
    textEn: 'V. The Angel of the Lord declared unto Mary,\nR. And she conceived of the Holy Spirit.\n(Hail Mary…)\n\nV. Behold the handmaid of the Lord,\nR. Be it done unto me according to thy word.\n(Hail Mary…)\n\nV. And the Word was made flesh,\nR. And dwelt among us.\n(Hail Mary…)\n\nV. Pray for us, O holy Mother of God,\nR. That we may be made worthy of the promises of Christ.\n\nLet us pray: Pour forth, we beseech Thee, O Lord, Thy grace into our hearts; that we, to whom the incarnation of Christ, Thy Son, was made known by the message of an angel, may by His passion and cross be brought to the glory of His resurrection, through the same Christ our Lord.\nAmen.',
    excerpt: 'The Angel of the Lord declared unto Mary, and she conceived of the Holy Spirit.'
  },
  {
    id: 'prayer-regina-caeli',
    category: 'prayers',
    subcat: 'marian',
    title: 'Regina Caeli (Queen of Heaven)',
    subtitle: 'Eastertide Antiphon (replaces the Angelus)',
    icon: '☼',
    tags: ['regina caeli', 'marian', 'easter', 'alleluia', 'latin'],
    textEn: 'V. Queen of heaven, rejoice, alleluia.\nR. For he whom thou didst merit to bear, alleluia.\nV. Has risen, as he said, alleluia.\nR. Pray for us to God, alleluia.\n\nV. Rejoice and be glad, O Virgin Mary, alleluia.\nR. For the Lord has truly risen, alleluia.\n\nLet us pray: O God, who gave joy to the world through the resurrection of thy Son, our Lord Jesus Christ, grant we beseech thee, that through the intercession of the Virgin Mary, his Mother, we may obtain the joys of everlasting life. Through the same Christ our Lord.\nAmen.',
    textLa: 'Regina caeli, laetare, alleluia;\nQuia quem meruisti portare, alleluia,\nResurrexit, sicut dixit, alleluia,\nOra pro nobis Deum, alleluia.',
    excerpt: 'Queen of heaven, rejoice, alleluia. For he whom thou didst merit to bear has risen, as he said, alleluia.'
  },

  // =========================================================================
  // MORNING & EVENING
  // =========================================================================
  {
    id: 'prayer-grace-meals',
    category: 'prayers',
    subcat: 'daily',
    title: 'Grace Before & After Meals',
    subtitle: 'Benedictio Mensae',
    icon: '🍞',
    tags: ['grace', 'meals', 'morning', 'evening', 'daily', 'thanksgiving', 'latin'],
    textEn: 'Before Meals:\nBless us, O Lord, and these thy gifts,\nwhich we are about to receive from thy bounty,\nthrough Christ our Lord.\nAmen.\n\nAfter Meals:\nWe give thee thanks for all thy benefits,\nO almighty God, who livest and reignest world without end.\nAmen.\nMay the souls of the faithful departed,\nthrough the mercy of God, rest in peace.\nAmen.',
    textLa: 'Benedic, Domine, nos et haec tua dona,\nquae de tua largitate sumus sumpturi.\nPer Christum Dominum nostrum.\nAmen.',
    excerpt: 'Bless us, O Lord, and these thy gifts, which we are about to receive from thy bounty, through Christ our Lord.'
  },
  {
    id: 'prayer-st-patrick-breastplate',
    category: 'prayers',
    subcat: 'daily',
    title: 'St. Patrick’s Breastplate',
    subtitle: 'Lorica of Saint Patrick · Full Traditional Hymn',
    icon: '☘',
    tags: ['st patrick', 'patrick', 'breastplate', 'lorica', 'irish', 'celtic', 'morning', 'protection', 'christ with me', 'i bind unto myself'],
    hasExcerptToggle: true,
    fullLabel: 'Full Text',
    shortLabel: 'Short Version',
    textEnShort: 'Christ with me,\nChrist before me,\nChrist behind me,\nChrist in me,\nChrist beneath me,\nChrist above me,\nChrist on my right,\nChrist on my left,\nChrist when I lie down,\nChrist when I sit down,\nChrist when I arise,\nChrist in the heart of every man who thinks of me,\nChrist in the mouth of everyone who speaks of me,\nChrist in every eye that sees me,\nChrist in every ear that hears me.\n\nAmen.',
    textEn: 'I bind unto myself today\nThe strong Name of the Trinity,\nBy invocation of the same,\nThe Three in One and One in Three.\n\nI bind this day to me for ever.\nBy power of faith, Christ’s incarnation;\nHis baptism in the Jordan river;\nHis death on Cross for my salvation;\nHis bursting from the spiced tomb;\nHis riding up the heavenly way;\nHis coming at the day of doom;\nI bind unto myself today.\n\nI bind unto myself the power\nOf the great love of the cherubim;\nThe sweet ‘well done’ in judgment hour,\nThe service of the seraphim,\nConfessors’ faith, Apostles’ word,\nThe Patriarchs’ prayers, the Prophets’ scrolls,\nAll good deeds done unto the Lord,\nAnd purity of virgin souls.\n\nI bind unto myself today\nThe virtues of the starlit heaven,\nThe glorious sun’s life-giving ray,\nThe whiteness of the moon at even,\nThe flashing of the lightning free,\nThe whirling wind’s tempestuous shocks,\nThe stable earth, the deep salt sea,\nAround the old eternal rocks.\n\nI bind unto myself today\nThe power of God to hold and lead,\nHis eye to watch, His might to stay,\nHis ear to hearken to my need.\nThe wisdom of my God to teach,\nHis hand to guide, His shield to ward,\nThe word of God to give me speech,\nHis heavenly host to be my guard.\n\nAgainst the demon snares of sin,\nThe vice that gives temptation force,\nThe natural lusts that war within,\nThe hostile men that mar my course;\nOr few or many, far or nigh,\nIn every place and in all hours,\nAgainst their fierce hostility,\nI bind to me these holy powers.\n\nAgainst all Satan’s spells and wiles,\nAgainst false words of heresy,\nAgainst the knowledge that defiles,\nAgainst the heart’s idolatry,\nAgainst the wizard’s evil craft,\nAgainst the death wound and the burning,\nThe choking wave and the poisoned shaft,\nProtect me, Christ, till Thy returning.\n\nChrist be with me, Christ within me,\nChrist behind me, Christ before me,\nChrist beside me, Christ to win me,\nChrist to comfort and restore me.\nChrist beneath me, Christ above me,\nChrist in quiet, Christ in danger,\nChrist in hearts of all that love me,\nChrist in mouth of friend and stranger.\n\nI bind unto myself the Name,\nThe strong Name of the Trinity;\nBy invocation of the same.\nThe Three in One, and One in Three,\nOf Whom all nature hath creation,\nEternal Father, Spirit, Word:\nPraise to the Lord of my salvation,\nSalvation is of Christ the Lord.\n\nAmen.',
    excerpt: 'I bind unto myself today The strong Name of the Trinity, By invocation of the same, The Three in One and One in Three.'
  },
  {
    id: 'prayer-st-patrick-breastplate-short',
    category: 'prayers',
    subcat: 'daily',
    title: 'St. Patrick’s Breastplate (Short Version)',
    subtitle: 'Christ With Me · Companion Excerpt',
    icon: '☘',
    tags: ['st patrick', 'patrick', 'breastplate', 'lorica', 'short', 'irish', 'celtic', 'morning', 'protection', 'christ with me'],
    textEn: 'Christ with me,\nChrist before me,\nChrist behind me,\nChrist in me,\nChrist beneath me,\nChrist above me,\nChrist on my right,\nChrist on my left,\nChrist when I lie down,\nChrist when I sit down,\nChrist when I arise,\nChrist in the heart of every man who thinks of me,\nChrist in the mouth of everyone who speaks of me,\nChrist in every eye that sees me,\nChrist in every ear that hears me.\n\nAmen.',
    excerpt: 'Christ with me, Christ before me, Christ behind me, Christ in me, Christ beneath me, Christ above me.'
  },

  // =========================================================================
  // LITANIES & ACTS
  // =========================================================================
  {
    id: 'prayer-act-contrition',
    category: 'prayers',
    subcat: 'litanies',
    title: 'Act of Contrition',
    subtitle: 'Traditional Evening Examination & Repentance',
    icon: '🕯',
    tags: ['act of contrition', 'repentance', 'mercy', 'compline', 'litanies'],
    textEn: 'O my God, I am heartily sorry for having offended Thee,\nand I detest all my sins because of Thy just punishments,\nbut most of all because they offend Thee, my God,\nwho art all-good and deserving of all my love.\nI firmly resolve, with the help of Thy grace,\nto sin no more and to avoid the near occasions of sin.\nAmen.',
    excerpt: 'O my God, I am heartily sorry for having offended Thee, and I firmly resolve, with the help of Thy grace, to sin no more.'
  },
  {
    id: 'prayer-anima-christi',
    category: 'prayers',
    subcat: 'litanies',
    title: 'Anima Christi (Soul of Christ)',
    subtitle: '14th-Century Eucharistic Prayer',
    icon: '🍷',
    tags: ['anima christi', 'soul of christ', 'eucharist', 'communion', 'litanies', 'latin'],
    textEn: 'Soul of Christ, sanctify me.\nBody of Christ, save me.\nBlood of Christ, inebriate me.\nWater from the side of Christ, wash me.\nPassion of Christ, strengthen me.\nO good Jesus, hear me.\nWithin thy wounds hide me.\nSuffer me not to be separated from thee.\nFrom the malicious enemy defend me.\nIn the hour of my death call me,\nand bid me come unto thee,\nthat with thy saints I may praise thee\nforever and ever.\nAmen.',
    textLa: 'Anima Christi, sanctifica me.\nCorpus Christi, salva me.\nSanguis Christi, inebria me.\nAqua lateris Christi, lava me.\nPassio Christi, conforta me.\nO bone Iesu, exaudi me.\nIntra tua vulnera absconde me.\nNe permittas me separari a te.\nAb hoste maligno defende me.\nIn hora mortis meae voca me.\nEt iube me venire ad te,\nut cum Sanctis tuis laudem te\nin saecula saeculorum.\nAmen.',
    excerpt: 'Soul of Christ, sanctify me. Body of Christ, save me. Within thy wounds hide me.'
  },

  // =========================================================================
  // INTERCESSION
  // =========================================================================
  {
    id: 'prayer-come-holy-spirit',
    category: 'prayers',
    subcat: 'intercession',
    title: 'Come, Holy Spirit',
    subtitle: 'Veni, Sancte Spiritus · Invocation of Light',
    icon: '🕊',
    tags: ['come holy spirit', 'veni sancte spiritus', 'pentecost', 'intercession', 'latin'],
    textEn: 'Come, Holy Spirit, fill the hearts of your faithful\nand kindle in them the fire of your love.\n\nV. Send forth your Spirit and they shall be created,\nR. And you shall renew the face of the earth.\n\nLet us pray: O God, who by the light of the Holy Spirit\ndid instruct the hearts of the faithful,\ngrant that by the same Holy Spirit\nwe may be truly wise and ever enjoy his consolations.\nThrough Christ our Lord.\nAmen.',
    textLa: 'Veni, Sancte Spiritus,\nreple tuorum corda fidelium,\net tui amoris in eis ignem accende.',
    excerpt: 'Come, Holy Spirit, fill the hearts of your faithful and kindle in them the fire of your love.'
  },
  {
    id: 'prayer-st-michael',
    category: 'prayers',
    subcat: 'intercession',
    title: 'Prayer to St. Michael',
    subtitle: 'Defensor · Protection & Strength',
    icon: '⚔',
    tags: ['st michael', 'archangel', 'protection', 'intercession', 'sancte michael'],
    textEn: 'Saint Michael the Archangel,\ndefend us in battle.\nBe our protection against the wickedness and snares of the devil.\nMay God rebuke him, we humbly pray;\nand do thou, O Prince of the heavenly host,\nby the power of God,\nthrust into hell Satan and all the evil spirits\nwho prowl about the world seeking the ruin of souls.\nAmen.',
    excerpt: 'Saint Michael the Archangel, defend us in battle. Be our protection against the wickedness and snares of the devil.'
  }
];
