const selectorButtons = document.querySelectorAll('[data-filter], [data-room]');
for (const button of selectorButtons) {
  button.addEventListener('click', () => {
    for (const peer of selectorButtons) peer.setAttribute('aria-pressed', String(peer === button));
    if (button.dataset.filter) {
      for (const dish of document.querySelectorAll('[data-category]')) {
        dish.hidden = button.dataset.filter !== 'todos' && dish.dataset.category !== button.dataset.filter;
      }
    } else {
      const exterior = button.dataset.room === 'fachada';
      const photo = document.getElementById('room-image');
      photo.src = '../assets/' + button.dataset.room + '.webp';
      photo.alt = exterior ? 'Fachada com brises de madeira' : 'Sala integrada ao jardim';
      document.getElementById('room-caption').textContent = exterior
        ? 'Os brises filtram a luz e dão privacidade à fachada.'
        : 'As portas de vidro conectam a sala de estar ao jardim.';
    }
  });
}
const pieces = {
  vaso: ['Vaso Arco', 'Vaso escultórico com abertura circular e acabamento acetinado.', 'Altura de 28 cm · cerâmica'],
  tigela: ['Tigela Orla', 'Tigela de borda baixa com esmalte pontilhado.', 'Diâmetro de 22 cm · cerâmica'],
  jarra: ['Jarra Dobra', 'Jarra com alça angular e esmalte em tom de areia.', 'Altura de 21 cm · cerâmica']
};
for (const button of document.querySelectorAll('[data-piece]')) {
  button.addEventListener('click', () => {
    const key = button.dataset.piece;
    const [name, description, size] = pieces[key];
    const photo = document.getElementById('piece-photo');
    photo.src = '../assets/' + key + '.webp';
    photo.alt = name;
    document.getElementById('piece-name').textContent = name;
    document.getElementById('piece-description').textContent = description;
    document.getElementById('piece-size').textContent = size;
    document.getElementById('piece-dialog').showModal();
  });
}
