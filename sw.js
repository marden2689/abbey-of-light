// Split Service Worker Caches:
// - CODE_CACHE: versioned per code deploy (Network-First with cache fallback)
// - MEDIA_CACHE: versioned independently for art changes (Cache-First, batched fault-tolerant precache)
const CODE_CACHE = 'abbey-of-light-code-v51';
const MEDIA_CACHE = 'abbey-of-light-media-v6';
const MEDIA_BATCH_SIZE = 10;

const CODE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './assets/illuminated/icons/abbey-icons.svg',
  './assets/data/scripture/books.json',
  './assets/data/scripture/psalms.json',
  './assets/data/scripture/matthew.json',
  './assets/data/scripture/mark.json',
  './assets/data/scripture/luke.json',
  './assets/data/scripture/john.json',
  './assets/data/scripture/acts.json',
  './assets/data/library/apostles_of_ireland.json',
  './assets/data/library/saints_british_isles.json',
  './assets/data/library/liturgical_and_gaelic_year.json',
  './assets/data/library/glossaries.json',
  './assets/data/library/legends_of_the_isles.json',
  './assets/data/library/sayings_of_the_elders.json',
  './assets/data/library/lectionary_index.json',
  './assets/data/library/lectio_divina_daily.json',
  './css/tokens.css',
  './css/layout.css',
  './css/sanctuary.css',
  './css/illuminated.css',
  './js/main.js',
  './js/core/nav.js',
  './js/core/state.js',
  './js/core/audio.js',
  './js/core/unlocks.js',
  './js/core/computus-math.js',
  './js/core/visual-mode.js',
  './js/core/textures.js',
  './js/core/stained-glass.js',
  './js/core/dropcap.js',
  './js/core/coastal-scenes.js',
  './js/data/windows-data.js',
  './js/data/plates-data.js',
  './js/data/airs-data.js',
  './js/data/library-data.js',
  './js/data/rosary-data.js',
  './js/tabs/labyrinth.js',
  './js/tabs/chapel.js',
  './js/tabs/windows.js',
  './js/tabs/scriptorium.js',
  './js/tabs/stations.js',
  './js/tabs/cloister.js',
  './js/tabs/belfry.js',
  './js/tabs/hearth.js',
  './js/tabs/games-table.js',
  './js/tabs/computus.js',
  './js/tabs/cell.js',
  './js/tabs/library.js',
  './js/tabs/library-collections.js',
  './js/tabs/scripture.js',
  './js/tabs/lectio-divina.js',
  './js/tabs/rosary.js'
];

