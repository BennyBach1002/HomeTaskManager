import { electricityReadings } from "../../data/dummyData";
import UtilityHome from "../UtilityHome";

const config = {
  title: "Electricity",
  summary: "Monthly energy overview",
  total: "428",
  unit: "kWh",
  delta: "-12%",
  lastMonth: "vs last month",
  range: "Nov 2025 — Oct 2026",
  badge: "12 months",
  readings: electricityReadings,
  stat1: { label: "Est. 2025", value: "2.150.000 ₫", foot: "On track" },
  stat2: { label: "Daily avg", value: "14.3 kWh", foot: "This month" },
  stat3: { label: "Peak day", value: "48 kWh", foot: "Oct 15" },
  message: "Better than last month",
  detail:
    "You saved 200.000 ₫ with less heat pump use. Evening cooling remains the largest load.",
  measurement: "Measured in kWh",
  icon: "bolt",
};

function ElectricityHome() {
  return <UtilityHome config={config} />;
}

export default ElectricityHome;
