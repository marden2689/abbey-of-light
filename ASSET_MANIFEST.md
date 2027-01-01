# Abbey of Light — Illuminated Mode Asset Manifest

**Last Updated:** December 30, 2026  
**Source Asset Package:** `Antigravity Asset Package` (Google Drive)  
**Target Repo Path:** `assets/illuminated/`  

## Global Conventions
- **Target Repo Path:** `assets/illuminated/`
- **WebP Conversion:** All `.webp` and `.webp` master files in Google Drive convert to `.webp` with identical base filenames when wired into the repository (except `icons/abbey-icons.svg`, which remains `.svg`).
- **Canvas Alignment:** All layered scene overlays (e.g., `cell_*.webp`, `cloister_*.webp`, `hearth_*.webp`, `courtyard_base.webp`, `apiary_base.webp`, `garden_base.webp`) are 16:9 transparent PNGs aligned 1:1 to their corresponding backdrop or shared `sky/` horizon. Stack them with `position: absolute; inset: 0; width: 100%; height: 100%;`.
- **Dual-Mode Exception (Scriptorium):** All other folders render exclusively in Illuminated Mode, leaving Classic Mode untouched. `scriptorium/classic/` and `scriptorium/illuminated/` are used across both visual modes, with the Classic Mode line-art plates doubling as the hidden offscreen Region ID masks.
- **Icons:** Inline `icons/abbey-icons.svg` once at the top of `<body>` and reference via `<svg class="abbey-icon"><use href="#icon-NAME"></use></svg>`. All icons use `stroke="currentColor"` for CSS theming.
- **Excluded Archived Folders:** Do not copy or convert `archived-manifests/` into the repository.

---

## 1. Shared Sky & Moon (`sky/` — 6 files)
Shared across **The Cell**, **The Cloister**, **The Hearth**, **The Courtyard**, **The Garden**, **The Apiary**, **The Chapel** Live Sky window, and **The Computus** moon indicator. All four coastal backdrops share an identical eye-level horizon line (~55% down from top) for seamless crossfades by Canonical Hour.

**Layering Order (behind transparent window/sky openings):**
1. Active Canonical Hour backdrop (`sky_dawn.webp` / `sky_day.webp` / `sky_dusk.webp` / `sky_night.webp`)
2. Live HTML5 Canvas effects layer (twinkling stars, drifting clouds, rain streaks, moonlight water shimmer) + `sky_sun.webp` / `sky_moon.webp` positioned and phase-masked dynamically via Computus data
3. Foreground transparent scene layer (`cell_base.webp`, `cloister_base.webp`, `hearth_base.webp`, `courtyard_base.webp`, `apiary_base.webp`, `garden_base.webp`)

| File | Usage | Format |
| :--- | :--- | :--- |
| `sky_dawn.webp` | Dawn / Lauds coastal sky & sea | 16:9 JPG |
| `sky_day.webp` | Midday / Sext coastal sky & sea | 16:9 JPG |
| `sky_dusk.webp` | Evening / Vespers coastal sky & sea | 16:9 JPG |
| `sky_night.webp` | Night / Compline moonless sky & sea | 16:9 JPG |
| `sky_moon.webp` | Dynamic Computus full moon (apply phase mask in code) | 1:1 transparent WebP |
| `sky_sun.webp` | Dynamic Computus sun with soft radial glow halo | 1:1 transparent WebP |

---

## 2. Icons (`icons/` — 1 file)
| File | Usage | Notes |
| :--- | :--- | :--- |
| `abbey-icons.svg` | Global UI, Navigation, Library Folios, Desk Décor Pills | 28-icon `24x24` SVG sprite sheet (keep as `.svg`) |

---

## 3. Illuminated Drop Caps (`dropcaps/` — 26 files)
Full A–Z set of Insular Celtic illuminated initial letters for chapter headings, Library folios, Sacred Scripture chapters, and prayer openings.
- **Files:** `dropcap_A.webp` through `dropcap_Z.webp` (26 files, 1:1 transparent PNGs).

---

