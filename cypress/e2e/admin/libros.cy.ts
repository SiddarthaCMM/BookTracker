describe('📚 Tab2 - Biblioteca general (Admin)', () => {
  beforeEach(() => {
    cy.mockApi('POST', 'login.php', { success: true, user_id: 1, token: 't', role: 'admin', message: 'ok' });
    cy.mockApi('GET', 'libros_api.php', { success: true, data: [
      { id: 1, titulo: 'El Principito', autor: 'Saint-Exupéry', isbn: '978-123', paginas_totales: 96, paginas_leidas: 50, estado: 'Leyendo', calificacion: 4, portada_url: '', usuario_id: 2, usuario_nombre: 'Lector Uno', usuario_email: 'user@test.com' },
    ]});
    cy.login('admin@test.com', '123456', 'admin');
    cy.visit('/tabs/tab2');
  });

  it('lista los libros con su dueño y sus datos', () => {
    cy.contains('El Principito').should('be.visible');
    cy.contains('Saint-Exupéry').should('be.visible');
    cy.contains('Lector Uno').should('be.visible');
    cy.contains('96 páginas').should('be.visible');
  });

  it('el admin NO ve estado ni progreso de lectura', () => {
    cy.get('.progress-bar').should('not.exist');
    cy.get('.status-badge').should('not.exist');
    cy.contains('Leyendo').should('not.exist');
  });

  it('el admin NO puede añadir libros a una estantería', () => {
    cy.contains('Añadir Libro').should('not.exist');
  });

  it('edita los datos del libro (PATCH)', () => {
    cy.mockApi('PATCH', 'libros_api.php*', { success: true, message: 'actualizado' });
    cy.get('ion-icon[name="create-outline"]').first().click({ force: true });
    cy.get('ion-modal').should('be.visible');
    cy.typeIonInput('Páginas Totales', '120');
    cy.get('ion-modal').contains('Guardar Cambios').click({ force: true });
    cy.waitForToast('actualizado');
  });

  it('el modal de edición no muestra estado, progreso ni calificación', () => {
    cy.get('ion-icon[name="create-outline"]').first().click({ force: true });
    cy.get('ion-modal').should('be.visible');
    cy.get('ion-modal').contains('Páginas Leídas').should('not.exist');
    cy.get('ion-modal').contains('Estado').should('not.exist');
    cy.get('ion-modal').contains('Calificación').should('not.exist');
  });

  it('no permite dejar menos páginas de las que el lector ya leyó', () => {
    cy.get('ion-icon[name="create-outline"]').first().click({ force: true });
    cy.typeIonInput('Páginas Totales', '30'); // el lector va en la 50
    cy.get('ion-modal').contains('Guardar Cambios').click({ force: true });
    cy.waitForToast('no puede ser menor');
  });

  it('elimina libro con confirmación (DELETE)', () => {
    cy.mockApi('DELETE', 'libros_api.php*', { success: true, message: 'eliminado' });
    cy.get('ion-icon[name="trash-outline"]').first().click({ force: true });
    cy.get('ion-alert').contains('button', 'Eliminar').click({ force: true });
    cy.waitForToast('eliminado');
  });
});