// Параметры страницы «Поддержать школу».
// Замените значения через env при сборке:
//   VITE_SUPPORT_QR_IMAGE  — URL картинки СБП-QR (выгрузите из приложения банка)
//   VITE_SUPPORT_BOOSTY    — ссылка на страницу Boosty
//   VITE_SUPPORT_YOOMONEY  — ссылка на кошелёк/виджет ЮMoney
//   VITE_SUPPORT_CARD_NOTE — текст «перевод на карту» (банк + телефон/номер)
//   VITE_SUPPORT_EMAIL     — контакт для вопросов

const env = import.meta.env

export const supportConfig = {
  qrImage: (env.VITE_SUPPORT_QR_IMAGE as string | undefined) ?? '',
  boostyUrl: (env.VITE_SUPPORT_BOOSTY as string | undefined) ?? '',
  yoomoneyUrl: (env.VITE_SUPPORT_YOOMONEY as string | undefined) ?? '',
  cardNote: (env.VITE_SUPPORT_CARD_NOTE as string | undefined) ?? '',
  email: (env.VITE_SUPPORT_EMAIL as string | undefined) ?? '',
}