## 4. The Cell (`cell/` — 12 files)
**Layering Order (`z-index`, bottom to top):**
1. Shared Sky / Moon / Live Canvas (`z-index: 1`) — renders behind the transparent window panes of `cell_base.webp`.
2. `cell_base.webp` (`z-index: 2`) — Stone cell, wide arched window (transparent panes), oak desk with baked codices, scroll, and inkwell/quill.
3. Left Wall Décor (`z-index: 3`) — Mutually exclusive slot (`None` or 1 active).
4. Right Wall Décor (`z-index: 3`) — Mutually exclusive slot (`None` or 1 active).
5. Window Trim (`z-index: 4`) — Mutually exclusive slot (`None` or 1 active).
6. Interactive Desk Candle (`z-index: 5`) — Toggles between lit and snuffed states on click.

| File | Slot / State | Format |
| :--- | :--- | :--- |
| `cell_base.webp` | Base Scene | 16:9 PNG (transparent window) |
| `cell_candle_lit.webp` | Desk Candle — Lit | 16:9 transparent PNG |
| `cell_candle_snuffed.webp` | Desk Candle — Snuffed | 16:9 transparent PNG |
| `cell_left_carved_cross.webp` | Left Wall — Carved Cross | 16:9 transparent PNG |
| `cell_left_illuminated_leaf.webp` | Left Wall — Illuminated Leaf | 16:9 transparent PNG |
| `cell_left_hanging_rosary.webp` | Left Wall — Hanging Rosary | 16:9 transparent PNG |
| `cell_left_floating_shelf.webp` | Left Wall — Floating Shelf | 16:9 transparent PNG |
| `cell_right_hourglass.webp` | Right Wall — Hourglass | 16:9 transparent PNG |
| `cell_right_lunar_chart.webp` | Right Wall — Lunar Chart | 16:9 transparent PNG |
| `cell_right_dried_herbs.webp` | Right Wall — Dried Herbs | 16:9 transparent PNG |
| `cell_window_stone_sill_ivy.webp` | Window Trim — Stone Sill & Ivy | 16:9 transparent PNG |
| `cell_window_linen_curtains.webp` | Window Trim — Linen Curtains | 16:9 transparent PNG |

---

## 5. The Cloister (`cloister/` — 4 files)
**Layering Order (`z-index`, bottom to top):**
1. Shared Sky / Moon / Live Canvas (`z-index: 1`) — renders behind the open stone arch of `cloister_base.webp`.
2. `cloister_base.webp` (`z-index: 2`) — Stone cloister arch, courtyard turf, Celtic High Cross, and foreground stone water basin (transparent sky opening).
3. `cloister_basin_flowing.webp` (`z-index: 3`) — Active water ripples & droplets when rain/water sound layers are active.
4. `cloister_lantern_lit.webp` / `cloister_lantern_unlit.webp` (`z-index: 4`) — Hanging wrought-iron wall lantern (toggles by Canonical Hour / night state).

| File | Slot / State | Format |
| :--- | :--- | :--- |
| `cloister_base.webp` | Base Scene | 16:9 PNG (transparent sky) |
| `cloister_basin_flowing.webp` | Water Basin — Flowing / Rippling | 16:9 transparent PNG |
| `cloister_lantern_lit.webp` | Wall Lantern — Lit | 16:9 transparent PNG |
| `cloister_lantern_unlit.webp` | Wall Lantern — Unlit | 16:9 transparent PNG |

---

## 6. The Hearth (`hearth/` — 5 files)
**Layering Order (`z-index`, bottom to top):**
1. Shared Sky / Moon / Live Canvas (`z-index: 1`) — renders behind the upper-left arched window of `hearth_base.webp`.
2. `hearth_base.webp` (`z-index: 2`) — Stone fireplace with unlit logs, bare oak mantel, clàrsach harp, copper kettle, and stoneware mug.
3. `hearth_fire_embers.webp` / `hearth_fire_roaring.webp` (`z-index: 3`) — Fire intensity overlays aligned to the firebox.
4. `hearth_taper_lit.webp` / `hearth_taper_unlit.webp` (`z-index: 4`) — 1:1 sprites rendered 0–12 across the oak mantel synced to Chapel taper count.

| File | Slot / State | Format |
| :--- | :--- | :--- |
| `hearth_base.webp` | Base Scene | 16:9 PNG (transparent window) |
| `hearth_fire_embers.webp` | Fire — Low Embers | 16:9 transparent PNG |
| `hearth_fire_roaring.webp` | Fire — Stoked / Roaring | 16:9 transparent PNG |
| `hearth_taper_lit.webp` | Mantel Taper — Lit | 1:1 transparent PNG |
| `hearth_taper_unlit.webp` | Mantel Taper — Unlit | 1:1 transparent PNG |

