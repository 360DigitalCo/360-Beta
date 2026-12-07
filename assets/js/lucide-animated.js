// Lucide Animated integration for the 360 Beta frontend.
// The icon geometry and interaction style are adapted from Lucide Animated
// (pqoqubbw/icons), distributed under the MIT license.
// React and Motion are loaded as pinned browser ESM dependencies. The rest
// of the site remains vanilla HTML/CSS/JS.

import React from "https://esm.sh/react@19.2.9";
import { createRoot } from "https://esm.sh/react-dom@19.2.9/client?deps=react@19.2.9";
import { motion } from "https://esm.sh/motion@13.1.1/react?deps=react@19.2.9,react-dom@19.2.9";

const h = React.createElement;
const P = (d, extra = {}) => ({ tag: "path", props: { d, ...extra } });
const C = (cx, cy, r, extra = {}) => ({ tag: "circle", props: { cx, cy, r, ...extra } });
const R = (x, y, width, height, extra = {}) => ({ tag: "rect", props: { x, y, width, height, ...extra } });
const L = (x1, y1, x2, y2, extra = {}) => ({ tag: "line", props: { x1, y1, x2, y2, ...extra } });
const PL = (points, extra = {}) => ({ tag: "polyline", props: { points, ...extra } });

const ICONS = {
  menu: [L(4, 6, 20, 6), L(4, 12, 20, 12), L(4, 18, 20, 18)],
  home: [
    P("M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"),
    P("M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8")
  ],
  search: [C(11, 11, 8), P("m21 21-4.3-4.3")],
  settings: [
    P("M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"),
    C(12, 12, 3)
  ],
  bell: [
    P("M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"),
    P("M10.3 21a1.94 1.94 0 0 0 3.4 0")
  ],
  moon: [P("M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z")],
  sun: [
    C(12, 12, 4),
    P("M12 2v2"),
    P("m19.07 4.93-1.41 1.41"),
    P("M20 12h2"),
    P("m17.66 17.66 1.41 1.41"),
    P("M12 20v2"),
    P("m6.34 17.66-1.41 1.41"),
    P("M2 12h2"),
    P("m4.93 4.93 1.41 1.41")
  ],
  "chevron-left": [P("m15 18-6-6 6-6")],
  "chevron-right": [P("m9 18 6-6-6-6")],
  "chevron-down": [P("m6 9 6 6 6-6")],
  "chevron-up": [P("m18 15-6-6-6 6")],
  "arrow-left": [P("m12 19-7-7 7-7"), P("M19 12H5")],
  "arrow-right": [P("M5 12h14"), P("m12 5 7 7-7 7")],
  "arrow-up-right": [P("M7 7H17"), P("M17 7V17"), P("M7 17L17 7")],
  x: [P("M18 6 6 18"), P("m6 6 12 12")],
  copy: [
    R(8, 8, 14, 14, { rx: 2, ry: 2 }),
    P("M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2")
  ],
  plus: [P("M5 12h14"), P("M12 5v14")],
  "message-circle": [P("M7.9 20A9 9 0 1 0 4 16.1L2 22Z")],
  "message-square": [P("M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z")],
  send: [
    P("M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"),
    P("m21.854 2.147-10.94 10.939")
  ],
  mic: [
    P("M12 19v3"),
    P("M19 10v2a7 7 0 0 1-14 0v-2"),
    R(9, 2, 6, 13, { rx: 3 })
  ],
  "mic-off": [
    P("M12 19v3"),
    P("M15 9.34V5a3 3 0 0 0-5.68-1.33"),
    P("M16.95 16.95A7 7 0 0 1 5 12v-2"),
    P("M18.89 13.23A7 7 0 0 0 19 12v-2"),
    P("M9 9v3a3 3 0 0 0 5.12 2.12"),
    P("m2 2 20 20")
  ],
  phone: [P("M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384")],
  "phone-off": [
    P("M10.1 13.9a14 14 0 0 0 3.732 2.668 1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2 18 18 0 0 1-12.728-5.272"),
    P("M22 2 2 22"),
    P("M4.76 13.582A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 .244.473")
  ],
  logout: [
    P("M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"),
    PL("16 17 21 12 16 7"),
    L(21, 12, 9, 12)
  ],
  login: [
    P("M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"),
    PL("10 17 15 12 10 7"),
    L(3, 12, 15, 12)
  ],
  download: [
    P("M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"),
    PL("7 10 12 15 17 10"),
    L(12, 15, 12, 3)
  ],
  upload: [
    P("M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"),
    PL("17 8 12 3 7 8"),
    L(12, 3, 12, 15)
  ],
  bookmark: [P("m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z")],
  "map-pin": [P("M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"), C(12, 10, 3)],
  "circle-help": [C(12, 12, 10), P("M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"), P("M12 17h.01")],
  "sliders-horizontal": [
    L(4, 6, 20, 6), L(4, 12, 20, 12), L(4, 18, 20, 18),
    C(9, 6, 2), C(15, 12, 2), C(11, 18, 2)
  ],
  check: [P("M4 12 9 17L20 6")],
  "circle-check": [C(12, 12, 10), P("m9 12 2 2 4-4")],
  "attach-file": [P("M6 7.90909V16C6 19.3137 8.68629 22 12 22V22C15.3137 22 18 19.3137 18 16V6C18 3.79086 16.2091 2 14 2V2C11.7909 2 10 3.79086 10 6V15.1818C10 16.2864 10.8954 17.1818 12 17.1818V17.1818C13.1046 17.1818 14 16.2864 14 15.1818V8")],
  users: [
    P("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"),
    C(9, 7, 4),
    P("M22 21v-2a4 4 0 0 0-3-3.87"),
    P("M16 3.13a4 4 0 0 1 0 7.75")
  ],
  user: [C(12, 8, 5), P("M20 21a8 8 0 0 0-16 0")],
  "users-round": [P("M18 21a8 8 0 0 0-16 0"), C(10, 8, 5), P("M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3")],
  "monitor-check": [
    R(2, 3, 20, 14, { rx: 2 }),
    P("M12 17v4"),
    P("M8 21h8"),
    P("m9 10 2 2 4-4")
  ],
  eye: [P("M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"), C(12, 12, 3)],
  "eye-off": [
    P("M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"),
    P("M14.084 14.158a3 3 0 0 1-4.242-4.242"),
    P("M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"),
    P("m2 2 20 20")
  ],
  "file-text": [
    P("M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"),
    P("M14 2v4a2 2 0 0 0 2 2h4"),
    P("M8 13h8"),
    P("M8 17h8"),
    P("M8 9h2")
  ],
  "external-link": [P("M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"), P("M15 3h6v6"), P("M10 14 21 3")],
  "graduation-cap": [P("M2 10l10-5 10 5-10 5z"), P("M6 12v5c3 3 9 3 12 0v-5"), P("M22 10v6")],
  activity: [P("M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2")],
  "shield-check": [P("M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"), P("m9 12 2 2 4-4")],
  lock: [R(3, 11, 18, 11, { rx: 2, ry: 2 }), P("M7 11V7a5 5 0 0 1 10 0v4")],
  "lock-open": [R(3, 11, 18, 11, { rx: 2, ry: 2 }), P("M7 11V7a5 5 0 0 1 10 0")],
  "book-text": [P("M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a2.5 2.5 0 0 1 0-5H20"), P("M8 11h8"), P("M8 7h6")],
  "plug-zap": [P("M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z"), P("m2 22 3-3"), P("M7.5 13.5 10 11"), P("M10.5 16.5 13 14"), P("m18 3-4 4h6l-4 4")],
  "layout-grid": [R(3, 3, 7, 7, { rx: 1 }), R(14, 3, 7, 7, { rx: 1 }), R(14, 14, 7, 7, { rx: 1 }), R(3, 14, 7, 7, { rx: 1 })],
  "calendar-days": [
    P("M8 2v4"), P("M16 2v4"), R(3, 4, 18, 18, { rx: 2 }), P("M3 10h18"),
    C(8, 14, 1, { fill: "currentColor", stroke: "none" }),
    C(12, 14, 1, { fill: "currentColor", stroke: "none" }),
    C(16, 14, 1, { fill: "currentColor", stroke: "none" }),
    C(8, 18, 1, { fill: "currentColor", stroke: "none" }),
    C(12, 18, 1, { fill: "currentColor", stroke: "none" }),
    C(16, 18, 1, { fill: "currentColor", stroke: "none" })
  ],
  rocket: [P("M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"), P("m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"), P("M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"), P("M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5")],
  "badge-alert": [P("M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"), L(12, 8, 12, 12), L(12, 16, 12.01, 16)],
  "square-pen": [P("M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"), P("M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z")],
  "switch-camera": [P("M11 19H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"), P("M13 5h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5"), C(12, 12, 3), P("m18 22-3-3 3-3"), P("m6 2 3 3-3 3")],
  "mail-check": [P("M22 13V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h8"), P("m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"), P("m16 19 2 2 4-4")],
  palette: [P("M12 2a1 1 0 0 0 0 20l.25 0a1.75 1.75 0 0 0 1.4-2.8l-.3-.4a1.75 1.75 0 0 1 1.4-2.8h2.25a5 5 0 0 0 5-5 10 9 0 0 0-10-9z"), C(7.5, 10, 0.5), C(12, 6.5, 0.5), C(16.5, 10, 0.5)],
  bot: [P("M12 8V4H8"), R(4, 8, 16, 12, { rx: 2 }), P("M2 14h2"), P("M20 14h2"), L(9, 13, 9, 15), L(15, 13, 15, 15)],
  "cloud-sun": [P("M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"), P("M12 2v2"), P("m4.93 4.93 1.41 1.41"), P("M2 12h2"), P("m19.07 4.93-1.41 1.41"), P("M20 12h2"), P("M16 12a4 4 0 0 0-8 0")],
  "chart-line": [P("M3 3v18h18"), P("m19 9-5 5-4-4-3 3")],
  play: [P("M6 4.75a1 1 0 0 1 1.5-.86l12 7.25a1 1 0 0 1 0 1.72l-12 7.25a1 1 0 0 1-1.5-.86z", { fill: "currentColor", stroke: "none" })],
  delete: [
    P("M3 6h18"),
    P("M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"),
    P("M19 8v12c0 1-1 2-2 2H7c-1 0-2-1-2-2V8"),
    L(10, 11, 10, 17),
    L(14, 11, 14, 17)
  ],
  compass: [C(12, 12, 10), { tag: "polygon", props: { points: "16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" } }],
  locate: [L(2, 12, 5, 12), L(19, 12, 22, 12), L(12, 2, 12, 5), L(12, 19, 12, 22), C(12, 12, 7)],
  route: [C(6, 19, 3), P("M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"), C(18, 5, 3)],
  "user-plus": [P("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"), C(9, 7, 4), L(19, 8, 19, 14), L(22, 11, 16, 11)],
  "monitor-cog": [
    P("M12 17v4"),
    P("M22 13v2a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7"),
    P("M8 21h8"),
    P("m14.305 7.53.923-.382"),
    P("m15.228 4.852-.923-.383"),
    P("m16.852 3.228-.383-.924"),
    P("m16.852 8.772-.383.923"),
    P("m19.148 3.228.383-.924"),
    P("m19.53 9.696-.382-.924"),
    P("m20.772 4.852.924-.383"),
    P("m20.772 7.148.924.383"),
    C(18, 6, 3)
  ],
  pause: [R(6, 4, 4, 16, { rx: 1 }), R(14, 4, 4, 16, { rx: 1 })]
};

