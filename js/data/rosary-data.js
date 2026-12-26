/* The Rosary — 4 Mystery Sets, Weekday Mapping & Traditional Prayers */

export const ROSARY_PRAYERS = {
  signOfCross: {
    title: 'Sign of the Cross',
    text: 'In the name of the Father, and of the Son, and of the Holy Spirit. Amen.'
  },
  apostlesCreed: {
    title: 'Apostles’ Creed',
    text: 'I believe in God, the Father Almighty, Creator of heaven and earth, and in Jesus Christ, His only Son, our Lord, who was conceived by the Holy Spirit, born of the Virgin Mary, suffered under Pontius Pilate, was crucified, died and was buried; He descended into hell; on the third day He rose again from the dead; He ascended into heaven, and is seated at the right hand of God the Father Almighty; from there He will come to judge the living and the dead. I believe in the Holy Spirit, the holy catholic Church, the communion of saints, the forgiveness of sins, the resurrection of the body, and life everlasting. Amen.'
  },
  ourFather: {
    title: 'Our Father',
    text: 'Our Father, who art in heaven, hallowed be thy name; thy kingdom come, thy will be done on earth as it is in heaven. Give us this day our daily bread, and forgive us our trespasses, as we forgive those who trespass against us; and lead us not into temptation, but deliver us from evil. Amen.'
  },
  hailMary: {
    title: 'Hail Mary',
    text: 'Hail Mary, full of grace, the Lord is with thee. Blessed art thou among women, and blessed is the fruit of thy womb, Jesus. Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen.'
  },
  gloryBe: {
    title: 'Glory Be',
    text: 'Glory be to the Father, and to the Son, and to the Holy Spirit, as it was in the beginning, is now, and ever shall be, world without end. Amen.'
  },
  fatima: {
    title: 'Fatima Prayer',
    text: 'O my Jesus, forgive us our sins, save us from the fires of hell, lead all souls to Heaven, especially those in most need of Thy mercy. Amen.'
  },
  hailHolyQueen: {
    title: 'Hail, Holy Queen (Salve Regina)',
    text: 'Hail, holy Queen, Mother of mercy, our life, our sweetness, and our hope. To thee do we cry, poor banished children of Eve; to thee do we send up our sighs, mourning and weeping in this valley of tears. Turn then, most gracious advocate, thine eyes of mercy toward us; and after this our exile, show unto us the blessed fruit of thy womb, Jesus. O clement, O loving, O sweet Virgin Mary. Pray for us, O holy Mother of God, that we may be made worthy of the promises of Christ. Amen.'
  },
  concluding: {
    title: 'Concluding Prayer',
    text: 'O God, whose only-begotten Son, by His life, death, and resurrection, has purchased for us the rewards of eternal life; grant, we beseech Thee, that meditating upon these mysteries of the most holy Rosary of the Blessed Virgin Mary, we may imitate what they contain and obtain what they promise, through the same Christ our Lord. Amen.'
  },
  quietDecade: {
    title: 'Quiet Decade',
    text: 'Hold one person, intention, or word of Scripture gently in silence across these ten beads.'
  }
};