---

## 7. The Rosary (`rosary/` — 4 files)
Modular 1:1 transparent sprites used for both the **Full Rosary (5 Decades)** and **Irish Penal Rosary (1 Decade)** interactive crowns.

| File | Usage | Format |
| :--- | :--- | :--- |
| `rosary_cross.webp` | Celtic Cross pendant | 1:1 transparent PNG |
| `rosary_bead_ave.webp` | Ave Maria bog-oak bead | 1:1 transparent PNG |
| `rosary_bead_pater.webp` | Our Father / Decade filigree-capped bead | 1:1 transparent PNG |
| `rosary_bead_active.webp` | Active / illuminated current prayer bead | 1:1 transparent PNG |

---

## 8. The Belfry (`belfry/` — 6 files)
Modular 1:1 bell sprites mounted on oak yokes for CSS/Canvas pendulum swing animation (`transform-origin` centered at the yoke axle) when rung.

| File | Unlockable Bell | Format |
| :--- | :--- | :--- |
| `belfry_bell_aged_bronze.webp` | Aged Bronze (default monastic tenor) | 1:1 JPG (dark backdrop) |
| `belfry_bell_cloister_sanctus.webp` | Cloister Sanctus | 1:1 JPG (dark backdrop) |
| `belfry_bell_iona_sea.webp` | Iona Sea Bell | 1:1 JPG (dark backdrop) |
| `belfry_bell_scriptorium_bowl.webp` | Scriptorium Bowl | 1:1 JPG (dark backdrop) |
| `belfry_bell_cathedral_bourdon.webp` | Cathedral Bourdon | 1:1 JPG (dark backdrop) |
| `belfry_bell_stained_glass_carillon.webp` | Stained-Glass Carillon | 1:1 JPG (dark backdrop) |

---

## 9. The Labyrinth (`labyrinth/` — 9 files)
Updated 1:1 exact-match carved stone floor plates aligned to the adjusted right-angled 6 o'clock entrance channel, 11 concentric circuits, and 6-petal center rosette.

| File | Theme / Season | Format |
| :--- | :--- | :--- |
| `labyrinth-chartres-stone.webp` | Chartres Stone (default limestone & grey recesses) | 1:1 transparent PNG |
| `labyrinth-parchment.webp` | Parchment (warm ivory stone & gold-leaf inlay) | 1:1 transparent PNG |
| `labyrinth-cloister-moss.webp` | Cloister Moss (green slate & bronze-gold inlay) | 1:1 transparent PNG |
| `labyrinth-midnight-woad.webp` | Midnight Woad (indigo slate & silver/gold inlay) | 1:1 transparent PNG |
| `labyrinth-obsidian-ash.webp` | Obsidian Ash (charcoal slate & brass inlay) | 1:1 transparent PNG |
| `labyrinth-liturgical-purple.webp` | Liturgical — Advent / Lent (purple marble) | 1:1 transparent PNG |
| `labyrinth-liturgical-green.webp` | Liturgical — Ordinary Time (emerald marble) | 1:1 transparent PNG |
| `labyrinth-liturgical-red.webp` | Liturgical — Pentecost / Martyrs (crimson marble) | 1:1 transparent PNG |
| `labyrinth-liturgical-white-gold.webp` | Liturgical — Christmas / Easter (ivory & gold marble) | 1:1 transparent PNG |

---

## 10. The Computus (`computus/` — 3 files + shared moon)
Modular 3-layer carved-stone & Celtic brass kit designed to wrap the existing dynamic SVG/Canvas Computus dial without baking in dates, rings, or labels.

**Layering Order (`z-index`, bottom to top):**
1. `computus_plate.webp` (`z-index: 1`) — Blank smooth honed limestone disc replacing the flat beige circle fill.
2. Live SVG/Canvas dial + `sky/sky_moon.webp` (`z-index: 2`) — Renders liturgical bands, month names, Celtic quarter-day feasts, equinox/solstice rays, `LUNA` readout, and phase-masked moon directly over the limestone.
3. `computus_bezel.webp` (`z-index: 3`, `pointer-events: none`) — Slim Celtic knotwork tarnished brass outer ring (no top loop) framing the dial edge.
4. `computus_sun_handle.webp` (`z-index: 4`) — Draggable jewel-free hammered antique bronze Celtic triskele sunburst pointer replacing the flat yellow drag dot.