const MEDIA_ASSETS = [
  './assets/illuminated/apiary/apiary_base.webp',
  './assets/illuminated/belfry/belfry_bell_aged_bronze.webp',
  './assets/illuminated/belfry/belfry_bell_cathedral_bourdon.webp',
  './assets/illuminated/belfry/belfry_bell_cloister_sanctus.webp',
  './assets/illuminated/belfry/belfry_bell_iona_sea.webp',
  './assets/illuminated/belfry/belfry_bell_scriptorium_bowl.webp',
  './assets/illuminated/belfry/belfry_bell_stained_glass_carillon.webp',
  './assets/illuminated/cell/cell_base.webp',
  './assets/illuminated/cell/cell_candle_lit.webp',
  './assets/illuminated/cell/cell_candle_snuffed.webp',
  './assets/illuminated/cell/cell_left_carved_cross.webp',
  './assets/illuminated/cell/cell_left_floating_shelf.webp',
  './assets/illuminated/cell/cell_left_hanging_rosary.webp',
  './assets/illuminated/cell/cell_left_illuminated_leaf.webp',
  './assets/illuminated/cell/cell_right_dried_herbs.webp',
  './assets/illuminated/cell/cell_right_hourglass.webp',
  './assets/illuminated/cell/cell_right_lunar_chart.webp',
  './assets/illuminated/cell/cell_window_linen_curtains.webp',
  './assets/illuminated/cell/cell_window_stone_sill_ivy.webp',
  './assets/illuminated/chapel/chapel-bg-empty.webp',
  './assets/illuminated/chapel/chapel-bg-lancets.webp',
  './assets/illuminated/chapel/chapel-candle-dish.webp',
  './assets/illuminated/chapel/chapel-candle-flame.webp',
  './assets/illuminated/chapel/chapel-candle-unlit.webp',
  './assets/illuminated/chapel/chapel-candle-wax-25.webp',
  './assets/illuminated/chapel/chapel-candle-wax-50.webp',
  './assets/illuminated/chapel/chapel-candle-wax-75.webp',
  './assets/illuminated/chapel/chapel-candle-wax-full.webp',
  './assets/illuminated/chapel/chapel-candle-wax-stub.webp',
  './assets/illuminated/chapel/chapel-ribbon-blue.webp',
  './assets/illuminated/chapel/chapel-ribbon-gold.webp',
  './assets/illuminated/chapel/chapel-ribbon-green.webp',
  './assets/illuminated/chapel/chapel-ribbon-purple.webp',
  './assets/illuminated/chapel/chapel-ribbon-red.webp',
  './assets/illuminated/chapel/chapel-sanctuary-lamp.webp',
  './assets/illuminated/cloister/cloister_base.webp',
  './assets/illuminated/cloister/cloister_basin_flowing.webp',
  './assets/illuminated/cloister/cloister_lantern_lit.webp',
  './assets/illuminated/cloister/cloister_lantern_unlit.webp',
  './assets/illuminated/computus/computus_bezel.webp',
  './assets/illuminated/computus/computus_plate.webp',
  './assets/illuminated/computus/computus_sun_handle.webp',
  './assets/illuminated/courtyard/courtyard_base.webp',
  './assets/illuminated/door/door-arch-chapel-reveal.webp',
  './assets/illuminated/door/door-entrance.webp',
  './assets/illuminated/door/door-leaf-left-closed.webp',
  './assets/illuminated/door/door-leaf-left-open.webp',
  './assets/illuminated/door/door-leaf-right-closed.webp',
  './assets/illuminated/door/door-leaf-right-open.webp',
  './assets/illuminated/dropcaps/dropcap_A.webp',
  './assets/illuminated/dropcaps/dropcap_B.webp',
  './assets/illuminated/dropcaps/dropcap_C.webp',
  './assets/illuminated/dropcaps/dropcap_D.webp',
  './assets/illuminated/dropcaps/dropcap_E.webp',
  './assets/illuminated/dropcaps/dropcap_F.webp',
  './assets/illuminated/dropcaps/dropcap_G.webp',
  './assets/illuminated/dropcaps/dropcap_H.webp',
  './assets/illuminated/dropcaps/dropcap_I.webp',
  './assets/illuminated/dropcaps/dropcap_J.webp',
  './assets/illuminated/dropcaps/dropcap_K.webp',
  './assets/illuminated/dropcaps/dropcap_L.webp',
  './assets/illuminated/dropcaps/dropcap_M.webp',
  './assets/illuminated/dropcaps/dropcap_N.webp',
  './assets/illuminated/dropcaps/dropcap_O.webp',
  './assets/illuminated/dropcaps/dropcap_P.webp',
  './assets/illuminated/dropcaps/dropcap_Q.webp',
  './assets/illuminated/dropcaps/dropcap_R.webp',
  './assets/illuminated/dropcaps/dropcap_S.webp',
  './assets/illuminated/dropcaps/dropcap_T.webp',
  './assets/illuminated/dropcaps/dropcap_U.webp',
  './assets/illuminated/dropcaps/dropcap_V.webp',
  './assets/illuminated/dropcaps/dropcap_W.webp',
  './assets/illuminated/dropcaps/dropcap_X.webp',
  './assets/illuminated/dropcaps/dropcap_Y.webp',
  './assets/illuminated/dropcaps/dropcap_Z.webp',
  './assets/illuminated/games/board_oak.webp',
  './assets/illuminated/games/board_slate.webp',
  './assets/illuminated/games/piece_fox.webp',
  './assets/illuminated/games/piece_ivory.webp',
  './assets/illuminated/games/piece_king_hnefatafl.webp',
  './assets/illuminated/games/piece_king_ivory.webp',
  './assets/illuminated/games/piece_king_oak.webp',
  './assets/illuminated/games/piece_oak.webp',
  './assets/illuminated/garden/garden_base.webp',
  './assets/illuminated/garden/plant_columbine.webp',
  './assets/illuminated/garden/plant_forget_me_not.webp',
  './assets/illuminated/garden/plant_hosta.webp',
  './assets/illuminated/garden/plant_iris.webp',
  './assets/illuminated/garden/plant_ladys_mantle.webp',
  './assets/illuminated/garden/plant_lavender.webp',
  './assets/illuminated/garden/plant_lily_of_the_valley.webp',
  './assets/illuminated/garden/plant_madonna_lily.webp',
  './assets/illuminated/garden/plant_marigold.webp',
  './assets/illuminated/garden/plant_mystical_rose.webp',
  './assets/illuminated/garden/plant_rosemary.webp',
  './assets/illuminated/garden/plant_snowdrops.webp',
  './assets/illuminated/garden/plant_stage_budding.webp',
  './assets/illuminated/garden/plant_stage_sprout.webp',
  './assets/illuminated/garden/plant_sweet_violet.webp',
  './assets/illuminated/garden/statue_annunciation.webp',
  './assets/illuminated/garden/statue_assumption.webp',
  './assets/illuminated/garden/statue_coronation.webp',
  './assets/illuminated/garden/statue_madonna_and_child.webp',
  './assets/illuminated/garden/statue_nativity.webp',
  './assets/illuminated/garden/statue_our_lady_of_grace.webp',
  './assets/illuminated/garden/statue_our_lady_of_knock.webp',
  './assets/illuminated/garden/statue_our_lady_of_walsingham.webp',
  './assets/illuminated/garden/statue_pieta.webp',
  './assets/illuminated/garden/statue_seat_of_wisdom.webp',
  './assets/illuminated/garden/statue_stella_maris.webp',
  './assets/illuminated/global/bg-stone-wall.webp',
  './assets/illuminated/hearth/hearth_base.webp',
  './assets/illuminated/hearth/hearth_fire_embers.webp',
  './assets/illuminated/hearth/hearth_fire_roaring.webp',
  './assets/illuminated/hearth/hearth_taper_lit.webp',
  './assets/illuminated/hearth/hearth_taper_unlit.webp',
  './assets/illuminated/labyrinth/labyrinth-chartres-stone.webp',
  './assets/illuminated/labyrinth/labyrinth-cloister-moss.webp',
  './assets/illuminated/labyrinth/labyrinth-liturgical-green.webp',
  './assets/illuminated/labyrinth/labyrinth-liturgical-purple.webp',
  './assets/illuminated/labyrinth/labyrinth-liturgical-red.webp',
  './assets/illuminated/labyrinth/labyrinth-liturgical-white-gold.webp',
  './assets/illuminated/labyrinth/labyrinth-midnight-woad.webp',
  './assets/illuminated/labyrinth/labyrinth-obsidian-ash.webp',
  './assets/illuminated/labyrinth/labyrinth-parchment.webp',
  './assets/illuminated/library/library_bookcase.webp',
  './assets/illuminated/library/spine_crimson.webp',
  './assets/illuminated/library/spine_emerald.webp',
  './assets/illuminated/library/spine_purple.webp',
  './assets/illuminated/library/spine_vellum.webp',
  './assets/illuminated/library/spine_walnut.webp',
  './assets/illuminated/library/spine_woad.webp',
  './assets/illuminated/rosary/rosary_bead_active.webp',
  './assets/illuminated/rosary/rosary_bead_ave.webp',
  './assets/illuminated/rosary/rosary_bead_pater.webp',
  './assets/illuminated/rosary/rosary_cross.webp',
  './assets/illuminated/scriptorium/classic/plate_01_lindisfarne_cross.webp',
  './assets/illuminated/scriptorium/classic/plate_02_chi_rho.webp',
  './assets/illuminated/scriptorium/classic/plate_03_trinity_spiral.webp',
  './assets/illuminated/scriptorium/classic/plate_04_carpet_folio.webp',
  './assets/illuminated/scriptorium/classic/plate_05_in_principio.webp',
  './assets/illuminated/scriptorium/classic/plate_06_pax_medallion.webp',
  './assets/illuminated/scriptorium/classic/plate_07_alpha_omega.webp',
  './assets/illuminated/scriptorium/classic/plate_08_lux_mundi.webp',
  './assets/illuminated/scriptorium/classic/plate_09_gratia_plena.webp',
  './assets/illuminated/scriptorium/classic/plate_10_four_gospels.webp',
  './assets/illuminated/scriptorium/classic/plate_11_cor_mundum.webp',
  './assets/illuminated/scriptorium/classic/plate_12_chalice_of_prayer.webp',
  './assets/illuminated/scriptorium/classic/plate_13_book_of_kells_cross.webp',
  './assets/illuminated/scriptorium/classic/plate_14_aureate_monogram.webp',
  './assets/illuminated/scriptorium/classic/plate_15_eternal_knot.webp',
  './assets/illuminated/scriptorium/classic/plate_16_abbey_carpet_page.webp',
  './assets/illuminated/scriptorium/classic/plate_17_pillar_of_dawn.webp',
  './assets/illuminated/scriptorium/classic/plate_18_seal_of_stillness.webp',
  './assets/illuminated/scriptorium/classic/plate_19_star_of_the_sea.webp',
  './assets/illuminated/scriptorium/classic/plate_20_cup_of_blessing.webp',
  './assets/illuminated/scriptorium/classic/plate_21_cross_of_muiredach.webp',
  './assets/illuminated/scriptorium/classic/plate_22_vesper_laurel.webp',
  './assets/illuminated/scriptorium/classic/plate_23_four_rivers_folio.webp',
  './assets/illuminated/scriptorium/classic/plate_24_crown_of_folios.webp',
  './assets/illuminated/scriptorium/classic/plate_25_royal_cross_carpet.webp',
  './assets/illuminated/scriptorium/classic/plate_26_grand_chi_rho.webp',
  './assets/illuminated/scriptorium/classic/plate_27_triquetra_crown.webp',
  './assets/illuminated/scriptorium/classic/plate_28_cathedral_tapestry.webp',
  './assets/illuminated/scriptorium/classic/plate_29_column_of_wisdom.webp',
  './assets/illuminated/scriptorium/classic/plate_30_rose_medallion.webp',
  './assets/illuminated/scriptorium/classic/plate_31_compass_of_heaven.webp',
  './assets/illuminated/scriptorium/classic/plate_32_golden_chalice.webp',
  './assets/illuminated/scriptorium/classic/plate_33_high_altar_cross.webp',
  './assets/illuminated/scriptorium/classic/plate_34_midnight_vigil_leaf.webp',
  './assets/illuminated/scriptorium/classic/plate_35_cloister_treasury.webp',
  './assets/illuminated/scriptorium/classic/plate_36_final_illumination.webp',
  './assets/illuminated/scriptorium/illuminated/plate_01_lindisfarne_cross.webp',
  './assets/illuminated/scriptorium/illuminated/plate_02_chi_rho.webp',
  './assets/illuminated/scriptorium/illuminated/plate_03_trinity_spiral.webp',
  './assets/illuminated/scriptorium/illuminated/plate_04_carpet_folio.webp',
  './assets/illuminated/scriptorium/illuminated/plate_05_in_principio.webp',
  './assets/illuminated/scriptorium/illuminated/plate_06_pax_medallion.webp',
  './assets/illuminated/scriptorium/illuminated/plate_07_alpha_omega.webp',
  './assets/illuminated/scriptorium/illuminated/plate_08_lux_mundi.webp',
  './assets/illuminated/scriptorium/illuminated/plate_09_gratia_plena.webp',
  './assets/illuminated/scriptorium/illuminated/plate_10_four_gospels.webp',
  './assets/illuminated/scriptorium/illuminated/plate_11_cor_mundum.webp',
  './assets/illuminated/scriptorium/illuminated/plate_12_chalice_of_prayer.webp',
  './assets/illuminated/scriptorium/illuminated/plate_13_book_of_kells_cross.webp',
  './assets/illuminated/scriptorium/illuminated/plate_14_aureate_monogram.webp',
  './assets/illuminated/scriptorium/illuminated/plate_15_eternal_knot.webp',
  './assets/illuminated/scriptorium/illuminated/plate_16_abbey_carpet_page.webp',
  './assets/illuminated/scriptorium/illuminated/plate_17_pillar_of_dawn.webp',
  './assets/illuminated/scriptorium/illuminated/plate_18_seal_of_stillness.webp',
  './assets/illuminated/scriptorium/illuminated/plate_19_star_of_the_sea.webp',
  './assets/illuminated/scriptorium/illuminated/plate_20_cup_of_blessing.webp',
  './assets/illuminated/scriptorium/illuminated/plate_21_cross_of_muiredach.webp',
  './assets/illuminated/scriptorium/illuminated/plate_22_vesper_laurel.webp',
  './assets/illuminated/scriptorium/illuminated/plate_23_four_rivers_folio.webp',
  './assets/illuminated/scriptorium/illuminated/plate_24_crown_of_folios.webp',
  './assets/illuminated/scriptorium/illuminated/plate_25_royal_cross_carpet.webp',
  './assets/illuminated/scriptorium/illuminated/plate_26_grand_chi_rho.webp',
  './assets/illuminated/scriptorium/illuminated/plate_27_triquetra_crown.webp',
  './assets/illuminated/scriptorium/illuminated/plate_28_cathedral_tapestry.webp',
  './assets/illuminated/scriptorium/illuminated/plate_29_column_of_wisdom.webp',
  './assets/illuminated/scriptorium/illuminated/plate_30_rose_medallion.webp',
  './assets/illuminated/scriptorium/illuminated/plate_31_compass_of_heaven.webp',
  './assets/illuminated/scriptorium/illuminated/plate_32_golden_chalice.webp',
  './assets/illuminated/scriptorium/illuminated/plate_33_high_altar_cross.webp',
  './assets/illuminated/scriptorium/illuminated/plate_34_midnight_vigil_leaf.webp',
  './assets/illuminated/scriptorium/illuminated/plate_35_cloister_treasury.webp',
  './assets/illuminated/scriptorium/illuminated/plate_36_final_illumination.webp',
  './assets/illuminated/sky/sky_dawn.webp',
  './assets/illuminated/sky/sky_day.webp',
  './assets/illuminated/sky/sky_dusk.webp',
  './assets/illuminated/sky/sky_moon.webp',
  './assets/illuminated/sky/sky_night.webp',
  './assets/illuminated/sky/sky_sun.webp',
  './assets/illuminated/windows/ch1_01_rose_of_iona.webp',
  './assets/illuminated/windows/ch1_02_celtic_cross.webp',
  './assets/illuminated/windows/ch1_03_trinity_knot.webp',
  './assets/illuminated/windows/ch1_04_star_of_iona.webp',
  './assets/illuminated/windows/ch1_05_abbey_lancet.webp',
  './assets/illuminated/windows/ch1_06_chi_rho_light.webp',
  './assets/illuminated/windows/ch1_07_chalice_rose.webp',
  './assets/illuminated/windows/ch1_08_rose_of_light.webp',
  './assets/illuminated/windows/ch1_09_vespers_star.webp',
  './assets/illuminated/windows/ch1_10_tree_of_life.webp',
  './assets/illuminated/windows/ch1_11_lindisfarne_shield.webp',
  './assets/illuminated/windows/ch1_12_crown_of_dawn.webp',
  './assets/illuminated/windows/ch2_13_wheel_of_durham.webp',
  './assets/illuminated/windows/ch2_14_abbey_nave_rose.webp',
  './assets/illuminated/windows/ch2_15_st_brigids_cross.webp',
  './assets/illuminated/windows/ch2_16_golden_vesica.webp',
  './assets/illuminated/windows/ch2_17_twin_lancets.webp',
  './assets/illuminated/windows/ch2_18_royal_chi_rho.webp',
  './assets/illuminated/windows/ch2_19_chalice_of_light.webp',
  './assets/illuminated/windows/ch2_20_compline_oculus.webp',
  './assets/illuminated/windows/ch2_21_solar_compass.webp',
  './assets/illuminated/windows/ch2_22_cloister_vine.webp',
  './assets/illuminated/windows/ch2_23_high_altar_shield.webp',
  './assets/illuminated/windows/ch2_24_cathedral_crown.webp',
  './assets/illuminated/windows/ch3_25_rose_of_chartres.webp',
  './assets/illuminated/windows/ch3_26_imperial_star.webp',
  './assets/illuminated/windows/ch3_27_jeweled_high_cross.webp',
  './assets/illuminated/windows/ch3_28_triple_glory.webp',
  './assets/illuminated/windows/ch3_29_sanctuary_archway.webp',
  './assets/illuminated/windows/ch3_30_aureate_chi_rho.webp',
  './assets/illuminated/windows/ch3_31_grail_of_iona.webp',
  './assets/illuminated/windows/ch3_32_midnight_galaxy.webp',
  './assets/illuminated/windows/ch3_33_radiant_compass.webp',
  './assets/illuminated/windows/ch3_34_garden_of_paradise.webp',
  './assets/illuminated/windows/ch3_35_banner_of_peace.webp',
  './assets/illuminated/windows/ch3_36_abbey_of_light_rose.webp',
  './assets/illuminated/windows/window-celtic-wheel-cross.webp',
  './assets/illuminated/windows/window-chalice-wheat.webp',
  './assets/illuminated/windows/window-chi-rho-rose.webp',
  './assets/illuminated/windows/window-computus-frame.webp',
  './assets/illuminated/windows/window-computus-moon.webp',
  './assets/illuminated/windows/window-computus-sun.webp',
  './assets/illuminated/windows/window-gothic-rose.webp',
  './assets/illuminated/windows/window-liturgical-green.webp',
  './assets/illuminated/windows/window-liturgical-purple.webp',
  './assets/illuminated/windows/window-liturgical-red.webp',
  './assets/illuminated/windows/window-liturgical-white-gold.webp',
  './assets/illuminated/windows/window-starry-oculus.webp',
  './assets/illuminated/windows/windows_workshop_frame.webp'
];

