// Test states with invented names, and a stand-in for Home Assistant's `hass`.

import { vi } from "vitest";
import type { HassEntity, HomeAssistant, SquareButtonCardConfig } from "../src/types";

export function entity(
  entity_id: string,
  state: string,
  attributes: HassEntity["attributes"] = {},
): HassEntity {
  return { entity_id, state, attributes };
}

/** Home Assistant's state text, simplified: "not_home" becomes "Not home". */
export function formatState(stateObj: HassEntity, state?: string): string {
  const text = (state ?? stateObj.state).replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function makeHass(entities: HassEntity[] = [], language = "en"): HomeAssistant {
  return {
    states: Object.fromEntries(entities.map((item) => [item.entity_id, item])),
    formatEntityState: formatState,
    language,
    config: { version: "2026.12.2" },
    user: { id: "user-1" },
    localize: (key: string) => key,
    callService: vi.fn(() => Promise.resolve()),
  };
}

/** A new hass with some states replaced, as Home Assistant hands it over. */
export function withStates(hass: HomeAssistant, ...entities: HassEntity[]): HomeAssistant {
  return {
    ...hass,
    states: {
      ...hass.states,
      ...Object.fromEntries(entities.map((item) => [item.entity_id, item])),
    },
  };
}

export const card = (config: Partial<SquareButtonCardConfig>): SquareButtonCardConfig => ({
  type: "custom:square-button-card",
  ...config,
});

// The fixtures of the inventory (spec 2.4).
export const SOFA_ON = entity("light.sofa", "on", {
  friendly_name: "Sofa",
  supported_color_modes: ["brightness"],
  brightness: 128,
});
export const SOFA_OFF = entity("light.sofa", "off", {
  friendly_name: "Sofa",
  supported_color_modes: ["brightness"],
});
export const PLAIN_LAMP = entity("light.plain", "on", {
  friendly_name: "Plain",
  supported_color_modes: ["onoff"],
});
export const GUEST = entity("input_boolean.guest", "off", { friendly_name: "Guest mode" });
export const ALARM_FLAG = entity("input_boolean.window_alarm", "on", {
  friendly_name: "Window alarm",
});
export const CHIME = entity("button.chime", "unknown", { friendly_name: "Chime" });
export const EVENING = entity("scene.evening", "2026-12-20T18:00:00+00:00", {
  friendly_name: "Evening",
});
export const MOVIE = entity("script.movie", "off", { friendly_name: "Movie" });
export const ALEX = entity("person.alex", "home", {
  friendly_name: "Alex",
  entity_picture: "/api/image/alex.png",
});
export const ROBIN = entity("person.robin", "not_home", { friendly_name: "Robin" });
export const PURIFIER = entity("fan.purifier", "on", {
  friendly_name: "Purifier",
  preset_mode: "speed_2",
});
export const HUMIDIFIER = entity("humidifier.purifier", "on", { action: "humidifying" });
export const VACUUM = entity("vacuum.robo", "cleaning", { friendly_name: "Robo" });
export const CLIMATE = entity("climate.car", "heat_cool", { friendly_name: "Car" });
export const TV = entity("media_player.tv", "on", { source: "Streaming A" });
export const AMP = entity("media_player.amp", "on", { source: "TV" });
export const PAUSE_IDLE = entity("timer.pause", "idle", {
  friendly_name: "Pause",
  duration: "0:10:00",
});
/** A media player that plays, with cover art, and can pause (features PAUSE and PLAY). */
export const WALKMAN = entity("media_player.walkman", "playing", {
  friendly_name: "Walkman",
  supported_features: 16385,
  entity_picture: "/api/media_player_proxy/media_player.walkman?token=t1&cache=c1",
});
/** A slot of a 3D printer's AMS, as the Bambu Lab integration describes it. Invented ids. */
export const SPOOL = entity("sensor.workshop_ams_slot_1", "Bambu PLA Matte", {
  friendly_name: "Workshop AMS Slot 1",
  slot: 1,
  active: false,
  color: "#042F56FF",
  color_name: "Dark Blue",
  cols: [],
  empty: false,
  filament_id: "GFA01",
  name: "Bambu PLA Matte",
  remain: 68,
  remain_enabled: true,
  tray_uuid: "00000000000000000000000000000001",
  type: "PLA",
  icon: "mdi:printer-3d-nozzle",
});
/** A camera that streams; its picture is Home Assistant's still image address. */
export const PORCH_CAM = entity("camera.porch", "streaming", {
  friendly_name: "Porch",
  entity_picture: "/api/camera_proxy/camera.porch?token=t1",
});
