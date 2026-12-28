# ID.AURA visual asset credits

## ID.AURA GT · December 2026

Independent design study by Joey Zhao. No affiliation with or endorsement by Volkswagen. All brand marks remain the property of their respective owners.

### Vehicle and space

The four-door GT, wheels, seats, cabin controls and lights were built in Blender for this project. The [vehicle manifest](models/aura/vehicle.json) lists the runtime models. The material maps use ambientCG Leather 039, Fabric 004 and Metal 009. The gallery is built at runtime with a procedural sky, reflections and geometry. Concrete maps are from Painted Concrete 02. The three small traffic models are retained from the previous local GT study.

The wheel hubs, steering wheel, nose and tail carry emblems modeled from the [monochrome Volkswagen SVG](https://www.vw.com/etc.clientlibs/clientlibs/vwa-ngw18/ngw18-frontend/apps/resources/statics/favicons/vw_bw.svg) supplied by Volkswagen. The dashboard, door cards and centre console use tinted diffuse and normal maps from [American Walnut Veneer](https://polyhaven.com/a/american_walnut_veneer) by Jenelle van Heerden for Poly Haven (CC0).

The driving environment uses the local OpenStreetMap extract and route listed below. [street-world.json](map/street-world.json) is the derived database under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Building exteriors, junction details, the crosswalk encounter, foliage, weather and lighting are artistic reconstructions. The pedestrian uses the rig listed below with new garment materials and procedural movement.

### Touring and Fastback

The Fastback and Touring share a 3,044 mm wheelbase and cockpit. The [Mercedes-AMG GT 4-Door Coupé](https://media.mercedes-benz.com/en/article/c8b7109f-2287-4070-b776-9204da1513ef) and [Taycan Sport Turismo](https://pnr-prd2-pub2.newsroom.porsche.com/dam/jcr%3A42a049aa-a2f6-4a58-971d-6daf05a0abf5/pag-taycan-4s-sport-turismo-performance-battery-plus-td-en.pdf.PDF#page=2) provided dimensional references. The [Concept AMG GT XX](https://media.mercedes-benz.com/en/article/dc62bb92-5082-42f1-bc9a-c838bc09e985) informed the taper of the glasshouse above the rear wheels. The [BMW Concept Speedtop](https://newsroom.bmwgroup.com/americas/the-bmw-concept-speedtop/) informed the sweep of the Touring roof.

A three-view exterior study made with OpenAI image generation and [Tripo H3.5](https://developers.tripo3d.ai/en/docs/generation-multiview-to-model/standard) produced the B mesh used for the Fastback. Its original outer surface is partitioned at the door, window, mirror and wheel boundaries. The same four hinged doors and four rolling wheels remain in the scene during entry and driving. The polished finish, light guides, sills and apron use the original UV layout. The Fastback’s five swept spokes follow sections measured from the B scan. A machined face, rolled bevel and graphite return repeat at 72° around each hub. The rims and tires share a common center. Each caliper retains a copper surface cut from the scan, with a new backing and bridge to complete the hidden geometry. The calipers mount to the steering uprights while the discs spin with the wheels. The Touring retains its longer roof, low rails, floating spoiler, recessed registration plate, fixed calipers and twin-spoke wheels. The browser decodes the Fastback with [Meshoptimizer](https://github.com/zeux/meshoptimizer) under the [MIT license](../vendor/meshopt-license.md). The [NIO ET5T](https://www.nio.com/et5t) informed the rear shoulders, roof silhouette, light signature and illuminated door surfaces. The [Volkswagen ID. GTI Concept](https://www.volkswagen-newsroom.com/en/the-new-id-gti-concept-world-premiere-17587/gti-exterior-design-17591) informed the wheel study.

The [Volkswagen ID. Polo cockpit](https://www.volkswagen-newsroom.com/en/press-releases/volkswagen-unveils-a-new-cockpit-generation-debuting-with-the-all-new-id-polo-20056), [Porsche Driver Experience](https://newsroom.porsche.com/christophorus/en/2025/417/cayenne-electric-driver-experience.html) and [ustwo’s instrumentation study](https://ustwo.com/blog/ustwo-reimagines-the-in-car-cluster/) informed the physical controls and the way the instruments change with context. The vehicle geometry, Contour wallpaper and instrument graphics are original work for this concept.

The virtual battery, range, traffic, warnings and driver assistance are simulated. Changing views preserves the simulated journey. Starting another scenario loads that scenario’s starting conditions. The mirror and camera feeds show the local 3D scene.

### Soundtrack

**[A Moment Apart](https://soundcloud.com/odesza/a-moment-apart) by ODESZA** is the default recording. [Forza lists the track](https://forza.net/news/forza-horizon-5-celebrates-horizon-10-year-anniversary/) on Horizon Bass Arena in Forza Horizon 4. The [artist’s official audio](https://www.youtube.com/watch?v=xarC5jAiO7w) is © 2017 ODESZA, LLC. This independent design study has no affiliation with ODESZA, Forza or SoundCloud.

The [SoundCloud widget](https://developers.soundcloud.com/docs/api/html5-widget) streams the recording from the artist’s account. The browser contacts SoundCloud when the track loads. Playback depends on connectivity, availability and browser permissions. Select the speaker if autoplay is blocked. The site and the Blender models contain no copy of this recording. The in-car display pairs the track with the existing Orchid landscape and a time ruler.

### Local library

The six local recordings use measured waveforms. Their tone, balance and gain are applied during playback only. The older in-car excerpts used a fade and MP3 transcode. The short film synchronizes a 30-second excerpt of Machina, starting at 00:33, with opening and closing fades.

* [‘Machina’](https://www.scottbuckley.com.au/library/machina/) by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au
* [‘Signal to Noise’](https://www.scottbuckley.com.au/library/signal-to-noise/) by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au
* [‘Solstice’](https://www.scottbuckley.com.au/library/solstice/) by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au

[Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Retain track, author, credit, source URL, license and modification information with any distributed copy. Include the credit in the video description if publishing the film.

### On-device music and album art

The other three full recordings are by [HoliznaCC0](https://freemusicarchive.org/music/holiznacc0/). Free Music Archive identifies these recordings as [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The corresponding album artwork is credited to HoliznaCC0 via the artist's Bandcamp releases below. The album pages link to [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The local sleeve files are unchanged. The media UI crops them for individual tiles and uses tinted, blurred copies for the player backdrop.

| Recording on Free Music Archive | Album art on Bandcamp | Local stem |
| --- | --- | --- |
| [Night Life](https://freemusicarchive.org/music/holiznacc0/waves-of-nostalgia-2/night-life/) | [Waves Of Nostalgia Part 2](https://holiznacc0.bandcamp.com/album/waves-of-nostalgia-part-2) | night |
| [Still Life (Lofi, Chill, Nostalgic)](https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/still-life-lofi-chill-nostalgic/) | [Public Domain Lo-Fi](https://holiznacc0.bandcamp.com/album/public-domain-lo-fi) | still |
| [Retro Synths](https://freemusicarchive.org/music/holiznacc0/power-pop/retro-synths/) | [Power Pop!](https://holiznacc0.bandcamp.com/album/power-pop) | pop |

### Interface photography and controls

The Scott Buckley tracks have custom concept sleeves for this project. The three sleeve photographs, four mode cards and the climate card draw from the seven sources below, under the [Unsplash License](https://unsplash.com/license). The local images use Unsplash's size and compression parameters. Framing, tints and blur are computed at display time. Photography appears in the HMI and the focused interface surround. The 3D environments, vehicle and interior monitor are rendered from geometry.

| Interface use | Photograph |
| --- | --- |
| Dune | [Sunrise](https://images.unsplash.com/photo-1500534623283-312aade485b7?w=960&q=86&fit=crop&auto=format) |
| Grove | [Forest](https://images.unsplash.com/photo-1473448912268-2022ce9509d8?w=960&q=86&fit=crop&auto=format) |
| Iris | [Mountains at night](https://images.unsplash.com/photo-1519681393784-d120267933ba?w=960&q=86&fit=crop&auto=format) |
| Ember and Machina | [Canyon road](https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=960&q=86&fit=crop&auto=format) |
| Solstice | [Mountain lake](https://images.unsplash.com/photo-1493246507139-91e8fad9978e?w=960&q=86&fit=crop&auto=format) |
| Signal to Noise | [Neon street](https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=960&q=86&fit=crop&auto=format) |
| Climate | [Landscape](https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?w=960&q=86&fit=crop&auto=format) |

The [automotive icon set](icons/auto/ATTRIBUTION.md) contains 81 SVGs from [Material Design Icons](https://pictogrammers.com/library/mdi/) by Pictogrammers contributors, version 7.4.47. See [Apache License 2.0](icons/auto/LICENSE) and the linked table for individual author credits and modifications. Transport and secondary commands also use Phosphor icons as specified below.

## Asset register

The original Khronos hero vehicle, Pexels film, photographic backdrops, HDRIs, Kenney sets and archived recordings are historical references. They do not load in this version. Earlier car visuals appear only in the side-by-side study. The material, font, icon, pedestrian and map credits apply where listed above.

## Archived showroom hero vehicle

- **Car Concept**
- Model and textures by Eric Chadwick, Darmstadt Graphics Group GmbH
- Source: https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept
- License: CC BY 4.0 International
- Local optimization: geometry compressed with Draco and embedded textures
  transcoded to WebP at quality 95 using glTF Transform 4.4.2; mesh hierarchy,
  interior, material extensions and 162K-vertex source detail preserved
- Presentation adaptation: Khronos/3D Commerce marks and license plate hidden;
  paint, glass, lighting and turntable direction re-authored for ID.AURA

## Intro and Autonomous concept film

- **High-Speed Night Drive Through Urban Tunnel**
- Video by とら にい on Pexels
- Source: https://www.pexels.com/video/high-speed-night-drive-through-urban-tunnel-31196472/
- License: Pexels License
- Local edit: nine-second H.264 loop, color graded for ID.AURA, with source
  audio and metadata removed

## Showroom exhibition wall

- **An expansive indoor stage with dramatic lighting setup**
- Photo by Dawn Lio on Pexels
- Source: https://www.pexels.com/photo/stage-with-lightings-2177813/
- License: Pexels License

## Cluster road world

- **Driving through city tunnel at night with GPS**
- Photo by Allen Boguslavsky on Pexels
- Source: https://www.pexels.com/photo/driving-through-city-tunnel-at-night-with-gps-32560104/
- License: Pexels License

## Showroom floor

- **Painted Concrete 02**
- Material by Rob Tuytel on Poly Haven
- Source: https://polyhaven.com/a/painted_concrete_02
- License: CC0

## Autonomous city

- **City Kit (Commercial), version 2.1**
- Models by Kenney
- Source: https://kenney.nl/assets/city-kit-commercial
- License: CC0 (see `models/city/License.txt`)

## Autonomous ambient traffic

- **Car Kit, version 3.1**
- Sedan, hatchback, SUV and van models by Kenney
- Source: https://kenney.nl/assets/car-kit
- License: CC0 (see `models/traffic/License.txt`)

## Autonomous pedestrian

- **CZ casual avatar / canonical 53-bone rig**
- Rigged Avaturn character distributed by three-ws
- Source: https://huggingface.co/three-ws/avatars/blob/main/cz.glb
- License: MIT (see `models/pedestrian/LICENSE.txt`)

## Interface iconography

- **Phosphor Icons**
- Source: https://github.com/phosphor-icons/core
- Pinned revision: `2b75f3ad12b420c9504ef05df8d2564a28f8500e`
- License: MIT (see `icons/phosphor/LICENSE`)
- Expanded from 15 to 59 icons for Cluster/Console instrument, nav, climate and media glyphs.

## Console / Cluster studio & environment lighting

- **Studio Small 09**
- HDRI by Greg Zaal on Poly Haven
- Source: https://polyhaven.com/a/studio_small_09
- License: CC0

- **Hansaplatz**
- HDRI by Andreas Mischok on Poly Haven
- Source: https://polyhaven.com/a/hansaplatz
- License: CC0

## Console / digital twin interior materials

- **Metal 009** (brushed steel — trim, bezels)
- **Leather 039** (suede — Alcantara-style cabin surfaces)
- **Fabric 004** (carbon fibre weave — GT mode accents)
- Materials by ambientCG
- Source: https://ambientcg.com/view?id=Metal009, https://ambientcg.com/view?id=Leather039, https://ambientcg.com/view?id=Fabric004
- License: CC0

## Typography (self-hosted, no Google Fonts runtime dependency)

- **Manrope** — UI typeface. Source: https://fonts.google.com/specimen/Manrope. License: OFL.
- **Sometype Mono** — data/numeric typeface. Source: https://fonts.google.com/specimen/Sometype+Mono. License: OFL.
- **Chakra Petch** — geometric/technical accents. Source: https://fonts.google.com/specimen/Chakra+Petch. License: OFL.
- **Technor** — wide technical display face for numerals/brand (replaces Michroma). Source: https://www.fontshare.com/fonts/technor. License: Fontshare Free Font License (free for commercial use).
- All woff2 files fetched once and vendored under `assets/fonts/`; no runtime requests to fonts.googleapis.com / fonts.gstatic.com.

## Console — Wolfsburg map

- **Map data**: © OpenStreetMap contributors, available under the Open Database License (ODbL). https://www.openstreetmap.org/copyright
- **Tileset schema/style**: produced work is styled per the OpenMapTiles schema (CC-BY 4.0) — https://github.com/openmaptiles/openmaptiles — on-map credit "© OpenMapTiles © OpenStreetMap contributors" is rendered in the Console map corner.
- **Tileset build**: Planetiler (Apache-2.0) — https://github.com/onthegomap/planetiler
- **Base OSM extract**: Geofabrik Niedersachsen — https://download.geofabrik.de/europe/germany/niedersachsen.html
- **Map rendering**: MapLibre GL JS (BSD-3-Clause) — https://github.com/maplibre/maplibre-gl-js
- **Tile transport**: PMTiles / pmtiles JS (BSD-3-Clause) — https://github.com/protomaps/PMTiles
- **Decompression dependency**: fflate (MIT) — https://github.com/101arrowz/fflate — required by pmtiles JS for gzip-compressed tile entries, vendored at `vendor/fflate.js`.
- **Route**: one real driving route (Allersee → Autostadt) computed once via the OSRM demo routing API (https://router.project-osrm.org) and baked to `assets/map/route-wolfsburg.geojson` / `route-maneuvers.json`. Routing data derived from OpenStreetMap (ODbL).
- **Points of interest & landmarks**: charging stations, fuel, parking, museums/attractions (`assets/map/pois.geojson`) and building footprints for VW Kraftwerk chimneys, Autostadt pavilions, Phaeno and Volkswagen Arena (`assets/map/landmarks.geojson`), queried once via the Overpass API (https://overpass-api.de) from OpenStreetMap data (ODbL). Real OSM `height` tags on the Kraftwerk chimneys drive the 3D massing extrusion on the map — not a modeled/decorative asset.

## Free-cut display and driver assistance

The ID.AURA concept retains its own car, interface assets and audio library. The display proportions, information layout and split-screen behaviour reference the [BMW i3 Neue Klasse](https://www.press.bmwgroup.com/usa/article/detail/T0456286EN_US/the-new-bmw-i3-second-model-of-the-neue-klasse) and [BMW iX3 driving assistance display](https://www.bmwgroup.com/en/news/general/2025/dcas-approval.html). The comparison images are local renders of the ID.AURA prototype. No BMW press images, vehicle models or application code ship with it.

The three-zone arrangement of the windscreen readouts is informed by the [Xiaomi YU7](https://www.xiaomiev.com/yu7). The route graphic uses the local street polygons and the simulation’s own route. The reference photographs are excluded from the prototype and its archive.

The Blender master provides the base cabin. The [centre glass and housing](../js/freecut.js), [dual-zone temperature rockers](../js/thermals.js) and [curved instrument glass](../js/skyglass.js) are original 3D parts assembled at runtime by [vehicle.js](../js/vehicle.js). [horizon.js](../js/horizon.js) draws the live instruments on the curved mesh. [assist-view.js](../js/assist-view.js) draws a second live 3D view using the local route and simulated actors. The pedestrian glyph is drawn in [displays.js](../js/displays.js). The assistance and charging displays show simulated data only.
