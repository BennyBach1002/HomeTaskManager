// Rooms for the Smart home page. Each room belongs to one family member.

// powerWatts is a placeholder until real power data exists.
// memberId matches familyMembers in dummyData.js.
export const SMART_ROOMS = [
  { id: "living", powerWatts: 180, label: "Bang's room", memberId: "bang", icon: "sofa" },
  { id: "kitchen", powerWatts: 450, label: "Mai's room", memberId: "mai", icon: "tools-kitchen-2" },
  { id: "bedroom", powerWatts: 320, label: "Phong's room", memberId: "phong", icon: "bed" },
  { id: "bathroom", powerWatts: 90, label: "Nicky's room", memberId: "nicky", icon: "bath" },
  { id: "outdoor", powerWatts: 60, label: "Hien's room", memberId: "hien", icon: "trees" },
];
