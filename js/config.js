// Global configuration, world scale, difficulty definitions, and narrative copy
window.GameConfig = (() => {
  const TILE_SIZE = 32;            // 32x32 px per world tile
  const PIXELS_PER_METRE = 16;     // Consistent world scale: 1 metre = 16 px (1 tile = 2 metres)
  const CAPTURE_DISTANCE_M = 3.0;  // 3 metres capture distance
  const CAPTURE_DISTANCE_PX = CAPTURE_DISTANCE_M * PIXELS_PER_METRE; // 48 px

  const MAP_COLS = 54;
  const MAP_ROWS = 42;

  const INTRO_LINES = [
    { text: "In this town, something unusual has happened.", style: "" },
    { text: "You are the only boy left.", style: "emphasis" },
    { text: "And unfortunately, all the girls in town want you.", style: "emphasis" },
    { text: "There is only one way out.", style: "" },
    { text: "Find the plane ticket hidden somewhere in the town and reach the airport.", style: "" },
    { text: "But be careful.", style: "" },
    { text: "If any girl gets within 3 metres of you, you're getting kidnapped.", style: "danger" },
    { text: "You have one objective.", style: "" },
    { text: "ESCAPE THIS TOWN.", style: "final-line" }
  ];

  const DIFFICULTIES = {
    easy: {
      id: "easy",
      label: "EASY — CASUAL",
      badgeClass: "badge-easy",
      npcCount: 10,
      playerWalkSpeed: 118,
      playerSprintSpeed: 192,
      staminaMax: 100,
      staminaDrain: 17,
      staminaRegen: 27,
      staminaExhaustCooldown: 0.7,
      npcWanderSpeed: 56,
      npcChaseSpeed: 102,
      detectRadiusM: 6.5,
      sprintHearingRadiusM: 5.5,
      alertReactionTime: 0.42,
      loseInterestRadiusM: 12.0,
      chaseMemorySec: 3.2,
      shoutRadiusM: 5.0,
      canJoinExistingChase: false,
      coordinateChasing: false,
      ticketMode: "accessible",
      stage2SpeedMult: 1.09,
      stage2DetectMult: 1.15,
      stage2ImmediateAlerts: 1,
      stage2RadarInterval: 0
    },
    medium: {
      id: "medium",
      label: "MEDIUM — CHAOS",
      badgeClass: "badge-medium",
      npcCount: 15,
      playerWalkSpeed: 116,
      playerSprintSpeed: 188,
      staminaMax: 100,
      staminaDrain: 26,
      staminaRegen: 20,
      staminaExhaustCooldown: 1.1,
      npcWanderSpeed: 70,
      npcChaseSpeed: 124,
      detectRadiusM: 8.8,
      sprintHearingRadiusM: 7.5,
      alertReactionTime: 0.30,
      loseInterestRadiusM: 16.5,
      chaseMemorySec: 6.0,
      shoutRadiusM: 9.0,
      canJoinExistingChase: true,
      coordinateChasing: true,
      ticketMode: "random",
      stage2SpeedMult: 1.14,
      stage2DetectMult: 1.25,
      stage2ImmediateAlerts: 3,
      stage2RadarInterval: 0
    },
    hard: {
      id: "hard",
      label: "HARD — NIGHTMARE",
      badgeClass: "badge-hard",
      npcCount: 20,
      playerWalkSpeed: 114,
      playerSprintSpeed: 185,
      staminaMax: 100,
      staminaDrain: 36,
      staminaRegen: 15,
      staminaExhaustCooldown: 1.45,
      npcWanderSpeed: 82,
      npcChaseSpeed: 142,
      detectRadiusM: 11.2,
      sprintHearingRadiusM: 9.5,
      alertReactionTime: 0.22,
      loseInterestRadiusM: 21.0,
      chaseMemorySec: 9.5,
      shoutRadiusM: 13.0,
      canJoinExistingChase: true,
      coordinateChasing: true,
      ticketMode: "hard_random",
      stage2SpeedMult: 1.19,
      stage2DetectMult: 1.38,
      stage2ImmediateAlerts: 6,
      stage2RadarInterval: 7.5
    }
  };

  const FUNNY_CAPTURE_MESSAGES = [
    "You were immediately scheduled for 14 overlapping coffee dates.",
    "You tried to run, and now you're carrying 27 shopping bags at the mall.",
    "Kidnapped! You are now the guest of honor at an infinite tea party.",
    "You have been drafted into holding everyone's handbags for the foreseeable future.",
    "Escape failed! You now have 98 unread texts asking 'wyd?'.",
    "You were peacefully escorted to brunch. There is no exit from brunch.",
    "Caught red-handed! You're now taking 400 aesthetic photos by a brick wall.",
    "Too slow! You've been appointed official town boyfriend on a rotating schedule.",
    "They surrounded you with compliments and iced lattes. You stood no chance.",
    "You tripped over your own shoelace and landed straight into a group selfie.",
    "The airport will have to wait—you just got signed up for a 6-hour rom-com marathon.",
    "Captured within 3 metres! Your passport has been replaced with a loyalty card for boba tea."
  ];

  const CAPTURE_SHOUTS = [
    "GOTCHA! ♥",
    "FOUND HIM!!",
    "BRUNCH TIME! ♥",
    "HE'S MINE!",
    "WAIT FOR ME! ♥",
    "NO ESCAPE! ♥"
  ];

  const NPC_NAMES = [
    "Chloe", "Maya", "Sophie", "Bella", "Zoe",
    "Lily", "Hannah", "Mia", "Emma", "Ruby",
    "Aria", "Nora", "Clara", "Ivy", "Stella",
    "Hazel", "Luna", "Eva", "Freya", "Poppy",
    "Daisy", "Sienna", "Tessa", "Mila"
  ];

  return {
    TILE_SIZE,
    PIXELS_PER_METRE,
    CAPTURE_DISTANCE_M,
    CAPTURE_DISTANCE_PX,
    MAP_COLS,
    MAP_ROWS,
    INTRO_LINES,
    DIFFICULTIES,
    FUNNY_CAPTURE_MESSAGES,
    CAPTURE_SHOUTS,
    NPC_NAMES
  };
})();
