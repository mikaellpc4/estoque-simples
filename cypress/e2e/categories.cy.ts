function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function waitHydration() {
  cy.get("#cat-code, #prod-code, #mov-document", { timeout: 10000 }).should("exist");

  
}

function fillInput(id: string, value: string) {
  cy.get(id).should("be.visible").clear().type(value, { delay: 10 });
}

describe("Categories", () => {
  ["pt", "en"].forEach((lang) => {
    describe(`/${lang}`, () => {
      beforeEach(() => {
        cy.visit(`/${lang}/categories`);
        waitHydration();
      });

      it("renders page with form and table", () => {
        cy.contains("Categ").should("be.visible");
        cy.get("#cat-code").should("be.visible");
        cy.get("#cat-name").should("be.visible");
      });

      it("creates a category", () => {
        const code = `E2E-${uid()}`;
        fillInput("#cat-code", code);
        fillInput("#cat-name", `Test ${uid()}`);
        cy.get('button[type="submit"]').click();
        cy.contains(code, { timeout: 10000 }).should("be.visible");
      });

      it("edits a category via URL", () => {
        const code = `E2E-${uid()}`;
        fillInput("#cat-code", code);
        fillInput("#cat-name", `Original ${uid()}`);
        cy.get('button[type="submit"]').click();
        cy.contains(code).should("be.visible");

        cy.contains(code)
          .parents("tr")
          .find("button")
          .contains(/Ed|Edit/)
          .click();

        cy.url().should("include", "?id=");
        cy.get("#cat-code").should("have.value", code);
        cy.contains(/Save|Salvar|Sav/).should("be.visible");

        const updated = `Updated ${uid()}`;
        fillInput("#cat-name", updated);
        cy.contains(/Save|Salvar|Sav/).click();
        cy.contains(updated).should("be.visible");
      });

      it("deletes a category", () => {
        const code = `DEL-${uid()}`;
        fillInput("#cat-code", code);
        fillInput("#cat-name", `Delete Me ${uid()}`);
        cy.get('button[type="submit"]').click();
        cy.contains(code).should("be.visible");

        cy.contains(code)
          .parents("tr")
          .find("button")
          .contains(/Excl|Delet/)
          .click();

        cy.contains(code).should("not.exist");
      });
    });
  });
});