| File | Layer / Role | Format |
| :--- | :--- | :--- |
| `computus_plate.webp` | Base Dial Surface — Blank carved limestone disc | 1:1 transparent PNG |
| `computus_bezel.webp` | Outer Rim — Slim Celtic brass bezel (no top loop) | 1:1 transparent PNG (hollow center) |
| `computus_sun_handle.webp` | Draggable Pointer — Celtic sunburst (no jewel) | 1:1 transparent PNG |
| `../sky/sky_moon.webp` | Center Lunar Disc (shared asset; apply phase mask in code) | 1:1 transparent PNG |

---

## 11. Door, Windows, Chapel & Global (`door/`, `windows/`, `chapel/`, `global/` — 72 files)
- **`global/` (1 file):** `bg-stone-wall.webp` (16:9 Illuminated Mode outer stone wall backdrop).
- **`door/` (6 files):** Complete Door Opening sequence (`door-arch-chapel-reveal.webp`, `door-entrance.webp`, `door-leaf-left-closed.webp`, `door-leaf-right-closed.webp`, `door-leaf-left-open.webp`, `door-leaf-right-open.webp`).
- **`chapel/` (16 files):** 2 chapel backdrops (`chapel-bg-empty.webp`, `chapel-bg-lancets.webp`), 1 sanctuary lamp (`chapel-sanctuary-lamp.webp`), 8 votive candle assembly sprites (dish, unlit, 5 wax height tiers, flame), and 5 prayer intention ribbons (gold, green, purple, blue, red).
- **`windows/` (49 files):** 13 frame/motif overlays (including `windows_workshop_frame.webp`, Computus window frames/celestials, and liturgical/decorative glass variants) + all 36 Chapter I–III stained-glass panes (`ch1_01_rose_of_iona.webp` through `ch3_36_abbey_of_light_rose.webp`, including 1:1 square `ch3_29_sanctuary_archway.webp`).

---

## 12. The Scriptorium (`scriptorium/` — 72 files: 36 Classic + 36 Illuminated)
36 paired 1:1 square Insular Celtic Scriptorium coloring plates across Chapters I–III. Every Classic/Illuminated pair shares exact 1:1 geometry with 16–28 wide, tap-friendly compartments.

- **Subfolders:**
  - `scriptorium/classic/` — 36 flat dark iron-gall ink line-art plates on smooth cream vellum (convert to `.webp` at `-q 90 -m 6` to keep ink lines crisp for offscreen mask thresholding).
  - `scriptorium/illuminated/` — 36 aged calfskin vellum plates with raised burnished gold-leaf dividers and chapter-specific ornate borders (convert to `.webp` at `-q 85 -m 6`).
- **Gameplay & Compositing Architecture:**
  1. **Hidden Offscreen Classic Mask:** Load `scriptorium/classic/plate_XX_*.webp` into an offscreen `<canvas>` to threshold ink lines and run connected-component labeling for a fast Region ID Map in both modes.
  2. **Pre-Gilded Region Auto-Filter:** On plate load in Illuminated Mode, sample each Region ID's brightness/saturation on the Illuminated `.webp` to flag already-gilded gold-leaf regions (`isPreGilded: true`), locking them from taps and excluding them from the completion denominator so plates reach 100% cleanly once all open vellum regions are painted.
  3. **3-Layer Canvas Stack:** `z-index: 1` Base Plate (Classic or Illuminated) → `z-index: 2` Pigment Fill Canvas (`mix-blend-mode: multiply`) → `z-index: 3` Finish & Guide Overlay (Shell Gold shimmer, Gesso embossing, Show Guide).

### Complete 36-Plate File Manifest (Identical Base Filenames in `classic/` and `illuminated/`)

