// A seated position marker for the written guides. The highlighted area is
// a cue for the instructions, not a suggested range of motion.
const points = {
  shoulder: [147, 61],
  elbow: [150, 91],
  hand: [185, 95],
  knee: [191, 110],
  hip: [149, 109],
  ankle: [195, 148],
  ribs: [154, 79],
  neck: [149, 48],
  back: [139, 78],
};

export function gentlePoster(guide) {
  const color = guide.group === "Chair yoga" ? "#72f3cf" : "#54ceff";
  const spot = points[guide.area];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
    <defs><radialGradient id="bg"><stop stop-color="${color}" stop-opacity=".24"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>
    <rect width="320" height="180" fill="#081b31"/><ellipse cx="160" cy="90" rx="172" ry="126" fill="url(#bg)"/>
    <g fill="none" stroke="${color}" opacity=".15"><circle cx="160" cy="90" r="70"/><circle cx="160" cy="90" r="87"/><path d="M0 92Q55 45 120 103T320 82M0 99Q55 52 120 110T320 89"/></g>
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="M92 160h145" stroke="#7999b7" opacity=".55" stroke-width="2"/>
      <path d="M121 35l7 85h49m-48 1-5 36m51-36 4 36" stroke="#82a8c3" stroke-width="6"/>
      <path d="M151 107l40 3 4 40" stroke="#a4cce6" stroke-width="15"/>
      <path d="M195 154h14" stroke="#ebf8ff" stroke-width="9"/>
      <path d="M151 42v13" stroke="#d3ecfb" stroke-width="9"/>
      <path d="M148 65l-2 39" stroke="${color}" stroke-width="25"/>
      <path d="M148 62l2 29 35 4" stroke="#0b3152" stroke-width="15"/>
      <path d="M148 62l2 29 35 4" stroke="#e1f5ff" stroke-width="10"/>
      <circle cx="152" cy="31" r="13" fill="#e1f5ff"/>
      ${spot ? `<circle cx="${spot[0]}" cy="${spot[1]}" r="15" stroke="${color}" stroke-width="3" fill="#0e375a" fill-opacity=".65"/><circle cx="${spot[0]}" cy="${spot[1]}" r="6" fill="${color}"/>` : `<path stroke="${color}" stroke-width="3" d="M186 37q22 -9 27 -1t-7 8M182 48h35q15 0 7 10t-15 1"/>`}
    </g>
  </svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
