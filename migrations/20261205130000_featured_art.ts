import type { Knex } from "knex";

// The landing page and the home page used to pick their artworks by title, written in the code,
// so renaming or deleting one of them in the admin broke those pages.
// Now the admin decides with two columns on "arts":
//   landingOrder  1, 2, 3 ... = position in the landing page slideshow; NULL = not shown
//   featuredHome  true = the big picture on the home page
// This migration sets them to what the code showed before.

const LANDING = [
  "BOAT IN MOONLIGHT",
  "HIGH NOON",
  "INDEPENDENCE",
  "COLLECTING SHAPLA",
  "QUEST FOR SELF-9",
  "QUEST FOR SELF-45",
  "QUEST FOR SELF-63",
];
const HOME = "COLLECTING SHAPLA";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable("arts", (t) => {
    t.integer("landingOrder").nullable();
    t.boolean("featuredHome").notNullable().defaultTo(false);
  });

  for (let i = 0; i < LANDING.length; i++) {
    const title = LANDING[i];
    // Titles are stored in upper case; trim/upper guards against stray spaces or case.
    await knex.raw(
      `UPDATE arts SET "landingOrder" = ? WHERE upper(trim(title)) = ? AND "landingOrder" IS NULL`,
      [i + 1, title]
    );
  }
  await knex.raw(`UPDATE arts SET "featuredHome" = true WHERE upper(trim(title)) = ?`, [HOME]);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("arts", (t) => {
    t.dropColumn("landingOrder");
    t.dropColumn("featuredHome");
  });
}
