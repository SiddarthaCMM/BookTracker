describe('📊 Dashboard del usuario', () => {
  beforeEach(() => {
    cy.fixture('books.json').then((books) => {
      cy.mockApi('POST', 'login.php', { success: true, user_id: 2, token: 't', role: 'user', message: 'ok' });
      cy.mockApi('GET', 'libros_api.php', books);
    });
    cy.login('user@test.com', '123456', 'user');
    cy.visit('/user-tabs/dashboard');
  });

  it('muestra los indicadores de lectura del usuario', () => {
    cy.contains('Leyendo ahora').should('be.visible');
    cy.contains('Libros leídos').should('be.visible');
    cy.contains('Por leer').should('be.visible');
    cy.contains('Páginas leídas').should('be.visible');
  });

  it('muestra el libro que está leyendo con su progreso', () => {
    cy.contains('El Principito').should('be.visible');
    cy.contains('50 / 96').should('be.visible');
  });

  it('NO muestra métricas de administración', () => {
    cy.contains('Usuarios Totales').should('not.exist');
    cy.contains('Nuevos Usuarios').should('not.exist');
  });

  it('sin libros muestra el mensaje vacío', () => {
    cy.mockApi('GET', 'libros_api.php', { success: true, data: [] });
    cy.visit('/user-tabs/dashboard');
    cy.contains('Aún no hay nada que mostrar').should('be.visible');
  });

  it('el usuario ve la pestaña Dashboard', () => {
    cy.get('ion-tab-button[tab="dashboard"]').should('exist');
  });
});

describe('🛡️ Cada rol ve su propio dashboard', () => {
  it('el admin no entra al dashboard del usuario', () => {
    cy.mockApi('POST', 'login.php', { success: true, user_id: 1, token: 't', role: 'admin', message: 'ok' });
    cy.login('admin@test.com', '123456', 'admin');
    cy.visit('/user-tabs/dashboard');
    cy.url().should('include', '/tabs');
    cy.url().should('not.include', '/user-tabs/dashboard');
  });

  it('el usuario no entra al dashboard del admin', () => {
    cy.mockApi('POST', 'login.php', { success: true, user_id: 2, token: 't', role: 'user', message: 'ok' });
    cy.login('user@test.com', '123456', 'user');
    cy.visit('/tabs/tab3');
    cy.url().should('include', '/user-tabs');
  });
});