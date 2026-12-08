import React from "react";
import { Still } from "remotion";
import "./font";
import { MascotVariantStill, MascotCompare, DecorStill } from "./stills/StyleStills";

export const FPS = 30;

export const RemotionRoot: React.FC = () => (
  <>
    <Still id="MascotA" component={MascotVariantStill} width={1080} height={1350} defaultProps={{ variant: "A" as const }} />
    <Still id="MascotB" component={MascotVariantStill} width={1080} height={1350} defaultProps={{ variant: "B" as const }} />
    <Still id="MascotC" component={MascotVariantStill} width={1080} height={1350} defaultProps={{ variant: "C" as const }} />
    <Still id="MascotCompare" component={MascotCompare} width={1920} height={1080} />
    <Still id="DecorNave" component={DecorStill} width={1080} height={1920} defaultProps={{ variant: "A" as const }} />
  </>
);
