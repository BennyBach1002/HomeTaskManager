import { createSlice } from "@reduxjs/toolkit";
import { smartDevices } from "../data/dummyData";
import { applyScene } from "../services/smarthome/devices";

// Mock device state for the Smart home page. Kept in Redux so changes survive
// navigation and the Home card can show how many devices are on.
const smartHomeSlice = createSlice({
  name: "smartHome",
  initialState: {
    devices: smartDevices,
    activeScene: null,
  },
  reducers: {
    toggleDevice: (state, action) => {
      const device = state.devices.find((item) => item.id === action.payload);
      if (!device || device.offline) return;
      device.on = !device.on;
      state.activeScene = null;
    },
    updateDevice: (state, action) => {
      const { id, changes } = action.payload;
      const device = state.devices.find((item) => item.id === id);
      if (!device || device.offline) return;
      Object.assign(device, changes);
      state.activeScene = null;
    },
    runScene: (state, action) => {
      state.devices = applyScene(state.devices, action.payload);
      state.activeScene = action.payload;
    },
  },
});

export const { toggleDevice, updateDevice, runScene } = smartHomeSlice.actions;

export const smartHomeReducer = smartHomeSlice.reducer;
