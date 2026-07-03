function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function waitHydration() {
  cy.get("#cat-code, #prod-code, #mov-document", { timeout: 10000 }).should("exist");

  
}

function fillInput(id: string, value: string) {
  cy.get(id).should("be.visible").clear().type(value, { delay: 10 });
}

function selectOption(optionText: string) {
  cy.get('[role="combobox"]').click();
  cy.get('[role="option"]').contains(optionText).click();
}

function createCategory(lang: string, code: string, name: string) {
  cy.visit(`/${lang}/categories`);
  waitHydration();
  fillInput("#cat-code", code);
  fillInput("#cat-name", name);
  cy.get('button[type="submit"]').click();
  cy.contains(code, { timeout: 10000 }).should("be.visible");
}

describe("Products", () => {
  ["pt", "en"].forEach((lang) => {
    describe(`/${lang}`, () => {
      const catCode = `CAT-${uid()}`;

      before(() => {
        createCategory(lang, catCode, `Category ${uid()}`);
      });

      beforeEach(() => {
        cy.visit(`/${lang}/products`);
        waitHydration();
      });

      it("renders page with product form and table", () => {
        cy.contains(/Prod/).should("be.visible");
        cy.get("#prod-code").should("be.visible");
        cy.get("#prod-name").should("be.visible");
        cy.get('[role="combobox"]').should("be.visible");
      });

      it("creates a product", () => {
        const code = `PRD-${uid()}`;
        fillInput("#prod-code", code);
        fillInput("#prod-name", `Test Product ${uid()}`);
        selectOption(catCode);
        cy.get('button[type="submit"]').click();
        cy.contains(code, { timeout: 10000 }).should("be.visible");
      });

      it("edits a product via URL", () => {
        const code = `PRD-${uid()}`;
        fillInput("#prod-code", code);
        fillInput("#prod-name", `Original ${uid()}`);
        selectOption(catCode);
        cy.get('button[type="submit"]').click();
        cy.contains(code).should("be.visible");

        cy.contains(code)
          .parents("tr")
          .find("button")
          .contains(/Ed|Edit/)
          .click();

        cy.url().should("include", "?id=");
        cy.get("#prod-code").should("have.value", code);
        cy.contains(/Save|Salvar|Sav/).should("be.visible");

        const updated = `Updated Product ${uid()}`;
        fillInput("#prod-name", updated);
        cy.get("#prod-name").should("have.value", updated);
        cy.contains(/Save|Salvar|Sav/).click();
        cy.contains(updated, { timeout: 10000 }).should("be.visible");
      });

      it("deletes a product", () => {
        const code = `PDL-${uid()}`;
        fillInput("#prod-code", code);
        fillInput("#prod-name", `Delete Me ${uid()}`);
        selectOption(catCode);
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