// Guided options are separate from the strength library. "matches" describes
// where to offer an alternative, not a claim of equivalent muscle training.
const guides = [
  {
    name: "Supported shoulder blade glide",
    group: "Shoulders",
    matches: ["Shoulders", "Back", "Chest"],
    for: ["shoulder", "grip"],
    avoid: ["neck"],
    area: "shoulder",
    why: "Rest your forearms so you can move your shoulder blades without lifting or pressing.",
    steps: [
      "Sit against a firm chair back. Support both forearms on cushions with your hands relaxed.",
      "Let your shoulder blades glide slightly back as you breathe out. Keep your neck still and avoid squeezing or shrugging.",
      "Relax to the starting position. Skip this movement if your shoulder needs to stay still.",
    ],
  },
  {
    name: "Supported elbow extension",
    group: "Triceps",
    matches: ["Triceps"],
    for: ["shoulder", "grip"],
    avoid: ["neck"],
    spareElbow: true,
    area: "elbow",
    why: "Move the elbow with the upper arm supported, without a pushdown or any added weight.",
    steps: [
      "Sit with your upper arm supported at your side and your forearm resting on a cushion. Leave your hand open.",
      "With your shoulder still, slide your hand away a little to straighten the elbow. Stop well before it locks.",
      "Slide back slowly. Skip this if your shoulder moves or you have been asked to keep your arm still.",
    ],
  },
  {
    name: "Supported elbow bend",
    group: "Biceps",
    matches: ["Biceps"],
    for: ["shoulder", "grip"],
    avoid: ["neck"],
    spareElbow: true,
    area: "elbow",
    why: "Bend the elbow with an open hand and no weight or pulling on the shoulder.",
    steps: [
      "Sit with the upper arm supported by your side and your forearm resting on a cushion.",
      "Slide your relaxed hand a little closer to you, bending the elbow without moving your shoulder.",
      "Slide back gently. Skip this if your arm needs to stay still.",
    ],
  },
  {
    name: "Supported hand opening",
    group: "Hands",
    matches: ["Back", "Biceps", "Shoulders", "Chest", "Triceps", "Hands"],
    for: ["grip"],
    avoid: [],
    area: "hand",
    why: "Rest your forearms and move just the fingers, without gripping or bearing weight.",
    steps: [
      "Rest your forearms on cushions. Keep wrists neutral, elbows supported and hands relaxed.",
      "Gently uncurl your fingers a little. Keep the wrist and elbow still.",
      "Let your fingers relax again without making a fist. Skip if finger movement is restricted.",
    ],
  },
  {
    name: "Supported knee extension",
    group: "Legs",
    matches: ["Legs", "Hamstrings", "Glutes"],
    for: ["knee"],
    avoid: ["lower"],
    area: "knee",
    why: "A small seated knee movement avoids a squat, standing or pushing against resistance.",
    steps: [
      "Sit back in a stable chair with your thighs supported and feet resting comfortably.",
      "Slowly straighten one knee a little within your cleared range. Keep your thigh on the seat and avoid locking the knee.",
      "Lower gently. Skip if you cannot actively straighten the knee comfortably or have movement restrictions.",
    ],
  },
  {
    name: "Supported ankle pumps",
    group: "Calves",
    matches: ["Legs", "Calves", "Hamstrings", "Glutes"],
    for: ["lower", "knee"],
    avoid: [],
    area: "ankle",
    why: "Move your ankle with the leg supported and no standing or pushing through the foot.",
    steps: [
      "Sit back with your lower leg supported on a footrest and the ankle free to move.",
      "Slowly draw your toes a little towards you, then point them slightly away. Keep the leg relaxed.",
      "Return to neutral. Skip this if ankle motion is restricted or the foot is immobilised.",
    ],
  },
  {
    name: "Seated heel slide",
    group: "Legs",
    matches: ["Legs", "Glutes", "Hamstrings"],
    for: ["lower"],
    avoid: ["knee", "back"],
    area: "hip",
    why: "A small seated leg movement replaces loaded hip work. Only use it if hip and ankle motion are permitted.",
    steps: [
      "Sit supported in a stable chair with your foot resting lightly on a towel on a smooth surface.",
      "Slide the heel forward a few centimetres without pressing down or leaning. Keep the knee pointing forward.",
      "Slide back just to the starting position. Skip if foot contact, hip or ankle motion is restricted.",
    ],
  },
  {
    name: "Supported rib breathing",
    group: "Core",
    matches: ["Back", "Core", "Legs", "Hamstrings", "Glutes"],
    for: ["back"],
    avoid: [],
    area: "ribs",
    breaths: true,
    why: "Practice relaxed trunk movement while keeping the spine supported and still.",
    steps: [
      "Sit back in a chair with your spine in a comfortable position. Support your feet and forearms.",
      "Breathe in normally and notice a small expansion around your lower ribs. Keep your shoulders relaxed.",
      "Let the breath out naturally. Avoid bracing, twisting, deep breaths or breath holds.",
    ],
  },
  {
    name: "Supported neck relaxation",
    group: "Neck",
    matches: [
      "Back",
      "Chest",
      "Biceps",
      "Triceps",
      "Shoulders",
      "Neck",
      "Core",
    ],
    for: ["neck"],
    avoid: [],
    area: "neck",
    breaths: true,
    why: "Rest with your head supported while upper-body training is paused. No neck stretches or turns.",
    steps: [
      "Sit in a high-backed chair with the head comfortably supported in a neutral position. Rest your arms.",
      "Keep your gaze level and soften your jaw while breathing normally. Avoid moving or pressing your head back.",
      "Rest for a few comfortable breaths. Stop if you feel dizzy, numb or uncomfortable.",
    ],
  },
  {
    name: "Seated mountain pose",
    group: "Chair yoga",
    area: "posture",
    breaths: true,
    why: "A supported version of mountain pose with arms down and no standing balance.",
    steps: [
      "Choose a stable chair with a back. Support your feet or legs and rest your forearms on cushions.",
      "Settle into a comfortably upright position, using the backrest. Keep your head neutral and your hands soft.",
      "Breathe normally. Avoid stiffening your spine, lifting your arms or pressing through your feet.",
    ],
  },
  {
    name: "Seated breath awareness",
    group: "Chair yoga",
    area: "ribs",
    breaths: true,
    why: "A quiet yoga breathing practice with no breath holds or forced deep breaths.",
    steps: [
      "Stay supported in the chair with your hands and feet resting comfortably.",
      "Notice the natural movement of each breath without trying to make it deeper or slower.",
      "Let each exhale finish on its own. Pause if you feel light-headed or short of breath.",
    ],
  },
  {
    name: "Seated cat–cow",
    group: "Chair yoga",
    area: "back",
    avoid: ["shoulder", "neck", "back", "lower", "joint"],
    why: "A small seated spine movement without kneeling or putting weight through the hands.",
    steps: [
      "Sit steadily on a firm chair, legs supported. Rest your forearms on your lap without pressing down.",
      "Let the upper back round just a little on an exhale. Keep your neck neutral and your feet relaxed.",
      "Inhale and gently open the chest back to upright. Avoid arching your lower back or forcing a stretch.",
    ],
  },
  {
    name: "Chair savasana",
    group: "Chair yoga",
    area: "rest",
    breaths: true,
    why: "Finish with supported stillness in a chair, without getting down to the floor.",
    steps: [
      "Settle against the chair back. Support your head, feet and forearms comfortably.",
      "Soften your jaw and relax your hands. Let the chair take your weight.",
      "Take a few natural breaths. Keep your eyes open and stay seated until you feel steady.",
    ],
  },
];

const byName = new Map(guides.map((g) => [g.name, g]));
export const gentleGuide = (x) => x.gentle && byName.get(x.name);

export function guidedOptions(profile) {
  return guides
    .filter(
      (g) =>
        (!g.for || g.for.some((flag) => profile.flags.has(flag))) &&
        !g.avoid?.some((flag) => profile.flags.has(flag)) &&
        !(g.spareElbow && profile.selected.includes("Wrist or elbow injury")),
    )
    .map((g) => ({
      name: g.name,
      group: g.group,
      targetMuscle: g.group,
      equipment: "Bodyweight",
      guide: g.why,
      gentle: true,
      light: true,
      target: 1,
      reps: g.breaths ? "3 easy breaths" : "3 easy reps",
      unit: g.breaths ? "breaths" : "reps",
    }));
}
