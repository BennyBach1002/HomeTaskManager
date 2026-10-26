import { waterReadings } from "../../data/dummyData";
import UtilityHome from "../UtilityHome";

const config = {
  title: "Water",
  summary: "Monthly consumption overview",
  total: "3,812",
  unit: "L",
  delta: "-8%",
  lastMonth: "vs last month",
  range: "Nov 2025 — Oct 2026",
  badge: "12 months",
  readings: waterReadings,
  stat1: { label: "Est. 2025", value: "780.000 ₫", foot: "On track" },
  stat2: { label: "Day avg", value: "127 L", foot: "This month" },
  stat3: { label: "Peak day", value: "172 L", foot: "Oct 15" },
  message: "Better than last month",
  detail:
    "Usage stayed under your household target on 24 days. Laundry efficiency improved most.",
  measurement: "Measured in liters",
  icon: "droplet",
};

function WaterHome() {
  return <UtilityHome config={config} />;
}

export default WaterHome;
