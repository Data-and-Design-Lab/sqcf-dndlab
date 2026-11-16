import { PrismaClient } from '@prisma/client';
require('dotenv').config({ path: '.env.development' });

const prisma = new PrismaClient();

// 1. Homepage & General Artworks (Paintings, Drawings, Sketches)
const initialArts = [
  {
    title: "BOAT IN MOONLIGHT",
    title_Bangla: "চাঁদের আলোয় নৌকা",
    year: "1985",
    year_Bangla: "১৯৮৫",
    imageUrl: "/images/qc2.jpg",
    description: "An evocative nocturnal depiction by renowned artist Qayyum Chowdhury.",
    measurement: "130 cm x 150 cm",
    measurement_Bangla: "১৩০ সেমি x ১৫০ সেমি",
    medium: "Oil on canvas",
    medium_Bangla: "তেলরং",
    type: "paintings",
    publication: "SQCF Collection",
    tags: ["Painting", "Nature", "Boat"],
    tags_Bangla: ["চিত্রকর্ম", "প্রকৃতি", "নৌকা"],
  },
  {
    title: "HIGH NOON",
    title_Bangla: "খরতাপ",
    year: "1992",
    year_Bangla: "১৯৯২",
    imageUrl: "/images/qc2.jpg",
    description: "Vibrant high-noon rural landscape showing traditional village life.",
    measurement: "100 cm x 120 cm",
    measurement_Bangla: "১০০ সেমি x ১২০ সেমি",
    medium: "Acrylic on canvas",
    medium_Bangla: "এক্রিলিক",
    type: "paintings",
    publication: "SQCF Collection",
    tags: ["Painting", "Village"],
    tags_Bangla: ["চিত্রকর্ম", "গ্রাম"],
  },
  {
    title: "INDEPENDENCE",
    title_Bangla: "স্বাধীনতা",
    year: "1972",
    year_Bangla: "১৯৭২",
    imageUrl: "/images/qc2.jpg",
    description: "A monumental work celebrating the liberation war of Bangladesh.",
    measurement: "150 cm x 200 cm",
    measurement_Bangla: "১৫০ সেমি x ২০০ সেমি",
    medium: "Oil on canvas",
    medium_Bangla: "তেলরং",
    type: "paintings",
    publication: "SQCF Collection",
    tags: ["Painting", "Liberation"],
    tags_Bangla: ["চিত্রকর্ম", "মুক্তিযুদ্ধ"],
  },
  {
    title: "COLLECTING SHAPLA",
    title_Bangla: "শাপলা তোলা",
    year: "1998",
    year_Bangla: "১৯৯৮",
    imageUrl: "/images/qc2.jpg",
    description: "Water lilies collected from the river, showing serene Bengal waterways.",
    measurement: "90 cm x 110 cm",
    measurement_Bangla: "৯০ সেমি x ১১০ সেমি",
    medium: "Oil on canvas",
    medium_Bangla: "তেলরং",
    type: "paintings",
    publication: "SQCF Collection",
    tags: ["Painting", "Water Lily"],
    tags_Bangla: ["চিত্রকর্ম", "শাপলা"],
  },
  {
    title: "QUEST FOR SELF-9",
    title_Bangla: "আত্মানুসন্ধান-৯",
    year: "2004",
    year_Bangla: "২০০৪",
    imageUrl: "/images/qc2.jpg",
    description: "From the renowned 'Quest for Self' introspective series.",
    measurement: "120 cm x 120 cm",
    measurement_Bangla: "১২০ সেমি x ১২০ সেমি",
    medium: "Oil on canvas",
    medium_Bangla: "তেলরং",
    type: "paintings",
    publication: "SQCF Collection",
    tags: ["Painting", "Series"],
    tags_Bangla: ["চিত্রকর্ম", "আত্মানুসন্ধান"],
  },
  {
    title: "QUEST FOR SELF-45",
    title_Bangla: "আত্মানুসন্ধান-৪৫",
    year: "2008",
    year_Bangla: "২০০৮",
    imageUrl: "/images/qc2.jpg",
    description: "From the renowned 'Quest for Self' introspective series.",
    measurement: "120 cm x 120 cm",
    measurement_Bangla: "১২০ সেমি x ১২০ সেমি",
    medium: "Oil on canvas",
    medium_Bangla: "তেলরং",
    type: "paintings",
    publication: "SQCF Collection",
    tags: ["Painting", "Series"],
    tags_Bangla: ["চিত্রকর্ম", "আত্মানুসন্ধান"],
  },
  {
    title: "QUEST FOR SELF-63",
    title_Bangla: "আত্মানুসন্ধান-৬৩",
    year: "2012",
    year_Bangla: "২০১২",
    imageUrl: "/images/qc2.jpg",
    description: "From the renowned 'Quest for Self' introspective series.",
    measurement: "120 cm x 120 cm",
    measurement_Bangla: "১২০ সেমি x ১২০ সেমি",
    medium: "Oil on canvas",
    medium_Bangla: "তেলরং",
    type: "paintings",
    publication: "SQCF Collection",
    tags: ["Painting", "Series"],
    tags_Bangla: ["চিত্রকর্ম", "আত্মানুসন্ধান"],
  },
  {
    title: "RIVERINE BENGAL - SKETCH 1",
    title_Bangla: "নদীমাতৃক বাংলা",
    year: "1995",
    year_Bangla: "১৯৯৫",
    imageUrl: "/images/qc2.jpg",
    description: "Ink drawing portraying the riverbanks and boatmen of Bengal.",
    measurement: "50 cm x 70 cm",
    measurement_Bangla: "৫০ সেমি x ৭০ সেমি",
    medium: "Ink on paper",
    medium_Bangla: "কালি",
    type: "drawings",
    publication: "SQCF Collection",
    tags: ["Drawing", "River"],
    tags_Bangla: ["রেখাচিত্র", "নদী"],
  },
  {
    title: "PORTRAIT STUDY - SKETCH",
    title_Bangla: "প্রতিকৃতি স্কেচ",
    year: "2001",
    year_Bangla: "২০০১",
    imageUrl: "/images/qc2.jpg",
    description: "Quick pencil study of expressive facial gestures.",
    measurement: "40 cm x 60 cm",
    measurement_Bangla: "৪০ সেমি x ৬০ সেমি",
    medium: "Pencil on paper",
    medium_Bangla: "পেন্সিল",
    type: "sketches",
    publication: "SQCF Collection",
    tags: ["Sketch", "Portrait"],
    tags_Bangla: ["স্কেচ", "প্রতিকৃতি"],
  },
];

