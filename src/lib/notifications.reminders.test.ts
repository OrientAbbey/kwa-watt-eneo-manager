// @vitest-environment node
import { describe, it, expect, vi } from "vitest";

const order = vi.hoisted(() => ({ calls: [] as string[] }));

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => "android" },
}));
vi.mock("@capacitor/local-notifications", () => ({
  LocalNotifications: {
    checkPermissions: async () => ({ display: "granted" }),
    createChannel: async () => {},
    cancel: async () => { order.calls.push("cancel"); },
    schedule: async () => { order.calls.push("schedule"); },
    addListener: async () => ({ remove: () => {} }),
    getDeliveredNotifications: async () => ({ notifications: [] }),
    removeDeliveredNotifications: async () => {},
  },
}));

import { cancelRechargeReminders, syncRechargeReminders } from "./notifications";
import { REMINDER_ID_BEFORE } from "./reminders";

describe("rappels de recharge : file d'exécution", () => {
  it("termine une replanification avant une annulation demandée juste après", async () => {
    order.calls.length = 0;
    const plan = {
      id: REMINDER_ID_BEFORE,
      key: "before:test",
      at: new Date(Date.now() + 3_600_000),
      title: "Recharge à prévoir",
      body: "Test",
    };

    const sync = syncRechargeReminders([plan]);
    const cancel = cancelRechargeReminders();
    await Promise.all([sync, cancel]);

    // annulation interne de la replanification, puis programmation, puis annulation explicite
    expect(order.calls).toEqual(["cancel", "schedule", "cancel"]);
  });
});
