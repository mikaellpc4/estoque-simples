it("allows repeated product codes on creation and update", () => {
  cy.env(["TEST_EMAIL", "TEST_PASSWORD"]).then(({ TEST_EMAIL, TEST_PASSWORD }) => {
    cy.request({
      method: "POST",
      url: "/api/login",
      body: { email: TEST_EMAIL, password: TEST_PASSWORD },
      log: false,
    });
  });

  const url = "/api/products";
  const body = {
    code: `EXT-${crypto.randomUUID()}`,
    name: "CORR INV SINCR 50 CM",
    categoryId: null,
    description: "",
    unit: "",
    minimumStock: "0",
    location: "",
  };

  cy.request("POST", url, body).then(({ body: first }) => {
    cy.request("POST", url, body).then(({ body: second, status }) => {
      expect(status).to.eq(201);
      expect(second).not.to.have.property("legacyCode");
      expect(second.id).not.to.eq(first.id);
      cy.request("PUT", url, { id: second.id, code: body.code + "-edit" });
      cy.request("PUT", url, { id: second.id, code: body.code });
      cy.request({ url, qs: { code: body.code } }).then(({ body: rows }) => {
        expect(rows.map((row: { id: string }) => row.id))
          .to.have.members([first.id, second.id]);
      });
      cy.request("DELETE", `${url}?id=${first.id}`);
      cy.request("DELETE", `${url}?id=${second.id}`);
      cy.request("POST", url, body).then(({ body: third }) => {
        cy.request("DELETE", `${url}?id=${third.id}`);
      });
    });
  });
});
