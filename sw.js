// Split Service Worker Caches:
// - CODE_CACHE: versioned per code deploy (Network-First with cache fallback)
// - MEDIA_CACHE: versioned independently for art changes (Cache-First, batched fault-tolerant precache)
const CODE_CACHE = 'abbey-of-light-code-v94';
const MEDIA_CACHE = 'abbey-of-light-media-v26';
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
  './assets/data/library/marian_garden.json',
  './css/tokens.css',
  './css/layout.css',
  './css/sanctuary.css',
  './css/illuminated.css',
  './css/loom.css',
  './css/grounds.css',
  './css/garden.css',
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
  './js/core/garden-events.js',
  './js/core/taper-economy.js',
  './js/core/psalm-map.js',
  './js/core/version.js',
  './js/core/blind-seal.js',
  './js/core/illuminations-store.js',
  './js/data/windows-data.js',
  './js/data/plates-data.js',
  './js/data/loom-data.js',
  './js/data/grounds-data.js',
  './js/data/airs-data.js',
  './js/data/library-data.js',
  './js/data/rosary-data.js',
  './js/tabs/labyrinth.js',
  './js/tabs/chapel.js',
  './js/tabs/windows.js',
  './js/tabs/scriptorium.js',
  './js/tabs/loom.js',
  './js/tabs/stations.js',
  './js/tabs/cloister.js',
  './js/tabs/belfry.js',
  './js/tabs/hearth.js',
  './js/tabs/games-table.js',
  './js/tabs/computus.js',
  './js/tabs/courtyard.js',
  './js/tabs/apiary.js',
  './js/tabs/garden.js',
  './js/tabs/cell.js',
  './js/tabs/library.js',
  './js/tabs/library-collections.js',
  './js/tabs/scripture.js',
  './js/tabs/bcp.js',
  './js/tabs/illuminations-gallery.js',
  './js/tabs/lectio-divina.js',
  './js/tabs/rosary.js'
];