// 2. Book Covers
const initialBookCovers = [
  {
    title: "EKATTORER DINGULI",
    author: "Jahanara Imam",
    publisher: "Sandhani Prakashani",
    date: "1986",
    type: "Novel",
    type_Bangla: "উপন্যাস",
    imageUrl: "/images/qc2.jpg",
    tags: ["Book Cover", "History", "Liberation War"],
    tags_Bangla: ["বইয়ের প্রচ্ছদ", "ইতিহাস", "মুক্তিযুদ্ধ"],
  },
  {
    title: "SHRESTHO KOBITA",
    author: "Shamsur Rahman",
    publisher: "Mowla Brothers",
    date: "1990",
    type: "Poetry",
    type_Bangla: "কবিতা",
    imageUrl: "/images/qc2.jpg",
    tags: ["Book Cover", "Poetry"],
    tags_Bangla: ["বইয়ের প্রচ্ছদ", "কবিতা"],
  },
];

// 3. Posters
const initialPosters = [
  {
    title: "VICTORY DAY COMMEMORATION",
    imageUrl: "/images/qc2.jpg",
    category: "National",
    year: "1975",
    year_Bangla: "১৯৭৫",
    for_whom: "Ministry of Cultural Affairs",
    measurement: "60 cm x 90 cm",
    measurement_Bangla: "৬০ সেমি x ৯০ সেমি",
    tags: ["Poster", "Victory Day"],
    tags_Bangla: ["পোস্টার", "বিজয় দিবস"],
  },
  {
    title: "POHELA BOISHAKH CELEBRATION",
    imageUrl: "/images/qc2.jpg",
    category: "Cultural",
    year: "1988",
    year_Bangla: "১৯৮৮",
    for_whom: "Chhayanaut",
    measurement: "50 cm x 75 cm",
    measurement_Bangla: "৫০ সেমি x ৭৫ সেমি",
    tags: ["Poster", "Culture", "Boishakh"],
    tags_Bangla: ["পোস্টার", "সংস্কৃতি", "বৈশাখ"],
  },
];

// 4. Illustrations & Cards
const initialIllustrations = [
  {
    title: "BANGLA ACADEMY EID GREETING",
    subtitle: "Festive Greeting Card",
    publisher: "Bangla Academy",
    year: "1994",
    year_Bangla: "১৯৯৪",
    imageUrl: "/images/qc2.jpg",
    tags: ["Card", "Eid", "Celebration"],
    tags_Bangla: ["কার্ড", "ঈদ", "উৎসব"],
  },
  {
    title: "CHILDREN'S STORY ILLUSTRATION",
    subtitle: "Folktale of Rural Bengal",
    publisher: "Shishu Academy",
    year: "1999",
    year_Bangla: "১৯৯৯",
    imageUrl: "/images/qc2.jpg",
    tags: ["Illustration", "Story"],
    tags_Bangla: ["চিত্রণ", "গল্প"],
  },
];

