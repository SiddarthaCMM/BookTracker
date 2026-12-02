describe('⭐ User-Biblioteca: calificación y progreso', () => {
  beforeEach(() => {
    cy.fixture('books.json').then((books) => {
      cy.mockApi('POST', 'login.php', { success: true, user_id: 2, token: 't', role: 'user', message: 'ok' });
      cy.mockApi('GET', 'libros_api.php', books);
    });
    cy.login('user@test.com', '123456', 'user');
    cy.visit('/user-tabs/biblioteca');
  });

  it('califica un libro con estrellas (PATCH)', () => {
    cy.mockApi('PATCH', 'libros_api.php*', { success: true, message: 'ok' });
    cy.get('.lib-card').first().find('.star').eq(2).click({ force: true });
    cy.waitForToast('Calificación guardada');
  });

  it('tocar la misma estrella quita la calificación', () => {
    cy.mockApi('PATCH', 'libros_api.php*', { success: true, message: 'ok' });
    // El Principito ya tiene 4 estrellas en el fixture
    cy.get('.lib-card').first().find('.star').eq(3).click({ force: true });
    cy.waitForToast('Calificación quitada');
  });

  it('muestra la barra de progreso con páginas leídas / totales', () => {
    cy.get('.lib-card').first().find('.progress-track').should('exist');
    cy.contains('50 / 96').should('be.visible');
  });

  it('un libro "Leyendo" sin total de páginas pide el total para activar la barra', () => {
    cy.mockApi('GET', 'libros_api.php', { success: true, data: [
      { id: 9, titulo: 'Libro sin páginas', autor: 'Anónimo', isbn: '', paginas_totales: 0, paginas_leidas: 0, estado: 'Leyendo', calificacion: 0, portada_url: '' },
    ]});
    cy.visit('/user-tabs/biblioteca');
    cy.contains('Total de páginas').should('be.visible');
    cy.get('.progress-track').should('not.exist');
  });
});