import type { ComponentType } from "react";
import type { PanelTheme } from "../../contracts";
import type { FrameProps } from "./common";
import { BlueprintFrame } from "./BlueprintFrame";
import { ConsoleFrame } from "./ConsoleFrame";
import { DefaultFrame } from "./DefaultFrame";
import { MonitorFrame } from "./MonitorFrame";
import { PanelFrame } from "./PanelFrame";
import { PaperFrame } from "./PaperFrame";
import { WhiteboardFrame } from "./WhiteboardFrame";
import { WorkbenchFrame } from "./WorkbenchFrame";

export type { FrameProps } from "./common";

export const FRAMES: Record<PanelTheme, ComponentType<FrameProps>> = {
  whiteboard: WhiteboardFrame,
  paper: PaperFrame,
  monitor: MonitorFrame,
  console: ConsoleFrame,
  default: DefaultFrame,
  panel: PanelFrame,
  workbench: WorkbenchFrame,
  blueprint: BlueprintFrame,
};