async function precacheMediaBatched(cacheName, assets) {
  const cache = await caches.open(cacheName);
  const missing = [];
  for (const url of assets) {
    const existing = await cache.match(url);
    if (!existing) missing.push(url);
  }
  for (let i = 0; i < missing.length; i += MEDIA_BATCH_SIZE) {
    const batch = missing.slice(i, i + MEDIA_BATCH_SIZE);
    await Promise.allSettled(
      batch.map(async (url) => {
        try {
          const res = await fetch(url);
          if (res && res.status === 200 && res.type === 'basic') {
            await cache.put(url, res);
          }
        } catch (_) {
          // Fault-tolerant: missing entries retry on the next online activate
        }
      })
    );
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CODE_CACHE)
      .then((cache) => cache.addAll(CODE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k !== CODE_CACHE && k !== MEDIA_CACHE)
          .map((k) => caches.delete(k))
      ))
      .then(() => precacheMediaBatched(MEDIA_CACHE, MEDIA_ASSETS))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isMedia = /\.(?:webp|png|jpg|jpeg|gif|ico|woff2?|ttf|mp3|ogg|wav)$/i.test(url.pathname) &&
    !/\/(?:icon-192|icon-512|apple-touch-icon)\.png$/i.test(url.pathname);

  if (isMedia) {
    // Cache-First (with network fallback) for Illuminated WebP media assets
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res && res.status === 200 && res.type === 'basic') {
          cache.put(req, res.clone());
        }
        return res;
      })
    );
    return;
  }

  // Static JSON datasets under /assets/data/ fall back cleanly to CODE_CACHE even on non-200
  const isStaticData = /\/assets\/data\/.*\.json$/i.test(url.pathname);
  if (isStaticData) {
    event.respondWith(
      caches.open(CODE_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res && res.status === 200 && res.type === 'basic') {
          cache.put(req, res.clone());
        }
        return res;
      })
    );
    return;
  }

  // Network-First for navigation (index.html), JS/CSS modules, manifest.json, and SVG icons
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CODE_CACHE).then((cache) => cache.put(req, clone));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => cached || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))
      )
  );
});
