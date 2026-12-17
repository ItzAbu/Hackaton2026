import type { ComponentType } from "react";
import type { PanelTheme } from "../../contracts";
import type { FrameProps } from "./common";
import { ConsoleFrame } from "./ConsoleFrame";
import { DefaultFrame } from "./DefaultFrame";
import { MonitorFrame } from "./MonitorFrame";
import { PaperFrame } from "./PaperFrame";
import { WhiteboardFrame } from "./WhiteboardFrame";

export type { FrameProps } from "./common";

export const FRAMES: Record<PanelTheme, ComponentType<FrameProps>> = {
  whiteboard: WhiteboardFrame,
  paper: PaperFrame,
  monitor: MonitorFrame,
  console: ConsoleFrame,
  default: DefaultFrame,
  // provvisori: le cornici dell'elettricista arrivano con il prossimo task
  panel: DefaultFrame,
  workbench: DefaultFrame,
  blueprint: DefaultFrame,
};
