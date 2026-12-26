// Тексты страницы и книга. ru — основной язык, en — по кнопке.
window.WORDS = {
  ui: {
    ru: { title: 'Гадание · THCD', h: 'Гадание', ask: 'Для гадания<br>расплавьте серебро<br>нажатием', askMouse: 'Для гадания<br>расплавьте серебро<br>нажатием', then: 'Задумайте вопрос. Нажмите на экран, держите и ведите пальцем: серебро растёт и листает книгу. Отпустите на любой странице.', thenMouse: 'Задумайте вопрос. Нажмите мышью, держите и ведите: серебро растёт и листает книгу. Отпустите на любой странице.', page: 'страница', of: 'из', stage: 'Держите палец на экране или пробел',
      sound: 'звук', on: 'вкл', off: 'выкл', other: 'EN', otherLabel: 'Switch to English', hold: 'держите', lead: 'ведите', go: 'отпустите',
      whyH: 'Почему эта книга',
      why1: 'Это лекция Жиля Делёза о металле. Он говорит, что металл заставляет думать о материи как о непрерывном изменении: его плавят, куют, закаливают, и всё это время он продолжает меняться.',
      src: 'Жиль Делёз, семинар в Венсене, 27 февраля 1979 года. The Deleuze Seminars, CC0. Перевод с французского: устная речь разбита на короткие отрывки и местами упрощена.', srcLink: 'Читать лекцию',
      gift: 'Скидка на любое украшение. Действует только офлайн, на маркете, за столом THCD.', payH: 'Оплата переводом', copy: 'Скопировать номер счёта', copied: 'Скопировано', select: 'Выделите номер и скопируйте', payNote: 'Сумму со скидкой назовут за столом THCD.', keep: 'Сохранить картинку', again: 'Ещё раз', shop: 'Магазин',
      about: 'о чём это', aboutH: 'О чём это',
      save: 'задержите палец на картинке, чтобы сохранить', share: 'Поделиться', back: 'Назад' },
    en: { title: 'Fortune telling · THCD', h: 'Fortune<br>telling', ask: 'To have your fortune told, melt the silver by pressing', askMouse: 'To have your fortune told, melt the silver by pressing', then: 'Think of a question. Press the screen, hold and move your finger: the silver grows and turns the pages. Let go on any page.', thenMouse: 'Think of a question. Press the mouse, hold and move it: the silver grows and turns the pages. Let go on any page.', page: 'page', of: 'of', stage: 'Hold a finger on the screen, or the space bar',
      sound: 'sound', on: 'on', off: 'off', other: 'RU', otherLabel: 'Переключить на русский', hold: 'hold', lead: 'lead it', go: 'let go',
      whyH: 'Why this book',
      why1: 'It is a lecture by Gilles Deleuze about metal. He says that metal makes us think of matter as continuous variation: it is melted, forged and quenched, and it keeps changing all the way through.',
      src: 'Gilles Deleuze, seminar at Vincennes, 27 February 1979. The Deleuze Seminars, CC0. After the translation by Timothy S. Murphy and Charles J. Stivale, divided into short passages and simplified in places.', srcLink: 'Read the lecture',
      gift: 'Discount on any piece. Valid offline only, at the market, at the THCD table.', payH: 'Pay by bank transfer', copy: 'Copy the account number', copied: 'Copied', select: 'Select the number and copy it', payNote: 'Ask for the price with your discount at the THCD table.', keep: 'Save the picture', again: 'Again', shop: 'Shop',
      about: 'what it means', aboutH: 'What it means',
      save: 'hold the picture to save it', share: 'Share', back: 'Back' }
  },
  // Книга лежит в book-ru.txt и book-en.txt: один отрывок на строку, в обоих файлах в одном порядке. Каждый отрывок понятен сам по себе.
  // Объяснения к отрывкам лежат в about-ru.txt и about-en.txt: номер первого отрывка (строка книги минус один) | текст.
  discount: 5                                                      // скидка, %
};