| # | Chapter | Base Filename (`.webp` → `.webp`) | Plate Title |
| :--- | :--- | :--- | :--- |
| 01 | Chapter I | `plate_01_lindisfarne_cross` | Lindisfarne Cross |
| 02 | Chapter I | `plate_02_chi_rho` | Chi-Rho |
| 03 | Chapter I | `plate_03_trinity_spiral` | Trinity Spiral |
| 04 | Chapter I | `plate_04_carpet_folio` | Carpet Folio |
| 05 | Chapter I | `plate_05_in_principio` | In Principio |
| 06 | Chapter I | `plate_06_pax_medallion` | Pax Medallion |
| 07 | Chapter I | `plate_07_alpha_omega` | Alpha & Omega |
| 08 | Chapter I | `plate_08_lux_mundi` | Lux Mundi |
| 09 | Chapter I | `plate_09_gratia_plena` | Gratia Plena |
| 10 | Chapter I | `plate_10_four_gospels` | Four Gospels |
| 11 | Chapter I | `plate_11_cor_mundum` | Cor Mundum |
| 12 | Chapter I | `plate_12_chalice_of_prayer` | Chalice of Prayer |
| 13 | Chapter II | `plate_13_book_of_kells_cross` | Book of Kells Cross |
| 14 | Chapter II | `plate_14_aureate_monogram` | Aureate Monogram |
| 15 | Chapter II | `plate_15_eternal_knot` | Eternal Knot |
| 16 | Chapter II | `plate_16_abbey_carpet_page` | Abbey Carpet Page |
| 17 | Chapter II | `plate_17_pillar_of_dawn` | Pillar of Dawn |
| 18 | Chapter II | `plate_18_seal_of_stillness` | Seal of Stillness |
| 19 | Chapter II | `plate_19_star_of_the_sea` | Star of the Sea |
| 20 | Chapter II | `plate_20_cup_of_blessing` | Cup of Blessing |
| 21 | Chapter II | `plate_21_cross_of_muiredach` | Cross of Muiredach |
| 22 | Chapter II | `plate_22_vesper_laurel` | Vesper Laurel |
| 23 | Chapter II | `plate_23_four_rivers_folio` | Four Rivers Folio |
| 24 | Chapter II | `plate_24_crown_of_folios` | Crown of Folios |
| 25 | Chapter III | `plate_25_royal_cross_carpet` | Royal Cross Carpet |
| 26 | Chapter III | `plate_26_grand_chi_rho` | Grand Chi-Rho |
| 27 | Chapter III | `plate_27_triquetra_crown` | Triquetra Crown |
| 28 | Chapter III | `plate_28_cathedral_tapestry` | Cathedral Tapestry |
| 29 | Chapter III | `plate_29_column_of_wisdom` | Column of Wisdom |
| 30 | Chapter III | `plate_30_rose_medallion` | Rose Medallion |
| 31 | Chapter III | `plate_31_compass_of_heaven` | Compass of Heaven |
| 32 | Chapter III | `plate_32_golden_chalice` | Golden Chalice |
| 33 | Chapter III | `plate_33_high_altar_cross` | High Altar Cross |
| 34 | Chapter III | `plate_34_midnight_vigil_leaf` | Midnight Vigil Leaf |
| 35 | Chapter III | `plate_35_cloister_treasury` | Cloister Treasury |
| 36 | Chapter III | `plate_36_final_illumination` | Final Illumination |

---

## 13. The Library — Interactive Illuminated Bookshelf (`library/` — 7 files)
Modular 3-shelf carved Celtic oak bookcase recessed in a dark weathered stone alcove, populated in Illuminated Mode with 14 tappable HTML `<button>` book spines (arranged **5 · 5 · 4**) styled using 6 reusable leather/vellum spine textures and live gold-foil serif labels.

| File | Usage | Format |
| :--- | :--- | :--- |
| `library_bookcase.webp` | Photorealistic carved dark oak 3-shelf bookcase in dark medieval stone alcove | 3:4 JPG |
| `spine_crimson.webp` | Oxblood crimson leather spine (blank title cartouche) | 1:4 transparent PNG |
| `spine_woad.webp` | Midnight woad blue leather spine (blank title cartouche) | 1:4 transparent PNG |
| `spine_emerald.webp` | Cloister emerald green leather spine (blank title cartouche) | 1:4 transparent PNG |
| `spine_vellum.webp` | Aged cream calfskin vellum spine (blank title cartouche) | 1:4 transparent PNG |
| `spine_walnut.webp` | Burnished dark walnut leather spine (blank title cartouche) | 1:4 transparent PNG |
| `spine_purple.webp` | Liturgical royal purple leather spine (blank title cartouche) | 1:4 transparent PNG |

---

## 14. The Courtyard (`courtyard/` — 1 file)
Open-air working monastic garth featuring a receding stone abbey wing on the left with a corner stone dovecote, weathered stone wishing well, carved Celtic stone sundial on stepped circular flagstones, a carved Celtic stone Garden Archway with open oak gate leading to the **Garden** tab, and a coastal hawthorn tree—all isolated against a transparent sky for shared `sky/` Canonical Hour backdrops and live Computus moon.

