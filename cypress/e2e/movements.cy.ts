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

function createProduct(lang: string, code: string, name: string, catCode: string) {
  cy.visit(`/${lang}/products`);
  waitHydration();
  fillInput("#prod-code", code);
  fillInput("#prod-name", name);
  selectOption(catCode);
  cy.get('button[type="submit"]').click();
  cy.contains(code, { timeout: 10000 }).should("be.visible");
}

describe("Movements", () => {
  ["pt", "en"].forEach((lang) => {
    describe(`/${lang}`, () => {
      const catCode = `CAT-${uid()}`;
      const prodCode = `PRD-${uid()}`;

      before(() => {
        createCategory(lang, catCode, `Category ${uid()}`);
        createProduct(lang, prodCode, `Product ${uid()}`, catCode);
      });

      beforeEach(() => {
        cy.visit(`/${lang}/movements`);
        waitHydration();
      });

      it("renders page with movement form and table", () => {
        cy.contains(/Mov/).should("be.visible");
        cy.get("#mov-document").should("be.visible");
        cy.get("#mov-customer").should("be.visible");
        cy.get("#mov-quantity").should("be.visible");
      });

      it("creates a movement", () => {
        const doc = `DOC-${uid()}`;
        fillInput("#mov-document", doc);
        selectOption(prodCode);
        fillInput("#mov-customer", `Customer ${uid()}`);
        fillInput("#mov-quantity", "10");
        cy.get('button[type="submit"]').click();
        cy.contains(doc, { timeout: 10000 }).should("be.visible");
      });

      it("edits a movement via URL", () => {
        const doc = `DOC-${uid()}`;
        fillInput("#mov-document", doc);
        selectOption(prodCode);
        fillInput("#mov-customer", `Original Customer ${uid()}`);
        fillInput("#mov-quantity", "5");
        cy.get('button[type="submit"]').click();
        cy.contains(doc).should("be.visible");

        cy.contains(doc)
          .parents("tr")
          .find("button")
          .contains(/Ed|Edit/)
          .click();

        cy.url().should("include", "?id=");
        cy.get("#mov-document").should("have.value", doc);
        cy.contains(/Save|Salvar|Sav/).should("be.visible");

        const updated = `Updated Customer ${uid()}`;
        fillInput("#mov-customer", updated);
        cy.get("#mov-customer").should("have.value", updated);
        cy.contains(/Save|Salvar|Sav/).click();
        cy.contains(updated, { timeout: 10000 }).should("be.visible");
      });

      it("deletes a movement", () => {
        const doc = `DDL-${uid()}`;
        fillInput("#mov-document", doc);
        selectOption(prodCode);
        fillInput("#mov-customer", `Delete Me ${uid()}`);
        fillInput("#mov-quantity", "1");
        cy.get('button[type="submit"]').click();
        cy.contains(doc).should("be.visible");

        cy.contains(doc)
          .parents("tr")
          .find("button")
          .contains(/Excl|Delet/)
          .click();

        cy.contains(doc).should("not.exist");
      });
    });
  });
});