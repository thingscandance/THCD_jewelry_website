// Тексты страницы и книга. ru — основной язык, en — по кнопке.
window.WORDS = {
  ui: {
    ru: { title: 'Гадание · THCD', h: 'Гадание', ask: 'Нажми на экран и держи, чтобы расплавить серебро', askMouse: 'Нажми мышью и держи, чтобы расплавить серебро', then: 'Задумай вопрос и веди пальцем: серебро растёт и листает книгу. Отпусти на любой странице.', thenMouse: 'Задумай вопрос и веди мышью: серебро растёт и листает книгу. Отпусти на любой странице.', page: 'страница', of: 'из', stage: 'Держи палец на экране или пробел',
      sound: 'звук', on: 'вкл', off: 'выкл', other: 'EN', otherLabel: 'Switch to English', hold: 'держи', lead: 'веди', go: 'отпусти',
      whyH: 'Почему эта книга',
      why1: 'Это лекция Жиля Делёза о металле. Он говорит, что металл заставляет думать о материи как о непрерывном изменении: его плавят, куют, закаливают, и всё это время он продолжает меняться.',
      src: 'Жиль Делёз, семинар в Венсене, 27 февраля 1979 года. The Deleuze Seminars, CC0. Перевод с французского.', srcLink: 'Читать лекцию',
      gift: 'Скидка на любое украшение. Действует только офлайн, на маркете, за столом THCD.', payH: 'Оплата переводом', copy: 'Скопировать номер счёта', copied: 'Скопировано', select: 'Выдели номер и скопируй', payNote: 'Сумму со скидкой назовут за столом THCD.', keep: 'Сохранить картинку', again: 'Ещё раз', shop: 'Магазин',
      save: 'задержи палец на картинке, чтобы сохранить', share: 'Поделиться', back: 'Назад' },
    en: { title: 'Fortune telling · THCD', h: 'Fortune<br>telling', ask: 'Press and hold the screen to melt the silver', askMouse: 'Press and hold the mouse to melt the silver', then: 'Think of a question and move your finger: the silver grows and turns the pages. Let go on any page.', thenMouse: 'Think of a question and move the mouse: the silver grows and turns the pages. Let go on any page.', page: 'page', of: 'of', stage: 'Hold a finger on the screen, or the space bar',
      sound: 'sound', on: 'on', off: 'off', other: 'RU', otherLabel: 'Переключить на русский', hold: 'hold', lead: 'lead it', go: 'let go',
      whyH: 'Why this book',
      why1: 'It is a lecture by Gilles Deleuze about metal. He says that metal makes us think of matter as continuous variation: it is melted, forged and quenched, and it keeps changing all the way through.',
      src: 'Gilles Deleuze, seminar at Vincennes, 27 February 1979. Translated by Timothy S. Murphy and Charles J. Stivale. The Deleuze Seminars, CC0.', srcLink: 'Read the lecture',
      gift: 'Discount on any piece. Valid offline only, at the market, at the THCD table.', payH: 'Pay by bank transfer', copy: 'Copy the account number', copied: 'Copied', select: 'Select the number and copy it', payNote: 'Ask for the price with your discount at the THCD table.', keep: 'Save the picture', again: 'Again', shop: 'Shop',
      save: 'hold the picture to save it', share: 'Share', back: 'Back' }
  },
  // Книга лежит в book-ru.txt и book-en.txt, 20 строк на страницу. Текст не отобран и не изменён.
  discount: 5                                                      // скидка, %
};
