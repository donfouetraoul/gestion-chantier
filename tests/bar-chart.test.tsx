import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { BarChart } from "@/components/charts/BarChart";
import { StackBar } from "@/components/charts/StackBar";

const fmt = (c: number) => `${c / 100} €`;
const props = { title: "Revenus et dépenses", labels: ["janv.", "févr."], format: fmt,
  series: [{ name: "Revenus", color: "red", values: [10000, 0] }, { name: "Dépenses", color: "blue", values: [2000, 5000] }] };

describe("BarChart", () => {
  it("légende, détail au clic, tableau alternatif", () => {
    render(<BarChart {...props} />);
    expect(screen.getByRole("img", { name: "Revenus et dépenses" })).toBeInTheDocument();
    expect(within(screen.getByLabelText("Légende")).getAllByRole("listitem")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /^janv\. : Revenus 100 €, Dépenses 20 €/ }));
    expect(screen.getByText(/Revenus 100 € · Dépenses 20 €/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Voir en tableau" }));
    const row = screen.getByRole("row", { name: /févr\./ });
    expect(row).toHaveTextContent("0 €");
    expect(row).toHaveTextContent("50 €");
  });
  it("sans donnée : message clair, pas de graphique", () => {
    render(<BarChart {...props} series={[{ name: "Revenus", color: "red", values: [0, 0] }]} />);
    expect(screen.getByText("Aucune donnée pour cette période.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });
});

describe("StackBar", () => {
  it("valeurs et pourcentages en texte", () => {
    render(<StackBar title="Répartition" format={fmt} segments={[{ label: "Matériaux", value: 7500, color: "red" }, { label: "Autres", value: 2500, color: "blue" }]} />);
    expect(screen.getByText(/75 %/)).toBeInTheDocument();
    expect(screen.getByText(/25 %/)).toBeInTheDocument();
  });
  it("aucun coût", () => {
    render(<StackBar title="Répartition" format={fmt} segments={[{ label: "Matériaux", value: 0, color: "red" }]} />);
    expect(screen.getByText("Aucun coût enregistré.")).toBeInTheDocument();
  });
});
