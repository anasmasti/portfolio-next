import type { Expedition } from "../skills/useExpedition";
import type { Relay } from "../contact/useRelay";
import type { Destination } from "../../lib/destinations";
import type { World } from "../../lib/catalog/world";
export type Coordinates = [number, number, number];
export type UniverseProps = {
  expedition?: Expedition;
  relay?: Relay;
  direct?: boolean;
  returning?: boolean;
  focus: World | null;
  onFocus: (world: World) => void;
  onOpen: (destination: Destination) => void;
  onReady: () => void;
  active: boolean;
  motion: boolean;
  destination: Destination | null;
};