const HOVER = {
  settings: { rotate: 180 },
  bell: { rotate: [0, -10, 10, -10, 0], transformOrigin: "50% 15%" },
  moon: { rotate: [0, -9, 8, -4, 0] },
  sun: { rotate: 45 },
  plus: { rotate: 90 },
  menu: { scale: [1, 1.08, 1] },
  search: { x: [0, 1.5, 0], y: [0, -1, 0] },
  "chevron-left": { x: [0, -2, 0] },
  "chevron-right": { x: [0, 2, 0] },
  "chevron-down": { y: [0, 2, 0] },
  "chevron-up": { y: [0, -2, 0] },
  "arrow-left": { x: [0, -2, 0] },
  "arrow-right": { x: [0, 2, 0] },
  "arrow-up-right": { x: [0, 1.5, 0], y: [0, -1.5, 0] },
  copy: { x: [0, -1.5, 0], y: [0, -1.5, 0] },
  send: { x: [0, 2, 0], y: [0, -1, 0] },
  mic: { scaleY: [1, 0.9, 1] },
  "phone-off": { rotate: [0, -5, 5, 0] },
  "map-pin": { y: [0, -2, 0], scale: [1, 1.05, 1] },
  locate: { scale: [1, 1.08, 1] },
  compass: { rotate: [0, 12, 0] },
  route: { x: [0, 1.5, 0] },
  delete: { rotate: [0, -3, 3, 0] },
  "user-plus": { scale: [1, 1.05, 1] },
  "monitor-cog": { rotate: [0, 8, 0] },
  bookmark: { y: [0, -1.5, 0] },
  check: { scale: [1, 1.08, 1] },
  "circle-check": { scale: [1, 1.06, 1] },
  activity: { scaleY: [1, 0.88, 1] },
  rocket: { y: [0, -2, 0], rotate: [0, 3, 0] },
  "layout-grid": { scale: [1, 1.04, 1] },
  bot: { y: [0, -1, 0] },
  "switch-camera": { rotate: [0, 8, 0] },
  default: { y: [0, -1, 0], scale: [1, 1.035, 1] }
};

