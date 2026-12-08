import React from "react";
import { Composition, Still } from "remotion";
import "./font";
import { Preview3D } from "./stills/Preview3D";
import { SceneStill } from "./stills/SceneStill";
import { MascotVariantStill, MascotCompare, DecorStill } from "./stills/StyleStills";
import { ProfilePic, FacebookCover, YoutubeBanner } from "./stills/BrandStills";
import { StoryVideo, type StoryProps } from "./StoryVideo";

export const FPS = 30;

/** Props d'exemple (studio uniquement) : le rendu réel passe les props de out/<id>/props.json. */
const SAMPLE: StoryProps = {
  id: "demo", audience: "particular", ficha: "RES022",
  scene: { building: "casa", variant: 0, sky: "despejado", ground: "cesped", seed: 1 },
  work: { kind: "aislamiento", at: 3, segEnd: 9 },
  segments: [{ beat: "hook", mascot: "pointe", start: 0, end: 10, cards: [] }],
  words: [], audioSrc: "runtime/demo.mp3",
  cta: { id: "comenta-privado", kind: "comment", start: 10, end: 14.5, key: 10.9 }, ctaWords: [], totalDuration: 15,
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="StoryVideo" component={StoryVideo} width={1080} height={1920} fps={FPS} durationInFrames={450} defaultProps={SAMPLE}
      calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil(props.totalDuration * FPS) })} />
    <Still id="ProfilePic" component={ProfilePic} width={1080} height={1080} />
    <Still id="FacebookCover" component={FacebookCover} width={1640} height={856} />
    <Still id="YoutubeBanner" component={YoutubeBanner} width={2560} height={1440} />
    <Still id="MascotA" component={MascotVariantStill} width={1080} height={1350} defaultProps={{ variant: "A" as const }} />
    <Still id="MascotB" component={MascotVariantStill} width={1080} height={1350} defaultProps={{ variant: "B" as const }} />
    <Still id="MascotC" component={MascotVariantStill} width={1080} height={1350} defaultProps={{ variant: "C" as const }} />
    <Still id="MascotCompare" component={MascotCompare} width={1920} height={1080} />
    <Still id="DecorNave" component={DecorStill} width={1080} height={1920} defaultProps={{ variant: "A" as const }} />
    <Composition id="Preview3D" component={Preview3D} width={1080} height={1920} fps={FPS} durationInFrames={300} />
    <Still id="SceneStill" component={SceneStill} width={1080} height={1920} defaultProps={{ scene: { building: "casa" as const, variant: 0, sky: "despejado" as const, ground: "cesped" as const, seed: 1 } }} />
  </>
);
