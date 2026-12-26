/* Clàrsach Tunings, Traditional Airs, Paces & Hearth Presets */
export const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
export const midiToFreq = (m) => 440.0 * Math.pow(2, (m - 69) / 12);
export const midiToName = (m) => NOTE_NAMES[m % 12] + (Math.floor(m / 12) - 1);
export const midiClass = (m) => NOTE_NAMES[m % 12];

export const REPERTOIRE = {
 dorian: {
 kind: 'gen',
 label: 'Evening Air',
 tuning: 'D Dorian',
 strings: [50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69], // D3..A4
 progA: [
 { root: 38, tones: [50, 53, 57, 62, 65, 69] }, // Dm
 { root: 36, tones: [48, 52, 55, 60, 64, 67] }, // C
 { root: 43, tones: [55, 59, 62, 67] }, // G
 { root: 38, tones: [50, 53, 57, 62, 65, 69] } // Dm
 ],
 progB: [
 { root: 41, tones: [53, 57, 60, 65, 69] }, // F
 { root: 36, tones: [48, 52, 55, 60, 64, 67] }, // C
 { root: 38, tones: [50, 53, 57, 62, 65] }, // Dm
 { root: 45, tones: [52, 57, 60, 64, 69] } // Am
 ]
 },
 mixolydian: {
 kind: 'gen',
 label: 'Iona Lullaby',
 tuning: 'G Mixolydian',
 strings: [43, 45, 47, 48, 50, 52, 53, 55, 57, 59, 60, 62], // G2..D4 (+octave mapped in melody)
 progA: [
 { root: 43, tones: [55, 59, 62, 67] }, // G
 { root: 41, tones: [53, 57, 60, 65] }, // F
 { root: 48, tones: [48, 52, 55, 60, 64] }, // C
 { root: 43, tones: [55, 59, 62, 67] } // G
 ],
 progB: [
 { root: 38, tones: [50, 53, 57, 62] }, // Dm
 { root: 48, tones: [52, 55, 60, 64] }, // C
 { root: 41, tones: [53, 57, 60, 65] }, // F
 { root: 43, tones: [55, 59, 62, 67] } // G
 ]
 },
 aeolian: {
 kind: 'gen',
 label: 'Still Strings',
 tuning: 'A Aeolian',
 strings: [45, 47, 48, 50, 52, 53, 55, 57, 59, 60, 62, 64], // A2..E4
 progA: [
 { root: 45, tones: [57, 60, 64, 69] }, // Am
 { root: 41, tones: [53, 57, 60, 65] }, // F
 { root: 48, tones: [55, 60, 64, 67] }, // C
 { root: 43, tones: [55, 59, 62, 67] } // G
 ],
 progB: [
 { root: 38, tones: [50, 53, 57, 62] }, // Dm
 { root: 45, tones: [57, 60, 64, 69] }, // Am
 { root: 40, tones: [52, 55, 59, 64] }, // Em
 { root: 45, tones: [57, 60, 64, 69] } // Am
 ]
 },
 pentatonic: {
 kind: 'gen',
 label: 'Highland Mist',
 tuning: 'D Pentatonic',
 strings: [50, 52, 54, 57, 59, 62, 64, 66, 69, 71, 74, 76], // D3..E5
 progA: [
 { root: 38, tones: [50, 57, 62, 66, 69] }, // D open
 { root: 45, tones: [52, 57, 64, 69] }, // A5
 { root: 47, tones: [54, 59, 62, 66, 71] }, // Bm
 { root: 43, tones: [50, 55, 59, 62, 67] } // G6
 ],
 progB: [
 { root: 47, tones: [54, 59, 62, 66] }, // Bm
 { root: 45, tones: [52, 57, 64, 69] }, // A
 { root: 43, tones: [50, 55, 59, 62] }, // G
 { root: 38, tones: [50, 57, 62, 66, 69] } // D
 ]
 },
 sibheag: {
 kind: 'air',
 label: 'Sí Bheag, Sí Mhór',
 tuning: 'D Major · 3/4',
 strings: [50, 52, 54, 55, 57, 59, 61, 62, 64, 66, 67, 69], // D3..A4
 pickup: [[62, 0.5], [64, 0.5]],
 sectionA: [
 { bass: [50, 57, 62], notes: [[66, 1.0], [66, 0.5], [64, 0.5], [62, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 1.0], [62, 0.5], [64, 0.5], [62, 1.0]] },
 { bass: [43, 50, 55], notes: [[59, 2.0], [57, 1.0]] },
 { bass: [50, 57, 62], notes: [[54, 2.0], [57, 1.0]] },
 { bass: [43, 50, 55], notes: [[59, 1.0], [59, 0.5], [61, 0.5], [62, 1.0]] },
 { bass: [45, 52, 57], notes: [[64, 1.0], [62, 0.5], [64, 0.5], [66, 1.0]] },
 { bass: [43, 50, 55], notes: [[59, 2.0], [61, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 2.0], [62, 0.5], [64, 0.5]] },
 { bass: [50, 57, 62], notes: [[66, 1.0], [66, 0.5], [64, 0.5], [62, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 1.0], [62, 0.5], [64, 0.5], [62, 1.0]] },
 { bass: [47, 54, 59], notes: [[59, 2.0], [57, 1.0]] },
 { bass: [50, 57, 62], notes: [[54, 2.0], [57, 1.0]] },
 { bass: [43, 50, 55], notes: [[59, 1.0], [62, 0.5], [64, 0.5], [66, 1.0]] },
 { bass: [45, 52, 57], notes: [[64, 1.0], [62, 1.0], [61, 1.0]] },
 { bass: [45, 52, 57], notes: [[61, 1.0], [59, 0.5], [61, 0.5], [62, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 3.0]] }
 ],
 sectionB: [
 { bass: [50, 57, 62], notes: [[66, 1.0], [66, 0.5], [64, 0.5], [62, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 1.0], [66, 1.0], [69, 1.0]] },
 { bass: [47, 54, 59], notes: [[71, 1.0], [69, 1.0], [66, 1.0]] },
 { bass: [45, 52, 57], notes: [[64, 2.0], [62, 0.5], [64, 0.5]] },
 { bass: [50, 57, 62], notes: [[66, 1.0], [66, 1.0], [69, 1.0]] },
 { bass: [43, 50, 55], notes: [[71, 1.0], [69, 1.0], [66, 1.0]] },
 { bass: [45, 52, 57], notes: [[64, 1.0], [62, 1.0], [59, 1.0]] },
 { bass: [45, 52, 57], notes: [[57, 2.0], [62, 0.5], [64, 0.5]] },
 { bass: [50, 57, 62], notes: [[66, 1.0], [66, 0.5], [64, 0.5], [62, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 1.0], [66, 1.0], [69, 1.0]] },
 { bass: [43, 50, 55], notes: [[67, 1.0], [66, 1.0], [64, 1.0]] },
 { bass: [50, 57, 62], notes: [[66, 1.5], [64, 0.5], [62, 1.0]] },
 { bass: [43, 50, 55], notes: [[59, 1.0], [62, 1.0], [66, 1.0]] },
 { bass: [45, 52, 57], notes: [[64, 1.0], [62, 1.0], [61, 1.0]] },
 { bass: [45, 52, 57], notes: [[59, 1.0], [61, 1.0], [64, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 3.0]] }
 ]
 },
 planxty: {
 kind: 'air',
 label: 'Oh, Banquet Not',
 tuning: 'G Major · 3/4',
 strings: [55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 72, 74], // G3..D5
 pickup: [[62, 1.0]],
 sectionA: [
 { bass: [43, 50, 55], notes: [[67, 1.0], [66, 1.0], [64, 1.0]] },
 { bass: [43, 50, 55], notes: [[62, 1.0], [59, 1.0], [55, 1.0]] },
 { bass: [48, 55, 60], notes: [[60, 1.0], [59, 1.0], [57, 1.0]] },
 { bass: [43, 50, 55], notes: [[59, 1.5], [57, 0.5], [55, 1.0]] },
 { bass: [48, 55, 60], notes: [[60, 1.0], [62, 1.0], [64, 1.0]] },
 { bass: [43, 50, 55], notes: [[67, 1.0], [66, 1.0], [67, 1.0]] },
 { bass: [50, 57, 62], notes: [[69, 1.5], [67, 0.5], [66, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 3.0]] },
 { bass: [43, 50, 55], notes: [[67, 1.0], [66, 1.0], [64, 1.0]] },
 { bass: [43, 50, 55], notes: [[62, 1.0], [59, 1.0], [55, 1.0]] },
 { bass: [48, 55, 60], notes: [[60, 1.0], [62, 1.0], [64, 1.0]] },
 { bass: [43, 50, 55], notes: [[62, 2.0], [59, 1.0]] },
 { bass: [48, 55, 60], notes: [[60, 1.0], [59, 1.0], [57, 1.0]] },
 { bass: [50, 57, 62], notes: [[59, 1.0], [57, 1.0], [54, 1.0]] },
 { bass: [50, 57, 60], notes: [[57, 1.5], [59, 0.5], [57, 1.0]] },
 { bass: [43, 50, 55], notes: [[55, 3.0]] }
 ],
 sectionB: [
 { bass: [43, 50, 55], notes: [[62, 1.0], [64, 1.0], [66, 1.0]] },
 { bass: [43, 50, 55], notes: [[67, 1.5], [69, 0.5], [71, 1.0]] },
 { bass: [48, 55, 60], notes: [[72, 1.0], [71, 1.0], [69, 1.0]] },
 { bass: [43, 50, 55], notes: [[67, 2.0], [62, 1.0]] },
 { bass: [48, 55, 60], notes: [[64, 1.0], [67, 1.0], [69, 1.0]] },
 { bass: [43, 50, 55], notes: [[71, 1.0], [69, 1.0], [67, 1.0]] },
 { bass: [50, 57, 62], notes: [[66, 1.5], [64, 0.5], [62, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 2.0], [64, 0.5], [66, 0.5]] },
 { bass: [43, 50, 55], notes: [[67, 1.0], [69, 1.0], [71, 1.0]] },
 { bass: [48, 55, 60], notes: [[72, 1.0], [71, 1.0], [69, 1.0]] },
 { bass: [43, 50, 55], notes: [[67, 1.0], [66, 1.0], [64, 1.0]] },
 { bass: [43, 47, 55], notes: [[62, 1.0], [59, 1.0], [55, 1.0]] },
 { bass: [48, 55, 60], notes: [[60, 1.0], [62, 1.0], [64, 1.0]] },
 { bass: [50, 57, 62], notes: [[66, 1.0], [64, 1.0], [62, 1.0]] },
 { bass: [50, 57, 60], notes: [[60, 1.0], [59, 1.0], [57, 1.0]] },
 { bass: [43, 50, 55], notes: [[55, 3.0]] }
 ]
 },
 carolan: {
 kind: 'air',
 label: 'Carolan’s Concerto',
 tuning: 'D Major · 3/4',
 strings: [50, 52, 54, 55, 57, 59, 61, 62, 64, 66, 67, 69],
 pickup: [[62, 1.0]],
 sectionA: [
 { bass: [50, 57, 62], notes: [[62, 1.0], [66, 1.0], [69, 1.0]] },
 { bass: [45, 52, 57], notes: [[71, 1.5], [69, 0.5], [66, 1.0]] },
 { bass: [43, 50, 55], notes: [[67, 1.0], [64, 1.0], [62, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 3.0]] }
 ],
 sectionB: [
 { bass: [50, 57, 62], notes: [[69, 1.0], [71, 1.0], [74, 1.0]] },
 { bass: [47, 54, 59], notes: [[71, 1.5], [69, 0.5], [67, 1.0]] },
 { bass: [45, 52, 57], notes: [[66, 1.0], [64, 1.0], [62, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 3.0]] }
 ]
 },
 ashgrove: {
 kind: 'air',
 label: 'Ash Grove Air',
 tuning: 'G Major · 3/4',
 strings: [55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 72, 74],
 pickup: [[55, 1.0]],
 sectionA: [
 { bass: [43, 50, 55], notes: [[59, 1.0], [62, 1.0], [67, 1.0]] },
 { bass: [45, 52, 57], notes: [[66, 1.5], [64, 0.5], [62, 1.0]] },
 { bass: [43, 50, 55], notes: [[60, 1.0], [59, 1.0], [57, 1.0]] },
 { bass: [50, 57, 62], notes: [[55, 3.0]] }
 ],
 sectionB: [
 { bass: [48, 55, 60], notes: [[64, 1.0], [67, 1.0], [72, 1.0]] },
 { bass: [43, 50, 55], notes: [[71, 1.5], [69, 0.5], [67, 1.0]] },
 { bass: [45, 52, 57], notes: [[64, 1.0], [62, 1.0], [59, 1.0]] },
 { bass: [43, 50, 55], notes: [[55, 3.0]] }
 ]
 },
 fannypower: {
 kind: 'air',
 label: 'Fainní Ní Poer',
 tuning: 'G Major · 3/4',
 strings: [55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 72, 74],
 pickup: [[55, 0.5], [59, 0.5]],
 sectionA: [
 { bass: [43, 50, 55], notes: [[62, 1.0], [67, 1.0], [71, 1.0]] },
 { bass: [45, 52, 57], notes: [[69, 1.5], [67, 0.5], [64, 1.0]] },
 { bass: [43, 50, 55], notes: [[62, 1.0], [59, 1.0], [55, 1.0]] },
 { bass: [50, 57, 62], notes: [[57, 2.0], [59, 0.5], [62, 0.5]] }
 ],
 sectionB: [
 { bass: [48, 55, 60], notes: [[67, 1.0], [72, 1.0], [74, 1.0]] },
 { bass: [43, 50, 55], notes: [[71, 1.5], [69, 0.5], [67, 1.0]] },
 { bass: [45, 52, 57], notes: [[66, 1.0], [64, 1.0], [62, 1.0]] },
 { bass: [43, 50, 55], notes: [[55, 3.0]] }
 ]
 },
 eleanor: {
 kind: 'air',
 label: 'Neillí Pluincéad',
 tuning: 'G Major · 3/4',
 strings: [55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 72, 74],
 pickup: [[67, 1.0]],
 sectionA: [
 { bass: [43, 50, 55], notes: [[71, 1.5], [69, 0.5], [67, 1.0]] },
 { bass: [48, 55, 60], notes: [[64, 1.0], [67, 1.0], [72, 1.0]] },
 { bass: [50, 57, 62], notes: [[69, 1.5], [67, 0.5], [66, 1.0]] },
 { bass: [43, 50, 55], notes: [[62, 2.0], [67, 1.0]] }
 ],
 sectionB: [
 { bass: [48, 55, 60], notes: [[72, 1.0], [74, 1.0], [72, 1.0]] },
 { bass: [43, 50, 55], notes: [[71, 1.0], [67, 1.0], [62, 1.0]] },
 { bass: [45, 52, 57], notes: [[64, 1.0], [66, 1.0], [69, 1.0]] },
 { bass: [43, 50, 55], notes: [[67, 3.0]] }
 ]
 },
 southwind: {
 kind: 'air',
 label: 'The South Wind',
 tuning: 'G Major · 3/4',
 strings: [55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 72, 74],
 pickup: [[62, 1.0]],
 sectionA: [
 { bass: [43, 50, 55], notes: [[67, 1.5], [69, 0.5], [71, 1.0]] },
 { bass: [48, 55, 60], notes: [[72, 1.5], [71, 0.5], [69, 1.0]] },
 { bass: [43, 50, 55], notes: [[67, 2.0], [64, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 2.0], [62, 1.0]] }
 ],
 sectionB: [
 { bass: [48, 55, 60], notes: [[64, 1.0], [67, 1.0], [72, 1.0]] },
 { bass: [43, 50, 55], notes: [[71, 1.0], [67, 1.0], [64, 1.0]] },
 { bass: [45, 52, 57], notes: [[62, 1.5], [59, 0.5], [62, 1.0]] },
 { bass: [43, 50, 55], notes: [[55, 3.0]] }
 ]
 },
 scarborough: {
 kind: 'air',
 label: 'Scarborough Fair',
 tuning: 'D Dorian · 3/4',
 strings: [50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69],
 pickup: [[57, 1.0]],
 sectionA: [
 { bass: [38, 45, 50], notes: [[57, 2.0], [57, 1.0]] },
 { bass: [36, 43, 48], notes: [[64, 1.0], [62, 1.0], [60, 1.0]] },
 { bass: [38, 45, 50], notes: [[57, 2.0], [53, 1.0]] },
 { bass: [41, 48, 53], notes: [[55, 1.5], [53, 0.5], [52, 1.0]] }
 ],
 sectionB: [
 { bass: [41, 48, 53], notes: [[65, 2.0], [65, 1.0]] },
 { bass: [36, 43, 48], notes: [[64, 1.0], [62, 1.0], [60, 1.0]] },
 { bass: [38, 45, 50], notes: [[57, 1.5], [55, 0.5], [53, 1.0]] },
 { bass: [38, 45, 50], notes: [[50, 3.0]] }
 ]
 },
 foggydew: {
 kind: 'air',
 label: 'The Foggy Dew',
 tuning: 'D Dorian · 3/4',
 strings: [50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69],
 pickup: [[50, 1.0]],
 sectionA: [
 { bass: [38, 45, 50], notes: [[57, 1.5], [59, 0.5], [60, 1.0]] },
 { bass: [41, 48, 53], notes: [[62, 1.5], [60, 0.5], [57, 1.0]] },
 { bass: [36, 43, 48], notes: [[55, 1.5], [53, 0.5], [55, 1.0]] },
 { bass: [38, 45, 50], notes: [[57, 2.0], [50, 1.0]] }
 ],
 sectionB: [
 { bass: [41, 48, 53], notes: [[60, 1.5], [62, 0.5], [65, 1.0]] },
 { bass: [36, 43, 48], notes: [[64, 1.5], [62, 0.5], [60, 1.0]] },
 { bass: [38, 45, 50], notes: [[57, 1.5], [55, 0.5], [53, 1.0]] },
 { bass: [38, 45, 50], notes: [[50, 3.0]] }
 ]
 },
 hewlett: {
 kind: 'air',
 label: 'Hewlett',
 tuning: 'D Major · 3/4',
 strings: [50, 52, 54, 55, 57, 59, 61, 62, 64, 66, 67, 69],
 pickup: [[62, 1.0]],
 sectionA: [
 { bass: [50, 57, 62], notes: [[66, 1.0], [69, 1.0], [66, 1.0]] },
 { bass: [45, 52, 57], notes: [[64, 1.0], [62, 1.0], [64, 1.0]] },
 { bass: [43, 50, 55], notes: [[67, 1.5], [66, 0.5], [64, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 2.0], [62, 1.0]] }
 ],
 sectionB: [
 { bass: [50, 57, 62], notes: [[69, 1.0], [74, 1.0], [71, 1.0]] },
 { bass: [47, 54, 59], notes: [[69, 1.0], [66, 1.0], [64, 1.0]] },
 { bass: [45, 52, 57], notes: [[62, 1.0], [64, 1.0], [66, 1.0]] },
 { bass: [50, 57, 62], notes: [[62, 3.0]] }
 ]
 }
 };

export const PACE_BPM = { still: 62, flowing: 84, lively: 112 };
 export const HEARTH_PRESETS = {
 reading: { fireOn: true, fireVol: 34, harpOn: true, harpVol: 48, windOn: false, windVol: 18, harpMode: 'dorian', harpPace: 'flowing' },
 ocarolan: { fireOn: true, fireVol: 58, harpOn: true, harpVol: 62, windOn: true, windVol: 20, harpMode: 'sibheag', harpPace: 'still' },
 nightwatch: { fireOn: true, fireVol: 26, harpOn: true, harpVol: 40, windOn: true, windVol: 36, harpMode: 'aeolian', harpPace: 'still' },
 winter: { fireOn: true, fireVol: 86, harpOn: true, harpVol: 58, windOn: true, windVol: 54, harpMode: 'pentatonic', harpPace: 'lively' }
 };

 // Visual string vibration state (12 strings on both canvas harp and interactive bed)
