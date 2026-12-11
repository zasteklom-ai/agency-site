import { PageMeta } from "@/components/PageMeta";
import { CONTACTS, LEGAL, PRIVACY_POLICY_VERSION, SITE_URL } from "@/config";

export default function Privacy() {
  return (
    <div className="min-h-screen pt-20">
      <PageMeta
        title="Политика обработки персональных данных — Города Мира"
        description="Политика обработки и защиты персональных данных посетителей сайта goroda-mira.ru в соответствии с Федеральным законом № 152-ФЗ."
        path="/privacy"
      />
      <div className="bg-[#141414] py-16">
        <div className="container-site">
          <p className="text-xs uppercase tracking-[0.3em] text-[#45c1af]">Документы</p>
          <h1 className="font-display mt-3 text-3xl font-bold text-white sm:text-4xl">
            Политика обработки персональных данных
          </h1>
          <p className="mt-4 text-sm text-white/50">Версия {PRIVACY_POLICY_VERSION} · Действует с 10 декабря 2026 г.</p>
        </div>
      </div>

      <article className="container-site max-w-4xl space-y-8 py-14 text-sm leading-relaxed text-[#1f1f1f]/75">
        <section>
          <h2 className="font-display text-xl font-bold text-[#1f1f1f]">1. Общие положения</h2>
          <p className="mt-3">
            Настоящая Политика обработки персональных данных (далее — «Политика») определяет порядок обработки и защиты
            персональных данных посетителей сайта {SITE_URL} (далее — «Сайт»), оператором которого является{" "}
            {LEGAL.entityName} (далее — «Оператор»). Политика разработана в соответствии с Федеральным законом РФ от
            27.07.2006 № 152-ФЗ «О персональных данных».
          </p>
          {LEGAL.inn ? (
            <p className="mt-2">
              Реквизиты оператора: {LEGAL.entityName}, ИНН {LEGAL.inn}
              {LEGAL.ogrn ? `, ОГРН ${LEGAL.ogrn}` : ""}
              {LEGAL.legalAddress ? `, адрес: ${LEGAL.legalAddress}` : ""}.
            </p>
          ) : null}
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#1f1f1f]">2. Какие данные мы собираем</h2>
          <p className="mt-3">
            Оператор собирает только минимально необходимые для обработки заявки данные, которые посетитель добровольно
            указывает в формах Сайта:
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            <li>имя;</li>
            <li>номер телефона;</li>
            <li>желаемые даты заезда и выезда, количество гостей и текст обращения (по желанию).</li>
          </ul>
          <p className="mt-3">
            При согласии посетителя на использование cookie сервис Яндекс.Метрика собирает обезличенные технические данные:
            источник перехода, просмотренные страницы, тип устройства и действия на сайте. До получения согласия счётчик
            Яндекс.Метрики не загружается.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#1f1f1f]">3. Цели и правовые основания обработки</h2>
          <p className="mt-3">Персональные данные обрабатываются в следующих целях:</p>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            <li>обработка заявки на подбор и бронирование коттеджа, обратная связь по телефону;</li>
            <li>заключение и исполнение договора аренды (бронирования);</li>
            <li>анализ качества работы Сайта и улучшение сервиса (на основании согласия на cookie).</li>
          </ul>
          <p className="mt-3">
            Правовым основанием обработки является согласие субъекта персональных данных (ст. 6, 9 ФЗ № 152-ФЗ), которое
            фиксируется в момент отправки формы: дата и время, версия Политики, IP-адрес и хеш номера телефона. Сам номер
            телефона в журнале согласий не хранится.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#1f1f1f]">4. Сроки хранения и порядок удаления</h2>
          <p className="mt-3">
            Данные заявок хранятся не более {LEGAL.leadsRetentionMonths} месяцев с даты последнего контакта с посетителем,
            после чего удаляются или обезличиваются, если более длительный срок не требуется для исполнения договора или
            соблюдения требований законодательства РФ. Базы данных размещаются на серверах, расположенных на территории
            Российской Федерации.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#1f1f1f]">5. Передача третьим лицам</h2>
          <p className="mt-3">
            Оператор не продаёт и не передаёт персональные данные третьим лицам для маркетинга. Данные могут передаваться
            только лицам, участвующим в исполнении заявки (собственнику выбранного объекта, хостинг-провайдеру и сервисам
            уведомлений) на основании договоров и в объёме, необходимом для обработки обращения.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-bold text-[#1f1f1f]">6. Права субъекта и отзыв согласия</h2>
          <p className="mt-3">
            Вы вправе запросить уточнение, блокирование или удаление своих персональных данных, а также отозвать согласие
            на их обработку, направив запрос на{" "}
            <a href={`mailto:${CONTACTS.email}`} className="text-[#1f7567] underline underline-offset-2">
              {CONTACTS.email}
            </a>{" "}
            или позвонив по телефону{" "}
            <a href={`tel:${CONTACTS.phoneRaw}`} className="text-[#1f7567] underline underline-offset-2">
              {CONTACTS.phoneDisplay}
            </a>
            . Отзыв согласия фиксируется в журнале согласий с указанием даты отзыва.
          </p>
        </section>
      </article>
    </div>
  );
}
