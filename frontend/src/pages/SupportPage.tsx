import { supportConfig } from '../supportConfig'

export function SupportPage() {
  const { qrImage, boostyUrl, yoomoneyUrl, cardNote, email } = supportConfig
  const hasAny = Boolean(qrImage || boostyUrl || yoomoneyUrl || cardNote)

  return (
    <section className="profile support-page">
      <h1>Поддержать школу</h1>
      <p className="auth-sub">
        Все уроки и задачи сайта бесплатны и остаются бесплатными. Школу развивают на энтузиазме:
        запись, монтаж уроков, новые задачи, сервер. Если материалы оказались полезными —
        любая поддержка поможет делать больше.
      </p>

      {!hasAny && (
        <div className="admin-card support-placeholder">
          <p>Способы поддержки скоро появятся на этой странице.</p>
          {email && (
            <p>
              Вопросы о поддержке и партнёрстве: <a href={`mailto:${email}`}>{email}</a>
            </p>
          )}
        </div>
      )}

      {hasAny && (
        <div className="support-grid">
          {qrImage && (
            <div className="admin-card support-card">
              <h2>СБП — перевод по QR</h2>
              <img src={qrImage} alt="QR для перевода по СБП" className="support-qr" />
              <p>Наведите камеру банковского приложения на QR-код и укажите любую сумму.</p>
            </div>
          )}
          {boostyUrl && (
            <div className="admin-card support-card">
              <h2>Boosty</h2>
              <p>
                Регулярная поддержка и закрытые посты — на нашей странице Boosty.
              </p>
              <a href={boostyUrl} target="_blank" rel="noopener noreferrer" className="admin-button">
                Открыть Boosty
              </a>
            </div>
          )}
          {yoomoneyUrl && (
            <div className="admin-card support-card">
              <h2>ЮMoney</h2>
              <p>Разовый перевод через ЮMoney.</p>
              <a href={yoomoneyUrl} target="_blank" rel="noopener noreferrer" className="admin-button">
                Открыть ЮMoney
              </a>
            </div>
          )}
          {cardNote && (
            <div className="admin-card support-card">
              <h2>Перевод на карту</h2>
              <p>{cardNote}</p>
            </div>
          )}
        </div>
      )}

      {email && (
        <p className="support-contact">
          Вопросы: <a href={`mailto:${email}`}>{email}</a>
        </p>
      )}
    </section>
  )
}
