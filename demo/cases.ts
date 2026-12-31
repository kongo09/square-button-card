// The entities and cards of the preview page (demo/) and the public demo
// (site/). Invented names only. Times are relative to the moment the page
// loads, so the timer ring is always somewhere in the middle.

export interface DemoEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

export interface DemoCase {
  caption: string;
  config: Record<string, unknown>;
}

const AVATAR =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#7e57c2"/><circle cx="20" cy="15" r="7" fill="#fff"/><path d="M6 36c2-8 8-11 14-11s12 3 14 11z" fill="#fff"/></svg>',
  );

/** Invented pictures: an album cover and the view of a camera, drawn here. */
const svgPicture = (body: string) =>
  "data:image/svg+xml," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`);

const ALBUM = svgPicture(
  '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7043"/><stop offset="1" stop-color="#5e35b1"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="50" r="26" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/><circle cx="50" cy="50" r="6" fill="#fff" opacity=".8"/>',
);

const DRIVEWAY = svgPicture(
  '<rect width="100" height="60" fill="#90caf9"/><rect y="60" width="100" height="40" fill="#81c784"/><path d="M38 100 L48 60 H52 L62 100 Z" fill="#9e9e9e"/><rect x="62" y="34" width="26" height="26" fill="#efebe9"/><path d="M58 36 L75 22 L92 36 Z" fill="#8d6e63"/><rect x="71" y="46" width="8" height="14" fill="#6d4c41"/>',
);

/** The preview of a 3D print: a black boat, transparent around it. */
const PRINT = svgPicture(
  '<path d="M12 60 H88 L76 84 H24 Z" fill="#1b1b1d"/><rect x="38" y="34" width="26" height="24" fill="#29292c"/><rect x="43" y="40" width="16" height="10" fill="#101011"/><rect x="34" y="28" width="34" height="6" fill="#1b1b1d"/><rect x="66" y="44" width="8" height="16" fill="#232326"/>',
);

const DIMMABLE = { supported_color_modes: ["brightness"], color_mode: "brightness" };

/** A slot of a 3D printer's AMS, as the Bambu Lab custom integration describes it. */
const spool = (slot: number, color: string, colorName: string, name: string, remain: number) => ({
  entity_id: `sensor.printer_ams_slot_${String(slot)}`,
  state: name,
  attributes: {
    friendly_name: `Printer AMS slot ${String(slot)}`,
    icon: "mdi:printer-3d-nozzle",
    slot,
    active: false,
    color,
    color_name: colorName,
    cols: [] as string[],
    empty: false,
    filament_id: `GF0${String(slot)}`,
    name,
    remain,
    remain_enabled: true,
    tray_uuid: `0000000000000000000000000000000${String(slot)}`,
    type: "PLA",
  },
});

export function demoEntities(now = Date.now()): DemoEntity[] {
  const at = (minutes: number) => new Date(now + minutes * 60000).toISOString();
  return [
    {
      entity_id: "light.ceiling",
      state: "on",
      attributes: { friendly_name: "Ceiling", brightness: 180, ...DIMMABLE },
    },
    {
      entity_id: "light.reading",
      state: "off",
      attributes: { friendly_name: "Reading", ...DIMMABLE },
    },
    {
      entity_id: "light.desk",
      state: "on",
      attributes: { friendly_name: "Desk", brightness: 77, ...DIMMABLE },
    },
    {
      entity_id: "light.porch",
      state: "on",
      attributes: { friendly_name: "Porch", supported_color_modes: ["onoff"], color_mode: "onoff" },
    },
    { entity_id: "light.garden", state: "unavailable", attributes: { friendly_name: "Garden" } },
    { entity_id: "switch.stars", state: "on", attributes: { friendly_name: "Stars" } },
    {
      entity_id: "input_boolean.guests",
      state: "off",
      attributes: { friendly_name: "Guests", icon: "mdi:account-multiple" },
    },
    {
      entity_id: "input_boolean.window_alarm",
      state: "on",
      attributes: { friendly_name: "Window", icon: "mdi:window-open-variant" },
    },
    {
      entity_id: "input_boolean.door_alarm",
      state: "off",
      attributes: { friendly_name: "Door", icon: "mdi:door" },
    },
    {
      entity_id: "timer.pause",
      state: "active",
      attributes: {
        friendly_name: "Pause",
        duration: "0:10:00",
        finishes_at: at(6.5),
        remaining: "0:10:00",
      },
    },
    {
      entity_id: "timer.tea",
      state: "paused",
      attributes: { friendly_name: "Tea", duration: "0:05:00", remaining: "0:01:40" },
    },
    {
      entity_id: "timer.oven",
      state: "idle",
      attributes: { friendly_name: "Oven", duration: "0:30:00", icon: "mdi:stove" },
    },
    {
      entity_id: "person.alex",
      state: "home",
      attributes: { friendly_name: "Alex", entity_picture: AVATAR },
    },
    { entity_id: "person.robin", state: "not_home", attributes: { friendly_name: "Robin" } },
    {
      entity_id: "scene.evening",
      state: "2026-12-20T18:00:00+00:00",
      attributes: { friendly_name: "Evening", icon: "mdi:weather-sunset" },
    },
    {
      entity_id: "script.movie",
      state: "off",
      attributes: { friendly_name: "Movie", icon: "mdi:movie-open" },
    },
    {
      entity_id: "button.chime",
      state: "unknown",
      attributes: { friendly_name: "Chime", icon: "mdi:bell-ring" },
    },
    {
      entity_id: "fan.purifier",
      state: "on",
      attributes: {
        friendly_name: "Purifier",
        preset_mode: "speed_2",
        preset_modes: ["speed_1", "speed_2", "speed_3", "auto"],
        supported_features: 8,
      },
    },
    {
      entity_id: "fan.bedroom",
      state: "off",
      attributes: {
        friendly_name: "Bedroom purifier",
        preset_mode: null,
        preset_modes: ["speed_1", "auto"],
        supported_features: 8,
      },
    },
    { entity_id: "vacuum.robo", state: "cleaning", attributes: { friendly_name: "Robo" } },
    {
      entity_id: "media_player.tv",
      state: "on",
      attributes: {
        friendly_name: "TV",
        source: "Streaming A",
        source_list: ["Live TV", "Streaming A"],
      },
    },
    {
      entity_id: "media_player.kitchen",
      state: "playing",
      attributes: {
        friendly_name: "Kitchen",
        // PAUSE and PLAY.
        supported_features: 16385,
        media_title: "Morning",
        entity_picture: ALBUM,
      },
    },
    {
      entity_id: "camera.driveway",
      state: "streaming",
      attributes: { friendly_name: "Driveway", entity_picture: DRIVEWAY },
    },
    (() => {
      const inUse = spool(1, "#042F56FF", "Dark Blue", "Bambu PLA Matte", 68);
      return { ...inUse, attributes: { ...inUse.attributes, active: true } };
    })(),
    spool(2, "#8E9089FF", "Gray", "Bambu PLA Basic", 5),
    spool(3, "#FFFFFFFF", "Jade White", "Bambu PLA Basic", 27),
    (() => {
      const dual = spool(4, "#FF6F00FF", "Sunset", "Bambu PLA Silk Multi-Color", 81);
      return { ...dual, attributes: { ...dual.attributes, cols: ["#FF6F00FF", "#7B1FA2FF"] } };
    })(),
    {
      entity_id: "sensor.outside_temperature",
      state: "15.6",
      attributes: {
        friendly_name: "Outside",
        unit_of_measurement: "°C",
        device_class: "temperature",
        state_class: "measurement",
      },
    },
    {
      entity_id: "sensor.phone_battery",
      state: "42",
      attributes: {
        friendly_name: "Phone battery",
        unit_of_measurement: "%",
        device_class: "battery",
        state_class: "measurement",
      },
    },
    {
      entity_id: "binary_sensor.phone_charging",
      state: "on",
      attributes: { friendly_name: "Phone charging", device_class: "battery_charging" },
    },
    // A spool as Spoolman's integration describes it: other attributes than Bambu Lab's.
    {
      entity_id: "sensor.spoolman_spool_3",
      state: "750",
      attributes: {
        friendly_name: "Spoolman spool 3",
        icon: "mdi:printer-3d-nozzle",
        unit_of_measurement: "g",
        filament_name: "Galaxy Black",
        material: "PETG",
        filament_color_hex: "2B2D42",
        remaining_weight: 750,
        initial_weight: 1000,
      },
    },
    {
      entity_id: "light.lounge",
      state: "on",
      attributes: {
        friendly_name: "Lounge",
        brightness: 200,
        supported_color_modes: ["hs"],
        color_mode: "hs",
        hs_color: [14, 74],
        rgb_color: [255, 112, 67],
      },
    },
    {
      entity_id: "switch.driveway_camera",
      state: "on",
      attributes: { friendly_name: "Driveway camera" },
    },
  ];
}

const card = (config: Record<string, unknown>) => ({
  type: "custom:square-button-card",
  ...config,
});

export const DEMO_CASES: DemoCase[] = [
  {
    caption: "Dimmable light, on (hold: brightness)",
    config: card({ entity: "light.ceiling", icon: "kongo09:ceiling-light" }),
  },
  { caption: "Light, off", config: card({ entity: "light.reading", icon: "kongo09:desk-light" }) },
  {
    caption: "Light, one-colour icon",
    config: card({ entity: "light.desk", icon: "mdi:desk-lamp" }),
  },
  {
    caption: "Light without brightness",
    config: card({ entity: "light.porch", icon: "kongo09:wall-light" }),
  },
  { caption: "Unavailable", config: card({ entity: "light.garden", icon: "kongo09:spot-light" }) },
  { caption: "Switch", config: card({ entity: "switch.stars", icon: "mdi:star-four-points" }) },
  { caption: "Toggle, off", config: card({ entity: "input_boolean.guests" }) },
  {
    caption: "Alarm flag, on",
    config: card({ entity: "input_boolean.window_alarm", variant: "alarm" }),
  },
  {
    caption: "Alarm flag, off",
    config: card({ entity: "input_boolean.door_alarm", variant: "alarm" }),
  },
  { caption: "Timer, running", config: card({ entity: "timer.pause" }) },
  { caption: "Timer, paused", config: card({ entity: "timer.tea" }) },
  { caption: "Timer, idle", config: card({ entity: "timer.oven" }) },
  { caption: "Person, home", config: card({ entity: "person.alex" }) },
  { caption: "Person, away", config: card({ entity: "person.robin" }) },
  { caption: "Scene", config: card({ entity: "scene.evening", variant: "neutral" }) },
  { caption: "Script", config: card({ entity: "script.movie", variant: "neutral" }) },
  { caption: "Push button", config: card({ entity: "button.chime" }) },
  {
    caption: "App launcher, active",
    config: card({
      name: "Streaming A",
      icon: "mdi:television-play",
      tap_action: { action: "none" },
      active: [{ entity: "media_player.tv", attribute: "source", state: "Streaming A" }],
    }),
  },
  {
    caption: "Navigation",
    config: card({
      name: "Remote",
      icon: "mdi:remote-tv",
      variant: "neutral",
      tap_action: { action: "navigate", navigation_path: "#" },
    }),
  },
  {
    caption: "Fan: icon and spin by preset",
    config: card({
      entity: "fan.purifier",
      name: "Fan",
      icon: "mdi:fan",
      icons: [{ attribute: "preset_mode", state: "auto", icon: "mdi:fan-auto" }],
      icon_spin: [
        { attribute: "preset_mode", state: "speed_1", duration: "6s" },
        { attribute: "preset_mode", state: "speed_2", duration: "2s" },
        { attribute: "preset_mode", state: "speed_3", duration: "0.5s" },
      ],
    }),
  },
  {
    caption: "Greyed out while the purifier is off",
    config: card({
      entity: "fan.bedroom",
      name: "Mode",
      icon: "mdi:fan",
      disabled_when: [{ state_not: "on" }],
    }),
  },
  {
    caption: "Vacuum: state as name, icon by state",
    config: card({
      entity: "vacuum.robo",
      show_state: true,
      icon: "mdi:play",
      icons: [{ state: "cleaning", icon: "mdi:stop" }],
    }),
  },
  {
    caption: "Style: active icon when on",
    config: card({ entity: "light.desk", icon: "kongo09:desk-light", variant: "icon" }),
  },
  { caption: "Blank space: a gap", config: card({ blank: true }) },
  { caption: "Media player, playing", config: card({ entity: "media_player.kitchen" }) },
  { caption: "Camera", config: card({ entity: "camera.driveway" }) },
  {
    caption: "Filament (Bambu Lab), in use: the ring blinks",
    config: card({ entity: "sensor.printer_ams_slot_1" }),
  },
  {
    caption: "Filament: black text on grey",
    config: card({ entity: "sensor.printer_ams_slot_2" }),
  },
  { caption: "Filament, white", config: card({ entity: "sensor.printer_ams_slot_3" }) },
  {
    caption: "Filament of two colours, outlined text",
    config: card({ entity: "sensor.printer_ams_slot_4" }),
  },
  {
    caption: "Sensor: its state above the name",
    config: card({ entity: "sensor.outside_temperature" }),
  },
  {
    caption: "Battery: a ring, blinking while it charges",
    config: card({
      entity: "sensor.phone_battery",
      name: "Phone",
      ring: { value: { entity: "sensor.phone_battery" } },
      blink: [{ entity: "binary_sensor.phone_charging", state: "on" }],
    }),
  },
  {
    caption: "Spool (Spoolman): colour and ring from attributes",
    config: card({
      entity: "sensor.spoolman_spool_3",
      name: { attribute: "filament_name" },
      label: { attribute: "material" },
      background: { color: { attribute: "filament_color_hex" } },
      ring: {
        value: { attribute: "remaining_weight" },
        max: { attribute: "initial_weight" },
        text: "percent",
      },
    }),
  },
  {
    caption: "Background: a light in its own colour",
    config: card({ entity: "light.lounge", background: { color: { attribute: "rgb_color" } } }),
  },
  {
    caption: "Background: a camera on its switch",
    config: card({
      entity: "switch.driveway_camera",
      name: "Driveway",
      background: { camera: "camera.driveway" },
    }),
  },
  {
    caption: "Background: a picture, grey while off",
    config: card({
      entity: "input_boolean.guests",
      background: { picture: { entity: "media_player.kitchen" } },
    }),
  },
  {
    caption: "Background: a transparent picture, with a backdrop",
    config: card({
      name: "Boat",
      variant: "neutral",
      background: { picture: PRINT, backdrop: "auto" },
      tap_action: { action: "none" },
    }),
  },
  {
    caption: "Background: a colour of your own",
    config: card({
      name: "Party",
      icon: "mdi:party-popper",
      variant: "neutral",
      background: { color: "deep-purple" },
      tap_action: { action: "none" },
    }),
  },
  {
    caption: "Icon at the top right",
    config: card({ entity: "light.desk", icon: "mdi:desk-lamp", icon_position: "right" }),
  },
  {
    caption: "A ring at the top right",
    config: card({ entity: "timer.tea", icon_position: "right" }),
  },
  { caption: "Entity not found", config: card({ entity: "light.gone" }) },
];