const MEDIA_ASSETS = [
  './assets/data/library/kjv_books.json',
  './assets/data/library/kjv_psalms.json',
  './assets/data/library/kjv_matthew.json',
  './assets/data/library/kjv_mark.json',
  './assets/data/library/kjv_luke.json',
  './assets/data/library/kjv_john.json',
  './assets/data/library/kjv_acts.json',
  './assets/data/library/bcp_1928.json',
  './assets/data/library/bcp_1979.json',
  './assets/illuminated/apiary/apiary_base.webp',
  './assets/illuminated/apiary/apiary_dipping_vat_open.webp',
  './assets/illuminated/apiary/apiary_taper_dipped.webp',
  './assets/illuminated/apiary/apiary_comb_hex_frame.webp',
  './assets/illuminated/apiary/apiary_scout_bee.webp',
  './assets/illuminated/apiary/apiary_forage_medallions_5.webp',
  './assets/illuminated/apiary/apiary_clay_smoker_front.webp',
  './assets/illuminated/stations/station_01_condemned.webp',
  './assets/illuminated/stations/station_02_takes_cross.webp',
  './assets/illuminated/stations/station_03_first_fall.webp',
  './assets/illuminated/stations/station_04_meets_mother.webp',
  './assets/illuminated/stations/station_05_simon_helps.webp',
  './assets/illuminated/stations/station_06_veronica.webp',
  './assets/illuminated/stations/station_07_second_fall.webp',
  './assets/illuminated/stations/station_08_women_jerusalem.webp',
  './assets/illuminated/stations/station_09_third_fall.webp',
  './assets/illuminated/stations/station_10_stripped.webp',
  './assets/illuminated/stations/station_11_nailed.webp',
  './assets/illuminated/stations/station_12_dies.webp',
  './assets/illuminated/stations/station_13_taken_down.webp',
  './assets/illuminated/stations/station_14_tomb.webp',
  './assets/illuminated/belfry/belfry_base.webp',
  './assets/illuminated/belfry/belfry_bell_aged_bronze.webp',
  './assets/illuminated/belfry/belfry_bell_cathedral_bourdon.webp',
  './assets/illuminated/belfry/belfry_bell_cloister_sanctus.webp',
  './assets/illuminated/belfry/belfry_bell_iona_sea.webp',
  './assets/illuminated/belfry/belfry_bell_scriptorium_bowl.webp',
  './assets/illuminated/belfry/belfry_bell_stained_glass_carillon.webp',
  './assets/illuminated/belfry/belfry_swing_aged_bronze.webp',
  './assets/illuminated/belfry/belfry_swing_cathedral_bourdon.webp',
  './assets/illuminated/belfry/belfry_swing_cloister_sanctus.webp',
  './assets/illuminated/belfry/belfry_swing_iona_sea.webp',
  './assets/illuminated/belfry/belfry_swing_scriptorium_bowl.webp',
  './assets/illuminated/belfry/belfry_swing_stained_glass_carillon.webp',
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
  './assets/illuminated/chapel_oculus/ch1_01_rose_of_iona.webp',
  './assets/illuminated/chapel_oculus/ch1_02_celtic_cross.webp',
  './assets/illuminated/chapel_oculus/ch1_03_trinity_knot.webp',
  './assets/illuminated/chapel_oculus/ch1_04_star_of_iona.webp',
  './assets/illuminated/chapel_oculus/ch1_05_abbey_lancet.webp',
  './assets/illuminated/chapel_oculus/ch1_06_chi_rho_light.webp',
  './assets/illuminated/chapel_oculus/ch1_07_chalice_rose.webp',
  './assets/illuminated/chapel_oculus/ch1_08_rose_of_light.webp',
  './assets/illuminated/chapel_oculus/ch1_09_vespers_star.webp',
  './assets/illuminated/chapel_oculus/ch1_10_tree_of_life.webp',
  './assets/illuminated/chapel_oculus/ch1_11_lindisfarne_shield.webp',
  './assets/illuminated/chapel_oculus/ch1_12_crown_of_dawn.webp',
  './assets/illuminated/chapel_oculus/ch2_13_wheel_of_durham.webp',
  './assets/illuminated/chapel_oculus/ch2_14_abbey_nave_rose.webp',
  './assets/illuminated/chapel_oculus/ch2_15_st_brigids_cross.webp',
  './assets/illuminated/chapel_oculus/ch2_16_golden_vesica.webp',
  './assets/illuminated/chapel_oculus/ch2_17_twin_lancets.webp',
  './assets/illuminated/chapel_oculus/ch2_18_royal_chi_rho.webp',
  './assets/illuminated/chapel_oculus/ch2_19_chalice_of_light.webp',
  './assets/illuminated/chapel_oculus/ch2_20_compline_oculus.webp',
  './assets/illuminated/chapel_oculus/ch2_21_solar_compass.webp',
  './assets/illuminated/chapel_oculus/ch2_22_cloister_vine.webp',
  './assets/illuminated/chapel_oculus/ch2_23_high_altar_shield.webp',
  './assets/illuminated/chapel_oculus/ch2_24_cathedral_crown.webp',
  './assets/illuminated/chapel_oculus/ch3_25_rose_of_chartres.webp',
  './assets/illuminated/chapel_oculus/ch3_26_imperial_star.webp',
  './assets/illuminated/chapel_oculus/ch3_27_jeweled_high_cross.webp',
  './assets/illuminated/chapel_oculus/ch3_28_triple_glory.webp',
  './assets/illuminated/chapel_oculus/ch3_29_sanctuary_archway.webp',
  './assets/illuminated/chapel_oculus/ch3_30_aureate_chi_rho.webp',
  './assets/illuminated/chapel_oculus/ch3_31_grail_of_iona.webp',
  './assets/illuminated/chapel_oculus/ch3_32_midnight_galaxy.webp',
  './assets/illuminated/chapel_oculus/ch3_33_radiant_compass.webp',
  './assets/illuminated/chapel_oculus/ch3_34_garden_of_paradise.webp',
  './assets/illuminated/chapel_oculus/ch3_35_banner_of_peace.webp',
  './assets/illuminated/chapel_oculus/ch3_36_abbey_of_light_rose.webp',
  './assets/illuminated/chapel_oculus/ch4_37_mary_mother_of_god_oculus.webp',
  './assets/illuminated/chapel_oculus/ch4_38_st_joseph_worker_oculus.webp',
  './assets/illuminated/chapel_oculus/ch4_39_st_patrick_oculus.webp',
  './assets/illuminated/chapel_oculus/ch4_40_st_colm_cille_oculus.webp',
  './assets/illuminated/chapel_oculus/ch4_41_st_brigid_oculus.webp',
  './assets/illuminated/chapel_oculus/ch4_42_st_john_baptist_oculus.webp',
  './assets/illuminated/chapel_oculus/ch4_43_st_john_evangelist_oculus.webp',
  './assets/illuminated/chapel_oculus/ch4_44_st_matthew_oculus.webp',
  './assets/illuminated/chapel_oculus/ch4_45_st_mark_oculus.webp',
  './assets/illuminated/chapel_oculus/ch4_46_st_luke_oculus.webp',
  './assets/illuminated/chapel_oculus/ch4_47_st_peter_oculus.webp',
  './assets/illuminated/chapel_oculus/ch4_48_st_mary_magdalene_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_49_st_anthony_padua_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_50_st_jude_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_51_st_francis_assisi_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_52_st_philomena_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_53_st_lucy_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_54_st_martin_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_55_st_stephen_martyr_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_56_st_phoebe_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_57_st_dymphna_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_58_st_catherine_siena_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_59_st_anne_oculus.webp',
  './assets/illuminated/chapel_oculus/ch5_60_st_hildegard_bingen_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_61_creation_eden_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_62_noahs_ark_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_63_moses_commandments_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_64_david_goliath_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_65_daniel_lions_den_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_66_abraham_isaac_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_67_joseph_coat_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_68_parting_red_sea_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_69_fall_of_jericho_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_70_elijah_chariot_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_71_king_david_harp_oculus.webp',
  './assets/illuminated/chapel_oculus/ch6_72_solomons_temple_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_73_nativity_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_74_baptism_of_christ_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_75_last_supper_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_76_crucifixion_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_77_resurrection_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_78_ascension_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_79_pentecost_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_80_road_to_emmaus_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_81_christ_welcoming_children_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_82_peter_healing_gate_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_83_loaves_and_fishes_oculus.webp',
  './assets/illuminated/chapel_oculus/ch7_84_new_jerusalem_oculus.webp',
  './assets/illuminated/cloister/cloister_base.webp',
  './assets/illuminated/cloister/cloister_basin_flowing.webp',
  './assets/illuminated/cloister/cloister_lantern_lit.webp',
  './assets/illuminated/cloister/cloister_lantern_unlit.webp',
  './assets/illuminated/cloister/cloister_ocean_vista.webp',
  './assets/illuminated/cloister/cloister_ocean_vista_parapet.webp',
  './assets/illuminated/shared/ocean_horizon_loop.mp4',
  './assets/illuminated/shared/ocean_horizon_poster.webp',
  './assets/illuminated/computus/computus_bezel.webp',
  './assets/illuminated/computus/computus_plate.webp',
  './assets/illuminated/computus/computus_sun_handle.webp',
  './assets/illuminated/courtyard/courtyard_base.webp',
  './assets/illuminated/door/door-arch-chapel-reveal.webp',
  './assets/illuminated/door/door-edge-grain.webp',
  './assets/illuminated/door/door-entrance.webp',
  './assets/illuminated/door/door-knocker-ring.webp',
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
  './assets/illuminated/garden/garden_wood_planter.webp',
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
  './assets/illuminated/hearth/hearth_fire_animated.webp',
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
  // Scriptorium 36 classic + 36 illuminated plates (72 files) are cached on demand into MEDIA_CACHE
  './assets/illuminated/sky/sky_dawn.webp',
  './assets/illuminated/sky/sky_day.webp',
  './assets/illuminated/sky/sky_dusk.webp',
  './assets/illuminated/sky/sky_moon.webp',
  './assets/illuminated/sky/sky_night.webp',
  './assets/illuminated/sky/sky_sun.webp',
  // Chapter I-III stained-glass panes (36 files) are cached on demand into MEDIA_CACHE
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
  './assets/illuminated/windows/windows_workshop_frame.webp',
  './assets/illuminated/windows/ch4_37_mary_mother_of_god.webp',
  './assets/illuminated/windows/ch4_38_st_joseph_worker.webp',
  './assets/illuminated/windows/ch4_39_st_patrick.webp',
  './assets/illuminated/windows/ch4_40_st_colm_cille.webp',
  './assets/illuminated/windows/ch4_41_st_brigid.webp',
  './assets/illuminated/windows/ch4_42_st_john_baptist.webp',
  './assets/illuminated/windows/ch4_43_st_john_evangelist.webp',
  './assets/illuminated/windows/ch4_44_st_matthew.webp',
  './assets/illuminated/windows/ch4_45_st_mark.webp',
  './assets/illuminated/windows/ch4_46_st_luke.webp',
  './assets/illuminated/windows/ch4_47_st_peter.webp',
  './assets/illuminated/windows/ch4_48_st_mary_magdalene.webp',
  './assets/illuminated/windows/ch5_49_st_anthony_padua.webp',
  './assets/illuminated/windows/ch5_50_st_jude.webp',
  './assets/illuminated/windows/ch5_51_st_francis_assisi.webp',
  './assets/illuminated/windows/ch5_52_st_philomena.webp',
  './assets/illuminated/windows/ch5_53_st_lucy.webp',
  './assets/illuminated/windows/ch5_54_st_martin.webp',
  './assets/illuminated/windows/ch5_55_st_stephen_martyr.webp',
  './assets/illuminated/windows/ch5_56_st_phoebe.webp',
  './assets/illuminated/windows/ch5_57_st_dymphna.webp',
  './assets/illuminated/windows/ch5_58_st_catherine_siena.webp',
  './assets/illuminated/windows/ch5_59_st_anne.webp',
  './assets/illuminated/windows/ch5_60_st_hildegard_bingen.webp',
  './assets/illuminated/windows/ch6_61_creation_eden.webp',
  './assets/illuminated/windows/ch6_62_noahs_ark.webp',
  './assets/illuminated/windows/ch6_63_moses_commandments.webp',
  './assets/illuminated/windows/ch6_64_david_goliath.webp',
  './assets/illuminated/windows/ch6_65_daniel_lions_den.webp',
  './assets/illuminated/windows/ch6_66_abraham_isaac.webp',
  './assets/illuminated/windows/ch6_67_joseph_coat.webp',
  './assets/illuminated/windows/ch6_68_parting_red_sea.webp',
  './assets/illuminated/windows/ch6_69_fall_of_jericho.webp',
  './assets/illuminated/windows/ch6_70_elijah_chariot.webp',
  './assets/illuminated/windows/ch6_71_king_david_harp.webp',
  './assets/illuminated/windows/ch6_72_solomons_temple.webp',
  './assets/illuminated/windows/ch7_73_nativity.webp',
  './assets/illuminated/windows/ch7_74_baptism_of_christ.webp',
  './assets/illuminated/windows/ch7_75_last_supper.webp',
  './assets/illuminated/windows/ch7_76_crucifixion.webp',
  './assets/illuminated/windows/ch7_77_resurrection.webp',
  './assets/illuminated/windows/ch7_78_ascension.webp',
  './assets/illuminated/windows/ch7_79_pentecost.webp',
  './assets/illuminated/windows/ch7_80_road_to_emmaus.webp',
  './assets/illuminated/windows/ch7_81_christ_welcoming_children.webp',
  './assets/illuminated/windows/ch7_82_peter_healing_gate.webp',
  './assets/illuminated/windows/ch7_83_loaves_and_fishes.webp',
  './assets/illuminated/windows/ch7_84_new_jerusalem.webp'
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

async function serveRangeResponse(response, rangeHeader) {
  const buf = await response.arrayBuffer();
  const total = buf.byteLength;
  const match = /bytes=(\d*)-(\d*)/i.exec(rangeHeader);
  if (!match) return response;

  let start;
  let end;
  if (match[1] === '' && match[2] !== '') {
    // Suffix byte-range-spec: bytes=-N
    const suffix = parseInt(match[2], 10);
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = match[1] === '' ? 0 : parseInt(match[1], 10);
    end = match[2] === '' ? total - 1 : Math.min(total - 1, parseInt(match[2], 10));
  }

  if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
    return new Response(null, {
      status: 416,
      statusText: 'Range Not Satisfiable',
      headers: {
        'Content-Range': `bytes */${total}`,
        'Accept-Ranges': 'bytes'
      }
    });
  }

  const chunk = buf.slice(start, end + 1);
  return new Response(chunk, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': response.headers.get('Content-Type') || 'video/mp4',
      'Content-Length': String(chunk.byteLength),
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes'
    }
  });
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

  const isMedia = /\.(?:webp|png|jpg|jpeg|gif|ico|woff2?|ttf|mp3|ogg|wav|mp4)$/i.test(url.pathname) &&
    !/\/(?:icon-192|icon-512|apple-touch-icon)\.png$/i.test(url.pathname);

  if (isMedia) {
    // Cache-First (with Range 206 Partial Content support for offline looping .mp4 playback)
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const isVideo = /\.mp4$/i.test(url.pathname);
        const matchReq = isVideo ? new Request(url.href, { method: 'GET' }) : req;
        let cached = await cache.match(matchReq);
        if (!cached) {
          const networkRes = await fetch(matchReq);
          if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
            await cache.put(matchReq, networkRes.clone());
            cached = networkRes;
          } else {
            return networkRes;
          }
        }
        const rangeHeader = req.headers.get('range');
        if (isVideo && rangeHeader) {
          return serveRangeResponse(cached, rangeHeader);
        }
        return cached;
      })
    );
    return;
  }

  // Static JSON datasets under /assets/data/ serve Cache-First (KJV & BCP live in MEDIA_CACHE; others in CODE_CACHE)
  const isStaticData = /\/assets\/data\/.*\.json$/i.test(url.pathname);
  if (isStaticData) {
    const isLargeLibraryPack = /\/assets\/data\/library\/(?:kjv_|bcp_).*\.json$/i.test(url.pathname);
    const targetCacheName = isLargeLibraryPack ? MEDIA_CACHE : CODE_CACHE;
    event.respondWith(
      caches.match(req).then(async (anyCached) => {
        if (anyCached) return anyCached;
        const cache = await caches.open(targetCacheName);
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
