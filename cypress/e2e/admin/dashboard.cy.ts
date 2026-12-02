describe('📊 Tab3 - Dashboard (Admin)', () => {
  // Fecha de hoy en formato YYYY-MM-DD (igual que created_at de la BD)
  const hoy = new Date();
  const dd = (n: number) => String(n).padStart(2, '0');
  const hoyStr = `${hoy.getFullYear()}-${dd(hoy.getMonth() + 1)}-${dd(hoy.getDate())}`;

  beforeEach(() => {
    cy.mockApi('POST', 'login.php', { success: true, user_id: 1, token: 't', role: 'admin', message: 'ok' });
    cy.mockApi('GET', 'usuarios_api.php', { success: true, data: [
      { id: 1, email: 'admin@test.com', created_at: '2026-01-01' },
      { id: 2, email: 'user@test.com', created_at: hoyStr },
    ]});
    cy.mockApi('GET', 'libros_api.php', { success: true, data: [
      { id: 1, titulo: 'El Principito', autor: 'Saint-Exupéry', isbn: '978-123', paginas_totales: 96, paginas_leidas: 50, estado: 'Leyendo', calificacion: 4, portada_url: '', usuario_id: 2, usuario_nombre: 'Lector Uno', usuario_email: 'user@test.com' },
      { id: 2, titulo: 'Cien Años de Soledad', autor: 'García Márquez', isbn: '', paginas_totales: 0, paginas_leidas: 0, estado: 'Pendiente', calificacion: 0, portada_url: 'http://x/y.png', usuario_id: 2, usuario_nombre: 'Lector Uno', usuario_email: 'user@test.com' },
    ]});
    cy.login('admin@test.com', '123456', 'admin');
    cy.visit('/tabs/tab3');
  });

  it('muestra las tarjetas de la plataforma', () => {
    cy.contains('Usuarios registrados').should('be.visible');
    cy.contains('Nuevos (7 días)').should('be.visible');
    cy.contains('Libros en la plataforma').should('be.visible');
    cy.contains('Títulos distintos').should('be.visible');
  });

  it('NO muestra información de lectura de un usuario', () => {
    cy.contains('Leyendo Ahora').should('not.exist');
    cy.contains('Libros Leídos').should('not.exist');
    cy.contains('Libros por estado').should('not.exist');
    cy.contains('Calificaciones').should('not.exist');
  });

  it('cuenta correctamente usuarios y libros', () => {
    cy.contains('.metric-card', 'Usuarios registrados').find('.metric-value').should('have.text', '2');
    cy.contains('.metric-card', 'Nuevos (7 días)').find('.metric-value').should('have.text', '1');
    cy.contains('.metric-card', 'Libros en la plataforma').find('.metric-value').should('have.text', '2');
    cy.contains('.metric-card', 'Títulos distintos').find('.metric-value').should('have.text', '2');
  });

  it('dibuja los 7 días de registros', () => {
    cy.get('.week-chart .bar-col').should('have.length', 7);
  });

  it('lista los libros más agregados y la calidad del catálogo', () => {
    cy.contains('Libros más agregados').should('be.visible');
    cy.contains('El Principito').should('be.visible');
    cy.contains('Calidad del catálogo').should('be.visible');
    cy.contains('Sin portada').should('be.visible');
  });
});