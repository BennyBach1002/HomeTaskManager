import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SwitchCard } from "../AqaraSwitches";

const item = (overrides) => ({
  id: "d1:2",
  did: "d1",
  endpointId: 2,
  name: "Nhóm đèn Bang",
  channel: 1,
  channels: 2,
  label: null,
  online: true,
  on: true,
  ...overrides,
});

const renderCard = (props) =>
  render(<SwitchCard item={item(props)} pending={false} error={null} onToggle={vi.fn()} />);

describe("SwitchCard title", () => {
  it("shows the channel name from the Aqara app for a device with several channels", () => {
    renderCard({ label: "Đèn phòng" });
    expect(screen.getByRole("heading", { name: "Nhóm đèn Bang · Đèn phòng" })).toBeInTheDocument();
  });

  it("falls back to the channel number when Aqara has no name", () => {
    renderCard({ label: null, channel: 2 });
    expect(screen.getByRole("heading", { name: "Nhóm đèn Bang · Channel 2" })).toBeInTheDocument();
  });

  it("shows only the device name when it has a single channel", () => {
    renderCard({ channels: 1, label: "Đèn phòng" });
    expect(screen.getByRole("heading", { name: "Nhóm đèn Bang" })).toBeInTheDocument();
  });
});
