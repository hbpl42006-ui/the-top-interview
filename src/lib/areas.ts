/**
 * Places of the Kushinagar district, by the name they have in the admin panel.
 * A place gets its button on the home page as soon as it exists there.
 */
const AREAS = [
  { slug: "kushinagar", en: "Kushinagar", hi: "कुशीनगर" },
  { slug: "padrauna", en: "Padrauna", hi: "पडरौना" },
  { slug: "kasya", en: "Kasya", hi: "कसया" },
  { slug: "hata", en: "Hata", hi: "हाटा" },
  { slug: "tamkuhi-raj", en: "Tamkuhi Raj", hi: "तमकुही राज" },
  { slug: "fazilnagar", en: "Fazilnagar", hi: "फाजिलनगर" },
  { slug: "seorahi", en: "Seorahi", hi: "सेवरही" },
  { slug: "dudahi", en: "Dudahi", hi: "दुदही" },
  { slug: "khadda", en: "Khadda", hi: "खड्डा" },
  { slug: "kaptanganj", en: "Kaptanganj", hi: "कप्तानगंज" },
  { slug: "ramkola", en: "Ramkola", hi: "रामकोला" },
  { slug: "vishunpura", en: "Vishunpura", hi: "विशुनपुरा" },
  { slug: "nebua-naurangia", en: "Nebua Naurangia", hi: "नेबुआ नौरंगिया" },
  { slug: "motichak", en: "Motichak", hi: "मोतीचक" },
  { slug: "sukrauli", en: "Sukrauli", hi: "सुकरौली" },
] as const;

const PLACES_HI: Record<string, string> = {
  "Uttar Pradesh": "उत्तर प्रदेश", Lucknow: "लखनऊ", Kanpur: "कानपुर", Varanasi: "वाराणसी", Noida: "नोएडा", Prayagraj: "प्रयागराज", "New Delhi": "नई दिल्ली", Delhi: "दिल्ली",
};

const CATEGORIES_HI: Record<string, string> = {
  "Ground Reports": "ग्राउंड रिपोर्ट", "Breaking News": "ब्रेकिंग", "Local News": "स्थानीय", "National News": "देश", Interviews: "इंटरव्यू", "Special Reports": "स्पेशल रिपोर्ट",
  "Public Issues": "जनहित", Politics: "राजनीति", Education: "शिक्षा", Technology: "टेक्नोलॉजी", Business: "कारोबार", Entertainment: "मनोरंजन", Sports: "खेल",
  "Crime & Safety": "अपराध और सुरक्षा", "Social Issues": "समाज",
};

export type Area = (typeof AREAS)[number];

export const HOME_STATE = "Uttar Pradesh";

export function areaBySlug(slug: string): Area | undefined {
  return AREAS.find((area) => area.slug === slug);
}

export function areaByName(name: string | undefined): Area | undefined {
  return AREAS.find((area) => area.en === name);
}

export function areasIn(cities: string[]): Area[] {
  return AREAS.filter((area) => cities.includes(area.en));
}

/** The place in the reader's language when we know it. */
export function placeName(name: string | undefined, locale: "en" | "hi"): string {
  return areaByName(name)?.[locale] ?? (locale === "hi" ? PLACES_HI[name ?? ""] : undefined) ?? name ?? "";
}

export function categoryName(name: string, locale: "en" | "hi"): string {
  return (locale === "hi" && CATEGORIES_HI[name]) || name;
}
