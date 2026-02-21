import * as duneAuth from "@cognite/dune";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock(import("@cognite/dune"));

describe("App", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("renders ISA explorer UI", async () => {
    vi.mocked(duneAuth.useDune).mockReturnValue({
      sdk: { project: "isa-project", dataModels: {}, containers: {} } as any,
      isLoading: false,
    });
    render(<App />);
    expect(screen.getByText("Data model explorer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Load ISA models" })).toBeInTheDocument();
  });
});

