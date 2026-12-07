import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { KebabMenu } from "@/components/ui/KebabMenu";
import { Accordion } from "@/components/ui/Accordion";

describe("KebabMenu", () => {
  const setup = () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <KebabMenu
        actions={[
          { label: "Modifier", onSelect: onEdit },
          { label: "Supprimer", onSelect: onDelete, danger: true },
        ]}
      />,
    );
    return { onEdit, onDelete };
  };
  it("s'ouvre, déclenche l'action puis se referme", () => {
    const { onEdit } = setup();
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Modifier" }));
    expect(onEdit).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
  });
  it("se ferme avec Échap et au clic extérieur", () => {
    setup();
    const trigger = screen.getByRole("button", { name: "Actions" });
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(trigger);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });
  it("expose l'état aria-expanded", () => {
    setup();
    const trigger = screen.getByRole("button", { name: "Actions" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });
});

describe("Accordion", () => {
  it("est replié par défaut puis se déplie/replie", () => {
    render(<Accordion title="Salon">Contenu</Accordion>);
    const header = screen.getByRole("button", { name: /Salon/ });
    expect(screen.queryByText("Contenu")).toBeNull();
    fireEvent.click(header);
    expect(screen.getByText("Contenu")).toBeInTheDocument();
    expect(header).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(header);
    expect(screen.queryByText("Contenu")).toBeNull();
  });
  it("peut démarrer déplié et afficher des actions", () => {
    render(<Accordion title="Cuisine" defaultOpen actions={<button>⋮</button>}>Détail</Accordion>);
    expect(screen.getByText("Détail")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "⋮" })).toBeInTheDocument();
  });
});
