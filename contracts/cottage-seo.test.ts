import { describe, expect, it } from "vitest";
import {
  buildCottageH1,
  buildCottageSeoDescription,
  buildCottageSlug,
  cleanImportedDescription,
  detectCottageTags,
  extractLocality,
  safeJsonLd,
  transliterate,
} from "./cottage-seo";

describe("transliterate и buildCottageSlug", () => {
  it("транслитерирует кириллицу и м²", () => {
    expect(transliterate("Коттедж 600 м² у озера")).toBe("kottedzh-600-m2-u-ozera");
  });

  it("строит уникальный slug с id в конце", () => {
    const slug = buildCottageSlug({
      id: 10,
      title: "Коттедж 600 м² на участке 15 сот.",
      district: "Выборгский район",
      locality: "Матросово",
    });
    expect(slug).toBe("kottedzh-600-m2-na-uchastke-15-sot-matrosovo-10");
    expect(slug.length).toBeLessThanOrEqual(110);
  });
});

describe("cleanImportedDescription", () => {
  it("заменяет битые знаки вопроса в начале строк на маркеры списка", () => {
    const input = "В доме вас ожидают:\n?бассейн\n?сауна\n\n\nID объекта 1215";
    expect(cleanImportedDescription(input)).toBe(
      "В доме вас ожидают:\n• бассейн\n• сауна",
    );
  });

  it("возвращает null для пустой строки", () => {
    expect(cleanImportedDescription("   ")).toBeNull();
    expect(cleanImportedDescription(null)).toBeNull();
  });
});

describe("extractLocality", () => {
  it("находит посёлок в адресе Ленобласти", () => {
    expect(
      extractLocality(
        "Ленинградская область, Приозерский район, посёлок Сосново, улица коттеджный поселок Сосновские Горки",
        "Приозерский район",
      ),
    ).toBe("Сосново");
  });

  it("находит станцию Матросово", () => {
    expect(
      extractLocality(
        "Ленинградская область, Выборгский район, посёлок при железнодорожной станции Матросово, улица Тихая, 62",
        "Выборгский район",
      ),
    ).toBe("Матросово");
  });

  it("находит Зеленогорск в Санкт-Петербурге", () => {
    expect(extractLocality("Санкт-Петербург, Зеленогорск, улица Ленина, 1", "Курортный район")).toBe(
      "Зеленогорск",
    );
  });

  it("не принимает СНТ за населённый пункт", () => {
    expect(
      extractLocality(
        "Ленинградская область, Всеволожский район, садоводческое некоммерческое товарищество Контакт, 96",
        "Всеволожский район",
      ),
    ).toBeNull();
  });
});

describe("detectCottageTags", () => {
  const base = {
    title: "Дом",
    description: "",
    address: null,
    amenities: null,
    beds: 10,
    hasBanya: true,
    hasPool: false,
  };

  it("не помечает дом как доступный для шумных компаний, если есть запрет", () => {
    const tags = detectCottageTags({
      ...base,
      description: "Можно пошуметь днём, но шумным компаниям не сдаём. Нельзя шуметь после 22:00.",
    });
    expect(tags.partyFriendly).toBe(false);
  });

  it("распознаёт берег озера и коттеджный посёлок", () => {
    const tags = detectCottageTags({
      ...base,
      address: "Приозерский район, коттеджный посёлок Сосновские Горки",
      description: "Уютный дом на берегу озера с баней и детской площадкой.",
    });
    expect(tags.nearWater).toBe(true);
    expect(tags.gatedCommunity).toBe(true);
    expect(tags.kidsFriendly).toBe(true);
  });
});

describe("buildCottageH1 и JSON-LD", () => {
  it("не оборачивает технический заголовок в кавычки-ёлочки", () => {
    expect(
      buildCottageH1({ title: "Дом 100 м² на участке 8 сот.", district: "Приозерский район", locality: "Сосново" }),
    ).toBe("Дом 100 м² на участке 8 сот. — аренда посуточно, Сосново");
  });

  it("формирует H1 для именного коттеджа", () => {
    expect(
      buildCottageH1({ title: "у озера", district: "Выборгский район", locality: null }),
    ).toBe("Коттедж «У озера» — аренда посуточно, Выборгский район");
  });

  it("экранирует открывающие угловые скобки в JSON-LD", () => {
    expect(safeJsonLd({ name: "</script><script>alert(1)</script>" })).not.toContain("<");
  });

  it("укладывает description в 160 символов (с многоточием — 161)", () => {
    const desc = buildCottageSeoDescription({
      id: 1,
      title: "Очень длинное название загородного коттеджа с панорамными окнами и видом на лес",
      district: "Ленинградская область",
      locality: "Всеволожск",
      bedrooms: 5,
      beds: 12,
      priceWeekday: 15000,
      hasPool: true,
    });
    expect(desc.length).toBeLessThanOrEqual(161);
    expect(desc.replace(/\u00A0/g, " ")).toContain("15 000 ₽");
  });
});
