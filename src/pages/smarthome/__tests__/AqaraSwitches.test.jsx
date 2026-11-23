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
  it("shows the channel name from the Aqara app, then the device it belongs to", () => {
    renderCard({ label: "Đèn phòng" });
    expect(screen.getByRole("heading", { name: "Đèn phòng - Nhóm đèn Bang" })).toBeInTheDocument();
  });

  it("does the same for a device with a single channel", () => {
    renderCard({ channels: 1, name: "Nhóm đèn Nicky", label: "Đèn phòng" });
    expect(screen.getByRole("heading", { name: "Đèn phòng - Nhóm đèn Nicky" })).toBeInTheDocument();
  });

  it("falls back to the channel number when a multi-channel device has no name", () => {
    renderCard({ label: null, channel: 2 });
    expect(screen.getByRole("heading", { name: "Channel 2 - Nhóm đèn Bang" })).toBeInTheDocument();
  });

  it("shows only the device name for a single channel with no name", () => {
    renderCard({ channels: 1, label: null });
    expect(screen.getByRole("heading", { name: "Nhóm đèn Bang" })).toBeInTheDocument();
  });

  it("uses the same title for the switch's accessible name", () => {
    renderCard({ label: "Đèn phòng" });
    expect(screen.getByRole("checkbox", { name: "Turn Đèn phòng - Nhóm đèn Bang on or off" })).toBeInTheDocument();
  });
});
