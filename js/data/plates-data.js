/* 36 Scriptorium Insular Plate Definitions & 7 Mineral Pigments */
export const EMPTY = '#efe1c1';
export const PIGMENTS = [
 { id: 'orpiment', name: 'Orpiment Gold', hex: '#e0a826' },
 { id: 'woad', name: 'Woad Blue', hex: '#22427c' },
 { id: 'malachite', name: 'Malachite Green', hex: '#1e6b4f' },
 { id: 'vermilion', name: 'Vermilion Red', hex: '#c43e22' },
 { id: 'tyrian', name: 'Tyrian Purple', hex: '#6a2e63' },
 { id: 'ochre', name: 'Ochre', hex: '#b57c2c' },
 { id: 'erase', name: 'Parchment / Eraser', hex: EMPTY }
 ];
 export const PHEX = Object.fromEntries(PIGMENTS.map(p => [p.id, p.hex]));

export const PLATES = [
 { id: 'p1', name: '1. Lindisfarne Cross', asset: 'plate_01_lindisfarne_cross.webp', motto: 'IN HOC SIGNO', sub: 'In this sign', tradition: 'Lindisfarne · Northumbria', verse: '“By the sign of the cross, the light endures through every winter watch.”', layout: 'cross' },
 { id: 'p2', name: '2. Chi-Rho (XPI)', asset: 'plate_02_chi_rho.webp', motto: 'XPI AUTEM GENERATIO', sub: 'The birth of Christ', tradition: 'Kells · Leinster', verse: '“A monogram of gold and crimson set amid interlaced vine-scrolls.”', layout: 'chirho' },
 { id: 'p3', name: '3. Trinity Spiral', asset: 'plate_03_trinity_spiral.webp', motto: 'SANCTUS, SANCTUS', sub: 'Holy, Holy, Holy', tradition: 'Iona · Hebrides', verse: '“Threefold measure in unhurried turning, bound in one living knot.”', layout: 'tri' },
 { id: 'p4', name: '4. Carpet Folio', asset: 'plate_04_carpet_folio.webp', motto: 'DEUS IN ADIUTORIUM', sub: 'O God, come to my aid', tradition: 'Durrow · Offaly', verse: '“Woven borders of heraldic calm guarding the threshold of the Word.”', layout: 'carpet' },
 { id: 'p5', name: '5. In Principio', asset: 'plate_05_in_principio.webp', motto: 'IN PRINCIPIO VERBUM', sub: 'In the beginning', tradition: 'Book of Kells · Folio 34r', verse: '“In the beginning was the Word, and its radiance filled the scriptorium.”', layout: 'pillar' },
 { id: 'p6', name: '6. Pax Medallion', asset: 'plate_06_pax_medallion.webp', motto: 'PAX VOBISCUM', sub: 'Peace be with you', tradition: 'Armagh · Ulster', verse: '“Carry this quiet greeting from the cloister into every house.”', layout: 'medallion' },
 { id: 'p7', name: '7. Alpha & Omega', asset: 'plate_07_alpha_omega.webp', motto: 'ALPHA ET OMEGA', sub: 'Beginning and End', tradition: 'Echternach · Insular', verse: '“First and last letter, encircling the compass of the monastic year.”', layout: 'diamond' },
 { id: 'p8', name: '8. Lux Mundi', asset: 'plate_08_lux_mundi.webp', motto: 'EGO SUM LUX MUNDI', sub: 'Light of the world', tradition: 'Lindisfarne · Choir', verse: '“Kindle the lamp before the reading; let clarity outlast the dusk.”', layout: 'cross' },
 { id: 'p9', name: '9. Gratia Plena', asset: 'plate_09_gratia_plena.webp', motto: 'GRATIA PLENA', sub: 'Full of grace', tradition: 'Kells · Marian Leaf', verse: '“An enclosure of emerald and gold, sheltering gentle remembrance.”', layout: 'medallion' },
 { id: 'p10', name: '10. Four Gospels', asset: 'plate_10_four_gospels.webp', motto: 'VERBUM DOMINI', sub: 'Word of the Lord', tradition: 'Macregol · Birr', verse: '“Four quarters answering one another across the ruled calfskin.”', layout: 'carpet' },
 { id: 'p11', name: '11. Cor Mundum', asset: 'plate_11_cor_mundum.webp', motto: 'COR MUNDUM CREA', sub: 'Create a clean heart', tradition: 'Bobbio · Scriptorium', verse: '“Settle the inkwell, steady the breath, and renew a quiet spirit.”', layout: 'diamond' },
 { id: 'p12', name: '12. Chalice of Prayer', asset: 'plate_12_chalice_of_prayer.webp', motto: 'ORATE PRO INVICEM', sub: 'Pray for one another', tradition: 'Derrynavlan · Sanctuary', verse: '“Lift one another’s names in the hush before the final bell.”', layout: 'chalice' },
 // Chapter II — Ornate Illuminated Folios (Unlocked at 12/12)
 { id: 'p13', name: '13. Book of Kells Cross', ch: 2, asset: 'plate_13_book_of_kells_cross.webp', motto: 'GLORIA IN EXCELSIS', sub: 'Glory in the highest', tradition: 'Kells · Folio 33r', verse: '“Layered gold and emerald knotted in unhurried praise.”', layout: 'cross' },
 { id: 'p14', name: '14. Aureate Monogram', ch: 2, asset: 'plate_14_aureate_monogram.webp', motto: 'IESUS CHRISTUS', sub: 'Sacred monogram', tradition: 'Lindisfarne · Folio 29r', verse: '“Flourished curls of vermilion encircling the holy name.”', layout: 'chirho' },
 { id: 'p15', name: '15. Eternal Knot', ch: 2, asset: 'plate_15_eternal_knot.webp', motto: 'UNUM IN DOMINO', sub: 'One in the Lord', tradition: 'Iona · High Scriptorium', verse: '“Without beginning or end, woven in quiet fidelity.”', layout: 'tri' },
 { id: 'p16', name: '16. Abbey Carpet Page', ch: 2, asset: 'plate_16_abbey_carpet_page.webp', motto: 'MANE NOBISCUM', sub: 'Abide with us', tradition: 'Durrow · Choir Book', verse: '“Four gilded panels framing the quiet hearth of prayer.”', layout: 'carpet' },
 { id: 'p17', name: '17. Pillar of Dawn', ch: 2, asset: 'plate_17_pillar_of_dawn.webp', motto: 'ORIENS EX ALTO', sub: 'Dawn from on high', tradition: 'Armagh · Psalter', verse: '“Rising columns of ochre and gold greet the first hour.”', layout: 'pillar' },
 { id: 'p18', name: '18. Seal of Stillness', ch: 2, asset: 'plate_18_seal_of_stillness.webp', motto: 'QUIETE ET SPE', sub: 'In quietness and trust', tradition: 'Sceilg Mhichíl', verse: '“Ringed in sea-blue woad above the sounding Atlantic.”', layout: 'medallion' },
 { id: 'p19', name: '19. Star of the Sea', ch: 2, asset: 'plate_19_star_of_the_sea.webp', motto: 'STELLA MARIS', sub: 'Star of the sea', tradition: 'Clonmacnoise · West', verse: '“A golden diamond set steady against the evening tide.”', layout: 'diamond' },
 { id: 'p20', name: '20. Cup of Blessing', ch: 2, asset: 'plate_20_cup_of_blessing.webp', motto: 'CALIX BENEDICTIONIS', sub: 'Cup of blessing', tradition: 'Ardagh · Sanctuary', verse: '“Filigree of bronze and red enamel lifted in thanks.”', layout: 'chalice' },
 { id: 'p21', name: '21. Cross of Muiredach', ch: 2, asset: 'plate_21_cross_of_muiredach.webp', motto: 'VIA, VERITAS, VITA', sub: 'Way, truth, and life', tradition: 'Monasterboice', verse: '“Four arms ringed in quiet stone and morning gold.”', layout: 'cross' },
 { id: 'p22', name: '22. Vesper Laurel', ch: 2, asset: 'plate_22_vesper_laurel.webp', motto: 'VESPERE ET MANE', sub: 'Evening and morning', tradition: 'Glendalough · Valley', verse: '“Green malachite leaves enclosing the lamp of dusk.”', layout: 'medallion' },
 { id: 'p23', name: '23. Four Rivers Folio', ch: 2, asset: 'plate_23_four_rivers_folio.webp', motto: 'FONS VITAE', sub: 'Fountain of life', tradition: 'Echternach · Scriptorium', verse: '“Four quarters watered from one quiet central well.”', layout: 'carpet' },
 { id: 'p24', name: '24. Crown of Folios', ch: 2, asset: 'plate_24_crown_of_folios.webp', motto: 'LAUS DEO SEMPER', sub: 'Praise to God always', tradition: 'Abbey of Light · Vol. II', verse: '“The final gilded leaf of the second scriptorium chapter.”', layout: 'diamond' },
 // Chapter III — Grand Royal Masterworks (Unlocked at 24/24)
 { id: 'p25', name: '25. Royal Cross Carpet', ch: 3, asset: 'plate_25_royal_cross_carpet.webp', motto: 'LUX IN TENEBRIS', sub: 'Light in the darkness', tradition: 'Imperial Scriptorium', verse: '“Double-framed in burnished gold and deep tyrian purple.”', layout: 'cross' },
 { id: 'p26', name: '26. Grand Chi-Rho', ch: 3, asset: 'plate_26_grand_chi_rho.webp', motto: 'CHRISTUS VINCIT', sub: 'Christ prevails', tradition: 'Kells · Great Page', verse: '“Radiant gold-leaf flourishes crowned with crimson bosses.”', layout: 'chirho' },
 { id: 'p27', name: '27. Triquetra Crown', ch: 3, asset: 'plate_27_triquetra_crown.webp', motto: 'TRINITAS SANCTA', sub: 'Holy Trinity', tradition: 'Iona · Treasury', verse: '“Three luminous halos interlaced within a royal seal.”', layout: 'tri' },
 { id: 'p28', name: '28. Cathedral Tapestry', ch: 3, asset: 'plate_28_cathedral_tapestry.webp', motto: 'DOMUS ORATIONIS', sub: 'House of prayer', tradition: 'Durrow · Master Folio', verse: '“Ornate diamond filigree spanning the full vellum leaf.”', layout: 'carpet' },
 { id: 'p29', name: '29. Column of Wisdom', ch: 3, asset: 'plate_29_column_of_wisdom.webp', motto: 'SAPIENTIA DEI', sub: 'Wisdom of God', tradition: 'Armagh · Treasury', verse: '“A monumental gold-leaf pillar bordered in dotted red.”', layout: 'pillar' },
 { id: 'p30', name: '30. Rose Medallion', ch: 3, asset: 'plate_30_rose_medallion.webp', motto: 'ROSA MYSTICA', sub: 'Mystic rose', tradition: 'Chartres · Cloister', verse: '“Concentric rings of jewel pigment glowing like glass.”', layout: 'medallion' },
 { id: 'p31', name: '31. Compass of Heaven', ch: 3, asset: 'plate_31_compass_of_heaven.webp', motto: 'CAELUM ET TERRA', sub: 'Heaven and earth', tradition: 'Lindisfarne · Royal', verse: '“Four cardinal stars anchored in luminous gold leaf.”', layout: 'diamond' },
 { id: 'p32', name: '32. Golden Chalice', ch: 3, asset: 'plate_32_golden_chalice.webp', motto: 'PANIS VITAE', sub: 'Bread of life', tradition: 'Derrynavlan · Royal', verse: '“Elevated in silence within a double-ruled border.”', layout: 'chalice' },
 { id: 'p33', name: '33. High Altar Cross', ch: 3, asset: 'plate_33_high_altar_cross.webp', motto: 'CRUX AVE', sub: 'Hail, O Cross', tradition: 'Abbey High Altar', verse: '“Corner roundels and triple borders framing the cross.”', layout: 'cross' },
 { id: 'p34', name: '34. Midnight Vigil Leaf', ch: 3, asset: 'plate_34_midnight_vigil_leaf.webp', motto: 'VIGILATE ET ORATE', sub: 'Watch and pray', tradition: 'Sceilg · Night Choir', verse: '“Deep woad and shining gold kept through the long watch.”', layout: 'medallion' },
 { id: 'p35', name: '35. Cloister Treasury', ch: 3, asset: 'plate_35_cloister_treasury.webp', motto: 'PAX ET BONUM', sub: 'Peace and all good', tradition: 'Clonmacnoise · Royal', verse: '“Richly ruled quarters finished with waxen seal and gold.”', layout: 'carpet' },
 { id: 'p36', name: '36. Final Illumination', ch: 3, asset: 'plate_36_final_illumination.webp', motto: 'SOLI DEO GLORIA', sub: 'Glory to God alone', tradition: 'Abbey of Light · Vol. III', verse: '“The crowning illumination of the third and final volume.”', layout: 'diamond' }
 ];