| File | Usage | Format |
| :--- | :--- | :--- |
| `courtyard_base.webp` | Base Scene (transparent sky) | 16:9 transparent PNG |

---

## 15. The Apiary (`apiary/` — 7 files)
Sunlit medieval coastal stone wall featuring four arched stone bee boles sheltering hand-woven straw skeps, bordered by coastal wildflowers (heather, white clover, wild thyme) and a beekeeping bench with clay smoker and honey pot—isolated against a transparent sky for shared `sky/` Canonical Hour backdrops, drifting day/night honeybees, and four interactive Canvas minigames.

| File | Usage | Format |
| :--- | :--- | :--- |
| `apiary_base.webp` | Base Scene (transparent sky) | 16:9 transparent WebP |
| `apiary_dipping_vat_open.webp` | Game 1 — Open copper wax cauldron over embers | Transparent WebP (`632×640`) |
| `apiary_taper_dipped.webp` | Game 1 — Hand-dipped beeswax taper sprite | Transparent WebP (`54×560`) |
| `apiary_comb_hex_frame.webp` | Game 2 — 19-cell hexagonal oak honeycomb frame | Transparent WebP (`720×643`) |
| `apiary_scout_bee.webp` | Game 3 — Top-down European honeybee sprite | Transparent WebP (`271×360`) |
| `apiary_forage_medallions_5.webp` | Game 3 — 5 circular Celtic botanical medallions sheet | Transparent WebP (`800×745`) |
| `apiary_clay_smoker_front.webp` | Game 4 — Centered clay & iron bee smoker | Transparent WebP (`290×480`) |

---

## 16. The Marian Garden (`garden/` — 27 files complete + `marian_garden.json`)
Straight-on coastal stone Marian grotto with an empty, unpedestaled alcove for swappable Insular Celtic stone statues, flanked by empty stone-edged interactive planting beds and isolated against a transparent sky for shared `sky/` Canonical Hour backdrops and live Computus moon. Includes 11 swappable Insular Celtic stone statues, 2 shared early-growth stages (Sprout & Budding), and 13 full-bloom traditional Marian plant sprites (plus `marian_garden.json` data file staged in `garden/` for `assets/data/library/marian_garden.json`).

