// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { INITIAL_STATE } from "../../constants";
import { DEFAULT_REMOTE_CONFIG } from "../../lib/remoteConfigSchema";
import { MONETARY_UNIT } from "../../lib/utils";

vi.mock("../../store/AppContext", () => ({
  useApp: () => ({ state: INITIAL_STATE, currentMeter: INITIAL_STATE.meters[0] }),
}));
vi.mock("../../store/RemoteConfigContext", () => ({
  useRemoteConfig: () => ({ config: DEFAULT_REMOTE_CONFIG }),
}));
vi.mock("../features/TrancheSimulatorCard", () => ({ default: () => null }));

import CalculatorView from "./CalculatorView";

afterEach(cleanup);

const input = () => screen.getByRole("spinbutton") as HTMLInputElement;
const typeKwh = (value: string) => fireEvent.change(input(), { target: { value } });

describe("CalculatorView : bascule kWh / montant", () => {
  it("vide la saisie quand on change de mode via les onglets", () => {
    render(<CalculatorView />);
    typeKwh("1000");
    expect(input().value).toBe("1000");

    fireEvent.click(screen.getByRole("button", { name: `${MONETARY_UNIT} → kWh` }));

    expect(input().value).toBe("");
    // l'unité affichée suit le nouveau mode
    expect(screen.getByPlaceholderText("ex: 15000")).toBeTruthy();
  });

  it("vide la saisie quand on change de mode via le bouton d'inversion", () => {
    render(<CalculatorView />);
    typeKwh("150");

    fireEvent.click(screen.getByRole("button", { name: /inverser le sens de calcul/i }));

    expect(input().value).toBe("");
  });

  it("conserve la saisie quand on clique sur l'onglet déjà actif", () => {
    render(<CalculatorView />);
    typeKwh("150");

    fireEvent.click(screen.getByRole("button", { name: `kWh → ${MONETARY_UNIT}` }));

    expect(input().value).toBe("150");
  });
});
