import React from "react";
import { C, P, Circ, Ell, Rect, PaperDefs, zig } from "../paper/Paper";

/**
 * Décor « nave industrial » (atelier / usine) en papier découpé, 1080×1920.
 * 4 calques indépendants pour la parallaxe : ciel (0,15), collines (0,35), bâtiment (0,7), premier plan (1).
 * `t` (0..1) fait glisser les calques ; `lamps` (0..1) allume les LED une à une ; `pop` (0..1) déplie le bâtiment.
 */
export const Nave: React.FC<{ t?: number; lamps?: number; pop?: number }> = ({ t = 0, lamps = 1, pop = 1 }) => {
  const shift = (k: number) => `translate(${-t * 120 * k} 0)`;
  const lampOn = (i: number) => Math.max(0, Math.min(1, lamps * 3 - i));
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <PaperDefs />
      {/* Calque 0 : ciel */}
      <Rect x={-200} y={0} w={1480} h={1920} fill={C.skyLight} sh={0} />
      <g transform={shift(0.15)}>
        <g filter="url(#sh2)">
          {Array.from({ length: 12 }).map((_, i) => (
            <path key={i} d="M0,-118 L13,-150 L26,-118Z" fill={C.bulb} transform={`translate(860 300) rotate(${i * 30}) translate(-13 0)`} />
          ))}
        </g>
        <Circ cx={860} cy={300} r={100} fill={C.bulb} sh={2} />
        {[[180, 360, 1], [620, 210, 0.8], [1060, 520, 0.9]].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <P d="M-150,40 q0,-50 60,-50 q10,-60 80,-60 q60,0 76,50 q60,-6 70,40 q8,20 -6,20 h-266 q-14,0 -14,0Z" fill={C.paper} sh={2} />
          </g>
        ))}
      </g>
      {/* Calque 1 : collines */}
      <g transform={shift(0.35)}>
        <P d={`M-200,1080 ${zig(-200, 1400, 820, 26, 22, 3)} L1400,1080Z`} fill={C.greenLight} sh={2} />
        <P d={`M-200,1140 Q200,860 620,980 T1400,900 L1400,1140Z`} fill={C.green} sh={2} />
      </g>
      {/* Calque 2 : la nave (se déplie comme un pop-up depuis le sol) */}
      <g transform={shift(0.7)}><g style={{ transform: `scaleY(${pop})`, transformOrigin: "540px 1300px", transformBox: "view-box" }}>
        {/* Toit en dents de scie avec verrières */}
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <P d={`M${130 + i * 205},760 L${130 + i * 205 + 205},640 L${130 + i * 205 + 205},760Z`} fill="#6f8a7a" sh={2} />
            <P d={`M${130 + i * 205 + 175},676 L${130 + i * 205 + 200},662 L${130 + i * 205 + 200},756 L${130 + i * 205 + 175},756Z`} fill={C.sky} sh={0} />
          </g>
        ))}
        {/* Façade en carton ondulé */}
        <Rect x={110} y={750} w={860} h={560} fill={C.kraftLight} tex="cardboard" sh={3} />
        <Rect x={110} y={750} w={860} h={30} fill={C.kraft} tex="kraft" sh={1} />
        {/* Fenêtres hautes */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Rect key={i} x={150 + i * 136} y={810} w={100} h={70} r={6} fill={C.sky} sh={1} />
        ))}
        {/* Grande porte ouverte : intérieur et LED suspendues */}
        <Rect x={360} y={930} w={420} h={380} fill="#5a4630" tex="kraft" sh={0} />
        {[0, 1, 2].map((i) => {
          const x = 430 + i * 140, on = lampOn(i);
          return (
            <g key={i}>
              {on > 0 && <ellipse cx={x} cy={1060} rx={120} ry={110} fill="url(#glow)" opacity={on} />}
              <path d={`M${x},930 v58`} stroke="#2a2622" strokeWidth={3} />
              <P d={`M${x - 46},1020 q46,-44 92,0Z`} fill="#9aa3a6" sh={1} />
              <Rect x={x - 40} y={1016} w={80} h={9} r={4} fill={on > 0.3 ? C.bulbLight : "#d8d2c6"} sh={0} tex="none" />
            </g>
          );
        })}
        {/* Montants de porte (rideau métallique relevé) */}
        <Rect x={340} y={910} w={460} h={30} fill="#8c9aa0" sh={2} />
        <Rect x={340} y={930} w={24} h={380} fill="#8c9aa0" sh={1} />
        <Rect x={776} y={930} w={24} h={380} fill="#8c9aa0" sh={1} />
        {/* Machine à l'intérieur */}
        <Rect x={470} y={1190} w={200} h={120} r={10} fill={C.skyDark} sh={2} />
        <Rect x={500} y={1210} w={60} h={40} r={4} fill={C.skyLight} sh={0} />
        <Circ cx={620} cy={1232} r={16} fill={C.bulb} sh={1} />
      </g></g>
      {/* Calque 3 : premier plan (sol kraft, palettes, cartons, plante) */}
      <g transform={shift(1)}>
        <P d={`M-200,1290 ${zig(-200, 1400, 1300, 10, 26, 7)} L1400,1920 L-200,1920Z`} fill={C.kraft} tex="kraft" sh={3} />
        <g transform="translate(760 1420)">
          <Rect x={0} y={90} w={250} h={18} fill={C.kraftDark} tex="kraft" sh={2} />
          <Rect x={10} y={108} w={30} h={18} fill={C.kraftDark} tex="kraft" sh={1} />
          <Rect x={110} y={108} w={30} h={18} fill={C.kraftDark} tex="kraft" sh={1} />
          <Rect x={210} y={108} w={30} h={18} fill={C.kraftDark} tex="kraft" sh={1} />
          <Rect x={10} y={-30} w={120} h={120} fill={C.kraftLight} tex="cardboard" sh={2} />
          <Rect x={130} y={0} w={110} h={90} fill={C.kraftLight} tex="cardboard" sh={2} />
          <Rect x={40} y={-110} w={90} h={80} fill={C.kraftLight} tex="cardboard" sh={2} />
          <Rect x={10} y={20} w={120} h={14} fill={C.kraft} tex="kraft" sh={0} />
          <Rect x={130} y={36} w={110} h={12} fill={C.kraft} tex="kraft" sh={0} />
        </g>
        <g transform="translate(980 1640)">
          <P d="M-40,0 h80 l-12,90 h-56Z" fill={C.alert} sh={2} />
          {[-40, -10, 20].map((a, i) => (
            <Ell key={i} cx={0} cy={-50} rx={22} ry={60} fill={i === 1 ? C.green : C.greenDark} sh={2} transform={`rotate(${a} 0 0)`} />
          ))}
        </g>
      </g>
    </svg>
  );
};