export const MYSTERY_SETS = {
  joyful: {
    id: 'joyful',
    name: 'Joyful Mysteries',
    days: 'Monday & Saturday',
    mysteries: [
      { title: 'The Annunciation', fruit: 'Fruit: Humility', cue: 'Mary hears the angel’s greeting in Nazareth and answers with quiet trust.' },
      { title: 'The Visitation', fruit: 'Fruit: Love of Neighbor', cue: 'Mary hastens into the hill country to bring joy and service to Elizabeth.' },
      { title: 'The Nativity', fruit: 'Fruit: Poverty of Spirit', cue: 'In the stillness of Bethlehem, the Light of the world is born in a manger.' },
      { title: 'The Presentation', fruit: 'Fruit: Obedience', cue: 'Joseph and Mary offer the Child in the temple as Simeon holds the promised peace.' },
      { title: 'The Finding in the Temple', fruit: 'Fruit: Joy in Finding Jesus', cue: 'After three days of anxious searching, Mary and Joseph discover Jesus in His Father’s house.' }
    ]
  },
  sorrowful: {
    id: 'sorrowful',
    name: 'Sorrowful Mysteries',
    days: 'Tuesday & Friday',
    mysteries: [
      { title: 'The Agony in the Garden', fruit: 'Fruit: Contrition & Trust', cue: 'Beneath the olive trees of Gethsemane, Jesus watches in sorrow and surrenders to the Father’s will.' },
      { title: 'The Scourging at the Pillar', fruit: 'Fruit: Purity & Patience', cue: 'Bound in silence, Christ bears suffering for the healing of the world.' },
      { title: 'The Crowning with Thorns', fruit: 'Fruit: Moral Courage', cue: 'Mocked as a king, He reveals a kingdom founded on mercy rather than force.' },
      { title: 'The Carrying of the Cross', fruit: 'Fruit: Perseverance', cue: 'Step by heavy step, Jesus takes up the wood of the cross along the road to Calvary.' },
      { title: 'The Crucifixion', fruit: 'Fruit: Forgiving Love', cue: 'From the cross, He speaks pardon, commends His Mother, and offers His life for all.' }
    ]
  },
  glorious: {
    id: 'glorious',
    name: 'Glorious Mysteries',
    days: 'Wednesday & Sunday',
    mysteries: [
      { title: 'The Resurrection', fruit: 'Fruit: Faith', cue: 'At first light on the third day, the stone is rolled away and death is defeated.' },
      { title: 'The Ascension', fruit: 'Fruit: Hope', cue: 'Christ returns to the Father, promising to remain with us until the close of the age.' },
      { title: 'The Descent of the Holy Spirit', fruit: 'Fruit: Wisdom & Love of God', cue: 'The Spirit fills the upper room like wind and flame, renewing the fearful into bold witnesses.' },
      { title: 'The Assumption of Mary', fruit: 'Fruit: Grace of a Happy Death', cue: 'Mary is gathered body and soul into the peace and light of her Son.' },
      { title: 'The Coronation of Mary', fruit: 'Fruit: Trust in Mary’s Intercession', cue: 'Crowned in heaven, she watches gently as Mother of mercy over all who seek Christ.' }
    ]
  },
  luminous: {
    id: 'luminous',
    name: 'Luminous Mysteries',
    days: 'Thursday',
    mysteries: [
      { title: 'The Baptism in the Jordan', fruit: 'Fruit: Openness to the Spirit', cue: 'The heavens open over the river and the Father proclaims His beloved Son.' },
      { title: 'The Wedding at Cana', fruit: 'Fruit: To Jesus through Mary', cue: 'At Mary’s quiet intercession, water becomes abundant wine at the feast.' },
      { title: 'The Proclamation of the Kingdom', fruit: 'Fruit: Conversion of Heart', cue: 'Jesus walks the shores of Galilee calling all to mercy, peace, and a renewed heart.' },
      { title: 'The Transfiguration', fruit: 'Fruit: Desire for Holiness', cue: 'On Mount Tabor His face shines like the sun, strengthening the disciples for the journey ahead.' },
      { title: 'The Institution of the Eucharist', fruit: 'Fruit: Adoration', cue: 'At the Last Supper, Christ gives Himself as bread and cup—our abiding food along the way.' }
    ]
  }
};

// Sunday=0, Monday=1, Tuesday=2, Wednesday=3, Thursday=4, Friday=5, Saturday=6
export const WEEKDAY_MYSTERY = [
  'glorious',  // Sun
  'joyful',    // Mon
  'sorrowful', // Tue
  'glorious',  // Wed
  'luminous',  // Thu
  'sorrowful', // Fri
  'joyful'     // Sat
];

export function getTodaysMysteryKey(dateObj = new Date()) {
  return WEEKDAY_MYSTERY[dateObj.getDay()] || 'joyful';
}
