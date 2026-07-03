declare global {
  namespace Cypress {
    interface Chainable {
      selectRadix(value: string): Chainable<void>;
    }
  }
}

Cypress.Commands.add("selectRadix", (value: string) => {
  cy.get(`[data-value="${value}"]`).click();
});

export {};