| File | Usage / Slot | Format |
| :--- | :--- | :--- |
| `garden_base.webp` | Base Scene — Unpedestaled grotto & empty planters (transparent sky) | 16:9 transparent PNG |
| `statue_our_lady_of_grace.webp` | Grotto Statue — Our Lady of Grace (default) | 3:4 transparent PNG |
| `statue_stella_maris.webp` | Grotto Statue — Star of the Sea (*Stella Maris*) | 3:4 transparent PNG |
| `statue_our_lady_of_knock.webp` | Grotto Statue — Our Lady of Knock | 3:4 transparent PNG |
| `statue_our_lady_of_walsingham.webp` | Grotto Statue — Our Lady of Walsingham | 3:4 transparent PNG |
| `statue_seat_of_wisdom.webp` | Grotto Statue — Seat of Wisdom (*Sedes Sapientiae*) | 3:4 transparent PNG |
| `statue_madonna_and_child.webp` | Grotto Statue — Madonna and Child | 3:4 transparent PNG |
| `statue_pieta.webp` | Grotto Statue — Pietà | 3:4 transparent PNG |
| `statue_nativity.webp` | Grotto Statue — The Nativity | 3:4 transparent PNG |
| `statue_assumption.webp` | Grotto Statue — The Assumption | 3:4 transparent PNG |
| `statue_coronation.webp` | Grotto Statue — The Coronation | 3:4 transparent PNG |
| `statue_annunciation.webp` | Grotto Statue — The Annunciation | 3:4 transparent PNG |
| `plant_stage_sprout.webp` | Shared Growth Stage 1 — Tender Green Sprouts | 3:4 transparent PNG |
| `plant_stage_budding.webp` | Shared Growth Stage 2 — Leafy Budding Foliage | 3:4 transparent PNG |
| `plant_madonna_lily.webp` | Full Bloom — Madonna Lily (*Lilium candidum*) | 3:4 transparent PNG |
| `plant_mystical_rose.webp` | Full Bloom — Mystical Rose (White & Crimson) | 3:4 transparent PNG |
| `plant_iris.webp` | Full Bloom — Iris (*Our Lady's Sword*) | 3:4 transparent PNG |
| `plant_rosemary.webp` | Full Bloom — Rosemary (*Rose of Mary*) | 3:4 transparent PNG |
| `plant_lavender.webp` | Full Bloom — Lavender (*Mary's Drying Plant*) | 3:4 transparent PNG |
| `plant_ladys_mantle.webp` | Full Bloom — Our Lady's Mantle (*Alchemilla*) | 3:4 transparent PNG |
| `plant_marigold.webp` | Full Bloom — Marigold (*Mary's Gold*) | 3:4 transparent PNG |
| `plant_snowdrops.webp` | Full Bloom — Snowdrops (*Candlemas Bells*) | 3:4 transparent PNG |
| `plant_sweet_violet.webp` | Full Bloom — Sweet Violet (*Our Lady's Modesty*) | 3:4 transparent PNG |
| `plant_lily_of_the_valley.webp` | Full Bloom — Lily of the Valley (*Our Lady's Tears*) | 3:4 transparent PNG |
| `plant_forget_me_not.webp` | Full Bloom — Forget-Me-Not (*Eyes of Mary*) | 3:4 transparent PNG |
| `plant_hosta.webp` | Full Bloom — Hosta (*Assumption Lily*) | 3:4 transparent PNG |
| `plant_columbine.webp` | Full Bloom — Columbine (*Our Lady's Shoes*) | 3:4 transparent PNG |

---

## 17. Hearth Games Table (`games/` — 8 files complete)
Reusable 1:1 carved oak and coastal slate board surfaces (live SVG/Canvas game grids incise onto the blank center field via `mix-blend-mode: multiply`) paired with 6 modular 1:1 transparent piece sprites serving all 8 historical board games (*Fox and Geese, Nine/Six/Three Men's Morris, Alquerque, Achi, Hnefatafl,* and *Draughts*).

| File | Usage / Role | Format |
| :--- | :--- | :--- |
| `board_oak.webp` | Carved dark oak board slab with Insular Celtic interlace border (blank center) | 1:1 JPG |
| `board_slate.webp` | Carved grey-green coastal slate board slab with Insular Celtic interlace border (blank center) | 1:1 JPG |
| `piece_oak.webp` | Standard dark bog-oak piece (triskele carving) — Geese / Dark player / Hnefatafl attackers | 1:1 transparent PNG |
| `piece_ivory.webp` | Standard aged bone/ivory piece (ring-and-dot carving) — Light player / Hnefatafl defenders | 1:1 transparent PNG |
| `piece_fox.webp` | Dark walnut & antique bronze Celtic fox medallion — The Fox in Fox and Geese | 1:1 transparent PNG |
| `piece_king_hnefatafl.webp` | Ornate carved ivory & brass Celtic crown/cross-knot piece — The King in Hnefatafl | 1:1 transparent PNG |
| `piece_king_oak.webp` | Dark bog-oak crowned King piece (antique brass crown inlay) — Dark King in Draughts | 1:1 transparent PNG |
| `piece_king_ivory.webp` | Aged bone/ivory crowned King piece (antique brass crown inlay) — Light King in Draughts | 1:1 transparent PNG |

---

## Total Asset Count Summary

| Folder | Count | Target Format |
| :--- | :---: | :--- |
| `global/` | 1 | `.webp` |
| `icons/` | 1 | `.svg` (keep as vector) |
| `sky/` | 5 | `.webp` |
| `dropcaps/` | 26 | `.webp` |
| `door/` | 6 | `.webp` |
| `cell/` | 12 | `.webp` |
| `cloister/` | 4 | `.webp` |
| `hearth/` | 5 | `.webp` |
| `chapel/` | 16 | `.webp` |
| `windows/` | 49 | `.webp` |
| `rosary/` | 4 | `.webp` |
| `belfry/` | 6 | `.webp` |
| `labyrinth/` | 9 | `.webp` |
| `computus/` | 3 | `.webp` |
| `scriptorium/` (`classic/` + `illuminated/`) | 72 | `.webp` |
| `library/` | 7 | `.webp` |
| `courtyard/` | 1 | `.webp` |
| `apiary/` | 7 | `.webp` |
| `garden/` | 27 | `.webp` |
| `games/` | 8 | `.webp` |
| **Total Active Assets** | **269** | **268 `.webp` + 1 `.svg`** |