const BRAND_WORDS = /\b(github|google|microsoft|apple|supabase|discord|youtube|facebook|instagram|linkedin|tiktok|twitter|twitch|spotify)\b/i;
const BRAND_CLASSES = /(^|[\s_-])(logo|brand|wordmark|social|oauth)([\s_-]|$)/i;
const EXCLUDED_CONTEXT = /stick.figure|error.character|map.art|map.layer|map.renderer|chart.svg|sparkline|game.art|game.scene|game.board|game.canvas|scene.svg|zg.lens|ai.logo/i;
const RULES = [
  [/\b(ai|assistant|artificial intelligence)\b/, "bot"],
  [/\b(calendar|date|schedule|appointment)\b/, "calendar-days"],
  [/\b(theme|appearance|color palette)\b/, "palette"],
  [/\b(system info|device info|system|device)\b/, "monitor-cog"],
  [/\b(privacy|legal|policy|terms)\b/, "shield-check"],
  [/\b(search options|filter|refine|adjust)\b/, "sliders-horizontal"],
  [/\b(search|find)\b/, "search"],
  [/\b(sign[ -]?in|log[ -]?in|login|authenticate)\b/, "login"],
  [/\b(sign[ -]?out|log[ -]?out|logout)\b/, "logout"],
  [/\b(menu|more|sidebar)\b/, "menu"],
  [/\b(discover|explore|compass)\b/, "compass"],
  [/\b(route|directions|navigate|navigation|trip route)\b/, "route"],
  [/\b(my location|locate|center map|current location|gps)\b/, "locate"],
  [/\b(settings|preferences|configuration)\b/, "settings"],
  [/\bnotifications?\b/, "bell"],
  [/\b(dark mode|night mode|moon)\b/, "moon"],
  [/\b(light mode|day mode|sun)\b/, "sun"],
  [/\b(home|homepage|dashboard)\b/, "home"],
  [/\b(close|dismiss|clear|cancel)\b/, "x"],
  [/\b(back|previous|return)\b/, "arrow-left"],
  [/\b(next|forward)\b/, "arrow-right"],
  [/\b(copy|duplicate|clipboard)\b/, "copy"],
  [/\b(new|add|create|plus|zoom in)\b/, "plus"],
  [/\b(attach|attachment|paperclip)\b/, "attach-file"],
  [/\bupload\b/, "upload"],
  [/\b(download|export)\b/, "download"],
  [/\b(unlock|open lock)\b/, "lock-open"],
  [/\b(lock|password|security)\b/, "lock"],
  [/\b(mute|muted|microphone off|mic off)\b/, "mic-off"],
  [/\b(microphone|mic|audio)\b/, "mic"],
  [/\b(switch camera|flip camera)\b/, "switch-camera"],
  [/\b(share screen|screen share|screen|monitor|desktop)\b/, "monitor-check"],
  [/\b(end call|hang up|leave meeting)\b/, "phone-off"],
  [/\b(call|phone|dial)\b/, "phone"],
  [/\bsend\b/, "send"],
  [/\b(chat|message|conversation|thread|reply|direct messages)\b/, "message-circle"],
  [/\b(add user|invite member|add member)\b/, "user-plus"],
  [/\b(participants?|users|members|attendees|people)\b/, "users"],
  [/\b(profile|account|person|user)\b/, "user"],
  [/\b(bookmark|save story|saved story|save)\b/, "bookmark"],
  [/\b(location|locate|place|pin)\b/, "map-pin"],
  [/\b(help|question|support)\b/, "circle-help"],
  [/\b(edit|rename|pencil)\b/, "square-pen"],
  [/\b(delete|trash|remove message|remove item)\b/, "delete"],
  [/\b(check|success|complete|verified|connected|done)\b/, "check"],
  [/\b(alert|report|warning|error)\b/, "badge-alert"],
  [/\b(health|pulse|activity)\b/, "activity"],
  [/\b(scholar|education|study|school)\b/, "graduation-cap"],
  [/\b(library|book|docs|document)\b/, "book-text"],
  [/\b(plugin|extension|connector)\b/, "plug-zap"],
  [/\b(email|mail)\b/, "mail-check"],
  [/\b(app|apps|grid)\b/, "layout-grid"],
  [/\b(stock|market|chart|trend)\b/, "chart-line"],
  [/\b(weather|forecast|cloud)\b/, "cloud-sun"],
  [/\b(external|open in new|open link|link)\b/, "external-link"],
  [/\bplay|start\b/, "play"],
  [/\bpause\b/, "pause"]
];

