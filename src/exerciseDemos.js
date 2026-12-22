// Media stays in the app bundle's public assets, outside saved plans and backups.
// Source and license details for wger clips are in assets/videos/CREDITS.md.
const demo = (clip, ...steps) => ({ clip, steps });
const bench = demo(
  "wger-83",
  "Use safety arms or a spotter. Plant your feet and draw your shoulder blades back.",
  "Hold the bar a little wider than your shoulders. Lower it toward the middle of your chest.",
  "Press up over your shoulders without bouncing the bar off your chest.",
);
const curl = demo(
  "wger-224",
  "Stand tall with a dumbbell in each hand and palms facing forward.",
  "Keep your elbows beside your ribs as you curl the weights toward your shoulders.",
  "Lower slowly without swinging your torso.",
);

const demos = {
  "Chest press": demo(
    "wger-87",
    "Set the machine so the handles line up with your chest. Keep your back against the pad.",
    "Press the handles away from you with your wrists straight.",
    "Return slowly until you feel a comfortable stretch across your chest.",
  ),
  "Dumbbell press": demo(
    "wger-84",
    "Lie on a flat bench with your feet planted and the dumbbells above your chest.",
    "Lower the weights beside your chest, keeping your forearms upright.",
    "Press up smoothly and keep your shoulders against the bench.",
  ),
  "Push-up": demo(
    "push-up",
    "Place your hands just outside shoulder width. Brace your trunk and legs.",
    "Bend your elbows back at an angle as you lower your chest.",
    "Push the floor away so your chest and hips rise together.",
  ),
  "Seated row": demo(
    "wger-105",
    "Sit tall with your feet braced and knees slightly bent.",
    "Pull the handle toward your lower ribs, leading with your elbows.",
    "Straighten your arms slowly without rocking your torso.",
  ),
  "Dumbbell row": demo(
    "wger-96",
    "Hinge at the hips and brace your free hand on a stable support. Keep your spine long.",
    "Draw the weight toward your hip without twisting your shoulders.",
    "Lower your arm under control. Repeat on the other side.",
  ),
  "Band row": demo(
    "band-row",
    "Secure the band near chest height and step back until it feels taut.",
    "Keep your torso still as you draw both elbows back toward your ribs.",
    "Extend your arms slowly, keeping tension in the band.",
  ),
  "Lateral raise": demo(
    "wger-184",
    "Hold light dumbbells by your sides with a small bend in your elbows.",
    "Lift out to the sides to a comfortable height, no higher than your shoulders.",
    "Lower slowly without swinging or shrugging.",
  ),
  "Lateral raise machine": demo(
    "wger-123",
    "Adjust the seat to align your shoulders with the pivots. Rest your arms on the pads.",
    "Raise your upper arms out to the sides while keeping your neck relaxed.",
    "Pause briefly and lower the pads slowly.",
  ),
  "Band lateral raise": demo(
    "band-lateral-raise",
    "Stand on the middle of the band and hold one end in each hand.",
    "With elbows slightly bent, lift your arms out toward shoulder height.",
    "Keep your shoulders down as you slowly return to the start.",
  ),
  "Triceps pushdown": demo(
    "wger-136",
    "Face a high pulley and grip the rope with your elbows beside your ribs.",
    "Straighten your arms, bringing the ends of the rope toward your hips.",
    "Bend your elbows slowly without moving your upper arms.",
  ),
  "Band pushdown": demo(
    "band-pushdown",
    "Secure a band overhead and grip the ends with elbows tucked in.",
    "Press the band toward your thighs until your arms are straight.",
    "Keep your upper arms steady as you return to the start.",
  ),
  "Dumbbell curl": curl,
  "Cable curl": demo(
    "wger-226",
    "Face a low pulley. Take an underhand grip and stand tall.",
    "Bend your elbows and bring the handle toward your shoulders.",
    "Lower smoothly without letting your elbows drift forward.",
  ),
  "Band curl": demo(
    "band-curl",
    "Stand on the band with a firm grip on both ends.",
    "Keep your wrists straight and elbows at your sides as you curl up.",
    "Slowly straighten your arms, keeping the band under control.",
  ),
  "Leg press": demo(
    "wger-220",
    "Set the safety stops. Keep your back against the pad and feet flat on the platform.",
    "Bend your knees in line with your toes. Stop before your hips lift off the pad.",
    "Press through your whole foot without locking your knees.",
  ),
  "Goblet squat": demo(
    "goblet-squat",
    "Hold one dumbbell close to your chest with both hands.",
    "Bend your hips and knees together, keeping your heels down and knees aligned with your toes.",
    "Push through your feet and stand tall.",
  ),
  "Sit to stand": demo(
    "sit-to-stand",
    "Stand just in front of a stable chair with your feet flat and arms reaching forward.",
    "Reach your hips back and sit down with control.",
    "Lean forward and push through both feet to stand.",
  ),
  "Leg curl": demo(
    "wger-213",
    "Align your knees with the machine pivot and place your lower legs on the roller.",
    "Keep your hips down as you draw your heels under the seat.",
    "Return slowly without letting the weight stack drop.",
  ),
  "Glute bridge": demo(
    "glute-bridge",
    "Lie on your back with knees bent and feet flat, about hip width apart.",
    "Press through your feet and lift your hips until your knees, hips and shoulders line up.",
    "Squeeze your glutes without arching your back, then lower slowly.",
  ),
  Plank: demo(
    "plank",
    "Place your elbows under your shoulders and rest on your forearms and toes.",
    "Brace your abdomen and squeeze your glutes to keep your body in a straight line.",
    "Breathe steadily. Lower your knees when you can no longer hold the position.",
  ),
  "Dead bug": demo(
    "dead-bug",
    "Lie on your back. Reach up and bend your hips and knees to right angles.",
    "Extend one leg and the opposite arm without letting your lower back arch.",
    "Bring both limbs back to the start and switch sides.",
  ),
  "Incline dumbbell press": demo(
    "wger-200",
    "Set a low incline. Plant your feet and hold the weights above your upper chest.",
    "Lower the dumbbells to either side with wrists above elbows.",
    "Press up smoothly while keeping your shoulders against the bench.",
  ),
  "Flat bench press": bench,
  "Decline bench press": demo(
    "decline-bench-press",
    "Secure your legs in the supports and have a spotter help you unrack the bar.",
    "Lower the bar toward your lower chest, keeping your wrists over your elbows.",
    "Press back up smoothly. Have your spotter help you rack the bar.",
  ),
  "Cable fly": demo(
    "cable-fly",
    "Lie on a flat bench between two low pulleys. Hold the handles above your chest.",
    "Open your arms in a wide arc, keeping a slight bend in both elbows.",
    "Bring the handles back together above your chest without shrugging.",
  ),
  "Lat pulldown": demo(
    "wger-104",
    "Secure your thighs under the pad and grip the bar just outside shoulder width.",
    "Draw your elbows down and pull the bar toward your upper chest.",
    "Extend your arms slowly without swinging your torso.",
  ),
  "Dumbbell shrug": demo(
    "wger-129",
    "Stand tall with the dumbbells beside your thighs and your arms straight.",
    "Lift your shoulders toward your ears without rolling them.",
    "Pause at the top and lower slowly.",
  ),
  "Reverse fly": demo(
    "wger-178",
    "Sit on a bench and hinge forward with light dumbbells below your shoulders.",
    "Keep a soft bend in your elbows and lift your arms out to the sides.",
    "Lower slowly while keeping your neck and spine aligned.",
  ),
  "Shoulder press": demo(
    "wger-111",
    "Sit tall with your feet planted and a dumbbell at each shoulder.",
    "Press overhead within a comfortable range, keeping your ribs down.",
    "Lower the weights until your wrists are back above your elbows at shoulder level.",
  ),
  "Hammer curl": demo(
    "wger-227",
    "Stand with your arms by your sides and palms facing each other.",
    "Curl the weights without turning your wrists or swinging your elbows.",
    "Straighten your arms slowly and repeat.",
  ),
  "Overhead triceps extension": demo(
    "wger-233",
    "Sit tall and hold the dumbbell securely with both hands above your head.",
    "Keep your upper arms steady and lower the weight behind your head.",
    "Straighten your elbows without arching your back.",
  ),
  "Leg extension": demo(
    "leg-extension",
    "Align your knees with the pivot and position the roller just above your ankles.",
    "Keep your hips on the seat as you lift the roller by straightening your knees.",
    "Pause briefly and lower without dropping the stack.",
  ),
  "Romanian deadlift": demo(
    "wger-181",
    "Stand with dumbbells close to your thighs and a slight bend in your knees.",
    "Push your hips back. Keep the weights close and stop when you feel a hamstring stretch.",
    "Drive your hips forward to stand without leaning back.",
  ),
  "Hip thrust": demo(
    "wger-245",
    "Brace your upper back on a stable bench and center a padded bar across your hips.",
    "Press through your feet until your thighs and torso line up.",
    "Squeeze your glutes, keep your ribs down and lower with control.",
  ),
  "Hip abduction": demo(
    "wger-158",
    "Sit with your outer thighs against the pads and feet on the supports.",
    "Press your knees apart without rocking your pelvis.",
    "Pause briefly and resist the pads as they come back together.",
  ),
  "Standing calf raise": demo(
    "standing-calf-raise",
    "Stand with feet hip width apart and hold a stable support for balance.",
    "Rise onto the balls of your feet without rolling your ankles outward.",
    "Pause and lower your heels slowly to the floor.",
  ),
  "Seated calf raise": demo(
    "wger-190",
    "Place the balls of your feet on the platform with the pad just above your knees.",
    "Lift your heels as high as is comfortable and pause.",
    "Lower slowly through a comfortable stretch without bouncing.",
  ),
  "Cable crunch": demo(
    "cable-crunch",
    "Kneel facing a high pulley and hold the rope beside your head.",
    "Exhale and draw your ribs toward your pelvis. Keep your hips steady.",
    "Return slowly without pulling on your neck or letting the weights drop.",
  ),
  Cycling: demo(
    "cycling",
    "Adjust the seat so your knee stays slightly bent at the bottom of each stroke.",
    "Rest your hands lightly on the bars and keep your shoulders relaxed.",
    "Start at low resistance. Pedal smoothly, keeping your knees in line with your feet.",
  ),
  "Bench press": bench,
  Squat: demo(
    "wger-145",
    "Set the safety arms. Rest the bar across your upper back and brace your trunk.",
    "Bend your hips and knees together. Keep your heels down and knees aligned with your toes.",
    "Press through both feet so your hips and shoulders rise together.",
  ),
  "Bicep curl": curl,
  "Pull-up": demo(
    "wger-244",
    "Grip a secure bar just outside shoulder width and brace your trunk.",
    "Drive your elbows down to pull your chin above the bar without swinging.",
    "Lower slowly to a comfortable hang.",
  ),
  "Pike push-up": demo(
    "pike-push-up",
    "Plant your hands shoulder width apart and raise your hips into an inverted V.",
    "Bend your elbows to lower your head toward the floor. Keep your weight on your hands and feet.",
    "Stop short of the floor and press back up with your hips high.",
  ),
  "Close-grip push-up": demo(
    "close-grip-push-up",
    "Set your hands slightly inside shoulder width and brace your trunk.",
    "Lower your chest with your elbows tracking close to your ribs.",
    "Press up while keeping your hips in line with your shoulders and heels.",
  ),
};
export function exerciseDemo(name) {
  return Object.hasOwn(demos, name) ? demos[name] : undefined;
}