// 5. Photographs
const initialPhotographs = [
  {
    title: "Qayyum Chowdhury in His Studio",
    subtitle: "Working on Quest for Self",
    date: "2005",
    link: "https://sqcf.org",
    details: "Studio portrait showing artist at work with palette and brushes.",
    publisher: "SQCF Archives",
    measurement: "8x10 in",
    measurement_Bangla: "৮x১০ ইঞ্চি",
    imageUrl: "/images/qc2.jpg",
    tags: ["Photograph", "Studio", "Portrait"],
    tags_Bangla: ["আলোকচিত্র", "স্টুডিও", "প্রতিকৃতি"],
  },
  {
    title: "Tahera Khanam and Qayyum Chowdhury",
    subtitle: "Art Exhibition Opening",
    date: "1998",
    link: "https://sqcf.org",
    details: "Archival photograph from the national art exhibition.",
    publisher: "SQCF Archives",
    measurement: "8x10 in",
    measurement_Bangla: "৮x১০ ইঞ্চি",
    imageUrl: "/images/tahera.jpg",
    tags: ["Photograph", "Exhibition"],
    tags_Bangla: ["আলোকচিত্র", "প্রদর্শনী"],
  },
];

// 6. Writings by Qayyum Chowdhury
const initialWritingsByQC = [
  {
    title: "Amar Chhobir Kotha",
    subtitle: "Reflections on Painting and Life",
    publisher: "Shahitya Prakash",
    link: "",
    category: "Prose",
    date: "2002",
    date_Bangla: "২০০২",
    imageUrl: "/images/qc2.jpg",
    imageAlt: "Qayyum Chowdhury Writing",
    text: "Art is an expression of deep rural roots, memories, and the vibrant identity of our homeland.",
    tags: ["Prose", "Art Essay"],
    tags_Bangla: ["গদ্য", "শিল্প প্রবন্ধ"],
  },
  {
    title: "Smritir Shobdo",
    subtitle: "Selected Verses",
    publisher: "Sandhani",
    link: "",
    category: "Poems",
    date: "1996",
    date_Bangla: "১৯৯৬",
    imageUrl: "/images/qc2.jpg",
    imageAlt: "Poetry manuscript",
    text: "Lines of rivers, shadows of trees, whispering wind through golden paddy fields...",
    tags: ["Poems", "Literature"],
    tags_Bangla: ["কবিতা", "সাহিত্য"],
  },
];

// 7. Writings on Qayyum Chowdhury
const initialWritingsOnQC = [
  {
    title: "The Visual Language of Qayyum Chowdhury",
    subtitle: "Critical Anthology of Bengal Art",
    publisher: "Bengal Foundation",
    author: "Borhanuddin Khan Jahangir",
    link: "",
    date: "2010",
    date_Bangla: "২০১০",
    imageUrl: "/images/qc2.jpg",
    imageAlt: "Critical Analysis Cover",
    text: "Qayyum Chowdhury synthesized modernist abstraction with the folk traditions of rural Bengal.",
    tags: ["Art Criticism", "Monograph"],
    tags_Bangla: ["শিল্প সমালোচনা", "প্রবন্ধ"],
  },
];

async function main() {
  console.log("Seeding database across all categories...");

  // 1. Arts
  for (const art of initialArts) {
    const existing = await prisma.art.findFirst({ where: { title: art.title } });
    if (!existing) {
      await prisma.art.create({ data: art });
      console.log(`[Art] Created: ${art.title}`);
    }
  }

  // 2. Book Covers
  for (const book of initialBookCovers) {
    const existing = await prisma.bookCover.findFirst({ where: { title: book.title } });
    if (!existing) {
      await prisma.bookCover.create({ data: book });
      console.log(`[BookCover] Created: ${book.title}`);
    }
  }

  // 3. Posters
  for (const poster of initialPosters) {
    const existing = await prisma.poster.findFirst({ where: { title: poster.title } });
    if (!existing) {
      await prisma.poster.create({ data: poster });
      console.log(`[Poster] Created: ${poster.title}`);
    }
  }

  // 4. Illustrations
  for (const ill of initialIllustrations) {
    const existing = await prisma.illustrationCard.findFirst({ where: { title: ill.title } });
    if (!existing) {
      await prisma.illustrationCard.create({ data: ill });
      console.log(`[Illustration] Created: ${ill.title}`);
    }
  }

  // 5. Photographs
  for (const photo of initialPhotographs) {
    const existing = await prisma.photograph.findFirst({ where: { title: photo.title } });
    if (!existing) {
      await prisma.photograph.create({ data: photo });
      console.log(`[Photograph] Created: ${photo.title}`);
    }
  }

  // 6. Writings by QC
  for (const writing of initialWritingsByQC) {
    const existing = await prisma.writingByQC.findFirst({ where: { title: writing.title } });
    if (!existing) {
      await prisma.writingByQC.create({ data: writing });
      console.log(`[WritingByQC] Created: ${writing.title}`);
    }
  }

  // 7. Writings on QC
  for (const writing of initialWritingsOnQC) {
    const existing = await prisma.writingOnQC.findFirst({ where: { title: writing.title } });
    if (!existing) {
      await prisma.writingOnQC.create({ data: writing });
      console.log(`[WritingOnQC] Created: ${writing.title}`);
    }
  }

  console.log("Seeding finished successfully!");
}

main()
  .catch((e) => {
    console.error("Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