function getContext(svg) {
  const interactive = svg.closest(
    "button,a,label,summary,[onclick],[role='button'],[role='menuitem'],[role='tab'],[role='checkbox'],[role='switch'],[data-tab],[data-action],[data-act],.tbi,.st-nav-item,.st-nav-icon,.nav-item,.nas-icon-button,.nas-search-options,.rail-discover,.desk-rail-link"
  );
  const parts = [];
  const add = value => {
    if (value === null || value === undefined) return;
    if (typeof value === "string" && value.trim()) parts.push(value.trim());
  };

  add(svg.getAttribute("data-lucide"));
  add(svg.getAttribute("data-icon"));
  add(svg.getAttribute("aria-label"));
  add(svg.getAttribute("title"));
  const title = svg.querySelector("title");
  if (title) add(title.textContent);
  add(svg.getAttribute("class"));

  let node = interactive || svg.parentElement;
  let depth = 0;
  while (node && depth < 4) {
    add(node.id);
    add(node.className && typeof node.className === "string" ? node.className : "");
    add(node.getAttribute && node.getAttribute("aria-label"));
    add(node.getAttribute && node.getAttribute("title"));
    add(node.getAttribute && node.getAttribute("data-tab"));
    add(node.getAttribute && node.getAttribute("data-action"));
    add(node.getAttribute && node.getAttribute("data-act"));
    add(node.getAttribute && node.getAttribute("href"));
    if (depth === 0 && node.textContent) add(node.textContent.slice(0, 100));
    node.querySelectorAll && node.querySelectorAll("input[placeholder],textarea[placeholder]").forEach(input => add(input.getAttribute("placeholder")));
    node = node.parentElement;
    depth++;
  }

  return {
    interactive: !!interactive,
    node: interactive,
    text: parts.join(" ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()
  };
}

function inferFromShape(svg) {
  const markup = (svg.innerHTML || "").toLowerCase().replace(/\s+/g, " ");
  if (/<circle[^>]+cx=["']11["'][^>]+cy=["']11["'][^>]+r=["']8["']/.test(markup) && /m21 21/.test(markup)) return "search";
  if ((markup.match(/<line\b/g) || []).length >= 3 && /y1=["']6["']/.test(markup) && /y1=["']12["']/.test(markup) && /y1=["']18["']/.test(markup)) return "menu";
  if (/m18 6l6 12 18|m6 6l12 12|m1 1l10 10/.test(markup)) return "x";
  if (/m15 18l-6-6 6-6|m15 18-6-6 6-6/.test(markup)) return "chevron-left";
  if (/m9 18 6-6-6-6|m9 18l6-6-6-6/.test(markup)) return "chevron-right";
  if (/m12 5v14/.test(markup) && /m5 12h14/.test(markup)) return "plus";
  if (/m4 12 5 5 11-11|m4 12 5 5 11 11/.test(markup)) return "check";
  return null;
}

function chooseIcon(svg) {
  const dataName = svg.getAttribute("data-lucide") || svg.getAttribute("data-icon");
  if (dataName) return ICONS[dataName] ? dataName : null;

  const context = getContext(svg);
  if (!context.interactive) return null;
  const text = context.text;

  if (BRAND_WORDS.test(text) || BRAND_CLASSES.test(text) || EXCLUDED_CONTEXT.test(text)) return null;
  if (svg.closest("[data-lucide-ignore],.stick-figure,.error-character,.nas-brand-mark,.ai-logo-svg,.sparkline,.game-art,.game-scene,.game-board,.map-art,.map-layer,.map-renderer")) return null;
  if (svg.closest("canvas,foreignObject")) return null;
  if (svg.querySelector("defs,filter,clipPath,mask,linearGradient,radialGradient,pattern,image,text,foreignObject")) return null;
  if (svg.classList.contains("arrow") || svg.classList.contains("stick-figure")) return null;

  const href = context.node && context.node.getAttribute("href");
  if (href && /(github|google|microsoft|apple|discord|youtube|facebook|instagram|linkedin|tiktok|twitter|spotify)/i.test(href)) return null;

  const widthAttr = svg.getAttribute("width") || "";
  const heightAttr = svg.getAttribute("height") || "";
  const box = svg.getBoundingClientRect();
  // Use rendered dimensions first so em/rem/percentage icons are measured in pixels.
  if ((widthAttr === "0" && !box.width) || (heightAttr === "0" && !box.height)) return null;
  const width = box.width || parseFloat(widthAttr) || 24;
  const height = box.height || parseFloat(heightAttr) || 24;
  if (width > 72 || height > 72 || width < 7 || height < 7) return null;
  if (Math.max(width, height) / Math.max(1, Math.min(width, height)) > 1.45) return null;

  if (/fill=["']#[0-9a-f]{3,8}["']/i.test(svg.outerHTML) || /fill=["']rgb/i.test(svg.outerHTML)) return null;
  if (/oauth|provider|social-icon|logo|brand/i.test(text)) return null;

  for (const [pattern, name] of RULES) {
    if (pattern.test(text) && ICONS[name]) return name;
  }

  const inferred = inferFromShape(svg);
  return inferred && ICONS[inferred] ? inferred : null;
}

function mountIcon(svg, name) {
  if (svg.dataset.lucideAnimated || svg.dataset.lucideMounting) return;
  svg.dataset.lucideMounting = "1";

  const title = svg.querySelector("title");
  if (title && !svg.hasAttribute("aria-label")) svg.setAttribute("aria-label", title.textContent.trim());
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  if (!svg.hasAttribute("stroke") || svg.getAttribute("stroke") === "none") svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.dataset.lucideAnimated = name;
  delete svg.dataset.lucideMounting;

  const shapes = ICONS[name] || [];
  const children = shapes.map((shape, index) =>
    h(motion[shape.tag], { ...shape.props, key: name + "-" + index })
  );
  const reducedMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const animation = HOVER[name] || HOVER.default;
  const root = createRoot(svg);
  root.render(reducedMotion
    ? h("g", null, ...children)
    : h(motion.g, {
        whileHover: animation,
        transition: { duration: 0.34, ease: "easeInOut" },
        style: { transformOrigin: "center", transformBox: "fill-box" }
      }, ...children)
  );
}

function scan(root) {
  if (!root) return;
  if (root.nodeType === 1 && root.tagName && root.tagName.toLowerCase() === "svg") {
    const name = chooseIcon(root);
    if (name) mountIcon(root, name);
  }
  if (!root.querySelectorAll) return;
  root.querySelectorAll("svg:not([data-lucide-animated])").forEach(svg => {
    const name = chooseIcon(svg);
    if (name) mountIcon(svg, name);
  });
}

function start() {
  scan(document);

  const observer = new MutationObserver(mutations => {
    for (const mutation of mutations) {
      if (mutation.type !== "childList") continue;
      mutation.addedNodes.forEach(node => {
        if (node.nodeType === 1) scan(node);
      });
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}

window.lucideAnimated360 = {
  version: "1.0.0",
  iconNames: Object.keys(ICONS),
  scan
};
