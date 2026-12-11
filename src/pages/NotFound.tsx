import { Link } from "react-router";
import { PageMeta } from "@/components/PageMeta";

export default function NotFound() {
  return (
    <div className="container-site flex min-h-[70vh] flex-col items-center justify-center py-32 text-center">
      <PageMeta
        title="Страница не найдена — Города Мира"
        description="Запрашиваемая страница не существует или была перемещена. Перейдите в каталог коттеджей посуточно в СПб и Ленобласти."
        path="/404"
        noindex
      />
      <p className="text-xs uppercase tracking-[0.35em] text-[#1f7567]">Ошибка 404</p>
      <h1 className="font-display mt-4 text-4xl font-bold text-[#1f1f1f] sm:text-5xl">
        Страница не найдена
      </h1>
      <p className="mt-5 max-w-md text-sm leading-relaxed text-[#1f1f1f]/60">
        Возможно, объект снят с публикации или адрес введён с ошибкой. Посмотрите актуальные коттеджи в каталоге или популярные подборки.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Link to="/catalog" className="btn-brand">
          В каталог коттеджей
        </Link>
        <Link to="/cottages-s-banej" className="btn-outline-brand">
          Коттеджи с баней
        </Link>
        <Link to="/" className="btn-outline-brand">
          На главную
        </Link>
      </div>
    </div>
  );
}
